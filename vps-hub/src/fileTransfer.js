import crypto from 'node:crypto';
import { MSG, makeId } from '../../vps-protocol/messages.js';

const MAX_TRANSFER_BYTES = 100 * 1024 * 1024; // 100 MB
const TRANSFER_TTL_MS = 60_000;

/**
 * Out-of-band streaming HTTP relay for large files so 50 MB output syncs never
 * block real-time logs, telemetry, or command frames on the agent WebSocket.
 */
export class FileTransferBroker {
  constructor(registry) {
    this.registry = registry;
    this.transfers = new Map(); // transferId -> state

    this.registry.on('agent.transfer', ({ serverId, payload }) => {
      const entry = this.transfers.get(payload?.transferId);
      if (!entry || entry.serverId !== serverId) return;
      if (entry.direction === 'push') {
        this.completePushFromStatus(payload.transferId, payload);
      } else if (payload.ok === false) {
        this.failTransfer(entry, new Error(payload.error || 'Agent file transfer failed.'));
      }
    });
  }

  close() {
    for (const entry of [...this.transfers.values()]) {
      this.failTransfer(entry, new Error('Hub shutting down.'));
    }
    this.transfers.clear();
  }

  verifyTransferToken(entry, req) {
    const authHeader = req.headers['x-transfer-token'] || '';
    if (!authHeader) return false;
    const actual = Buffer.from(String(authHeader));
    const expected = Buffer.from(entry.secret);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  }

  /**
   * Browser/Dashboard downloads a file from a VPS:
   * Hub asks Agent to PUT file to /api/transfers/:id, piping directly to res.
   */
  async streamDownloadFromAgent({ serverId, remotePath, hubBaseUrl, res }) {
    if (!this.registry.isOnline(serverId)) {
      throw Object.assign(new Error(`Server ${serverId} is offline.`), { status: 503 });
    }
    const transferId = makeId('xfer');
    const secret = crypto.randomBytes(24).toString('base64url');

    return new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        clearTimeout(entry.timer);
        this.transfers.delete(transferId);
      };
      const finish = err => {
        if (settled) return;
        settled = true;
        cleanup();
        if (err) reject(err);
        else resolve();
      };

      const entry = {
        id: transferId,
        direction: 'pull',
        serverId,
        remotePath,
        secret,
        res,
        started: false,
        finish,
        timer: setTimeout(() => {
          finish(Object.assign(new Error('Timed out waiting for agent file stream.'), { status: 504 }));
        }, TRANSFER_TTL_MS),
      };
      entry.timer.unref?.();
      this.transfers.set(transferId, entry);

      res.on('close', () => {
        if (!res.writableEnded) finish();
      });

      const uploadUrl = `${hubBaseUrl.replace(/\/$/, '')}/api/transfers/${transferId}`;
      const ok = this.registry.send(serverId, MSG.FS_UPLOAD_TO_HUB, {
        transferId,
        remotePath,
        uploadUrl,
        token: secret,
        maxBytes: MAX_TRANSFER_BYTES,
      });
      if (!ok) {
        finish(Object.assign(new Error('Failed to send transfer request to agent.'), { status: 502 }));
      }
    });
  }

  /**
   * Agent PUTs file bytes to /api/transfers/:id -> streamed straight to waiting client `res`.
   */
  handleAgentUpload(transferId, req, agentRes) {
    const entry = this.transfers.get(transferId);
    if (!entry || entry.direction !== 'pull' || entry.started || !this.verifyTransferToken(entry, req)) {
      agentRes.statusCode = 403;
      agentRes.end(JSON.stringify({ error: 'Invalid or expired transfer.' }));
      return;
    }

    entry.started = true;
    clearTimeout(entry.timer);

    const clientRes = entry.res;
    const fileName = String(req.headers['x-file-name'] || 'download.bin').replace(/["\r\n]/g, '_');
    const contentLength = req.headers['content-length'];
    const sha256 = req.headers['x-file-sha256'] || '';

    const headers = {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Cache-Control': 'no-store',
      'X-File-Name': fileName,
    };
    if (contentLength && /^\d+$/.test(String(contentLength))) {
      headers['Content-Length'] = String(contentLength);
    }
    if (sha256) headers['X-File-SHA256'] = String(sha256);

    clientRes.writeHead(200, headers);

    let totalBytes = 0;
    req.on('data', chunk => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_TRANSFER_BYTES) {
        req.destroy(new Error('File exceeds maximum allowed transfer size.'));
        return;
      }
      if (!clientRes.write(chunk)) {
        req.pause();
        clientRes.once('drain', () => req.resume());
      }
    });

    req.on('end', () => {
      clientRes.end();
      agentRes.statusCode = 200;
      agentRes.end(JSON.stringify({ ok: true, bytes: totalBytes }));
      entry.finish();
    });

    req.on('error', err => {
      if (!clientRes.writableEnded) clientRes.destroy(err);
      agentRes.statusCode = 500;
      agentRes.end(JSON.stringify({ error: err.message }));
      entry.finish(err);
    });
  }

  /**
   * Browser/Dashboard uploads a file to a VPS:
   * Hub buffers/stages stream or holds client req until agent GETs /api/transfers/:id.
   */
  async streamUploadToAgent({ serverId, remotePath, hubBaseUrl, bodyBuffer }) {
    if (!this.registry.isOnline(serverId)) {
      throw Object.assign(new Error(`Server ${serverId} is offline.`), { status: 503 });
    }
    if (bodyBuffer.length > MAX_TRANSFER_BYTES) {
      throw Object.assign(new Error('Upload exceeds maximum size (100 MB).'), { status: 413 });
    }
    const transferId = makeId('xfer');
    const secret = crypto.randomBytes(24).toString('base64url');
    const sha256 = crypto.createHash('sha256').update(bodyBuffer).digest('hex');

    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (err, result) => {
        if (settled) return;
        settled = true;
        clearTimeout(entry.timer);
        this.transfers.delete(transferId);
        if (err) reject(err);
        else resolve(result);
      };

      const entry = {
        id: transferId,
        direction: 'push',
        serverId,
        remotePath,
        secret,
        bodyBuffer,
        sha256,
        started: false,
        finish,
        timer: setTimeout(() => {
          finish(Object.assign(new Error('Timed out waiting for agent to download file.'), { status: 504 }));
        }, TRANSFER_TTL_MS),
      };
      entry.timer.unref?.();
      this.transfers.set(transferId, entry);

      const downloadUrl = `${hubBaseUrl.replace(/\/$/, '')}/api/transfers/${transferId}`;
      const ok = this.registry.send(serverId, MSG.FS_DOWNLOAD_FROM_HUB, {
        transferId,
        remotePath,
        downloadUrl,
        token: secret,
        expectedSha256: sha256,
        size: bodyBuffer.length,
      });
      if (!ok) {
        finish(Object.assign(new Error('Failed to send push request to agent.'), { status: 502 }));
      }
    });
  }

  /**
   * Agent GETs /api/transfers/:id to receive pushed file bytes.
   */
  handleAgentDownload(transferId, req, agentRes) {
    const entry = this.transfers.get(transferId);
    if (!entry || entry.direction !== 'push' || entry.started || !this.verifyTransferToken(entry, req)) {
      agentRes.statusCode = 403;
      agentRes.end(JSON.stringify({ error: 'Invalid or expired transfer.' }));
      return;
    }
    entry.started = true;
    agentRes.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(entry.bodyBuffer.length),
      'X-File-SHA256': entry.sha256,
    });
    agentRes.end(entry.bodyBuffer);
  }

  completePushFromStatus(transferId, payload) {
    const entry = this.transfers.get(transferId);
    if (!entry || entry.direction !== 'push') return;
    if (payload.ok) {
      entry.finish(null, {
        ok: true,
        remotePath: payload.remotePath || entry.remotePath,
        bytes: payload.bytes ?? entry.bodyBuffer.length,
        sha256: entry.sha256,
      });
    } else {
      entry.finish(Object.assign(new Error(payload.error || 'Agent failed to write file.'), { status: 502 }));
    }
  }

  failTransfer(entry, err) {
    if (entry.direction === 'pull' && entry.res && !entry.res.headersSent) {
      entry.res.statusCode = err.status || 502;
      entry.res.setHeader('Content-Type', 'application/json; charset=utf-8');
      entry.res.end(JSON.stringify({ error: err.message }));
    }
    entry.finish(err);
  }
}
