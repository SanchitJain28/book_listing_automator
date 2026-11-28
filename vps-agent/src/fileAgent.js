import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { MSG } from '../../vps-protocol/messages.js';

export class FileAgent {
  constructor({ projectRoot, allowedRoots = null, emit }) {
    this.projectRoot = path.resolve(projectRoot || process.cwd());
    this.allowedRoots = (allowedRoots || [this.projectRoot]).map(r => path.resolve(r));
    this.emit = emit;
  }

  async resolveSafePath(relOrAbs, { allowNonExistent = false } = {}) {
    const input = String(relOrAbs || '').trim();
    if (input.includes('\0')) throw new Error('Invalid file path.');
    const candidate = !input
      ? this.projectRoot
      : (path.isAbsolute(input) ? path.resolve(input) : path.resolve(this.projectRoot, input));

    const resolvedRoots = await Promise.all(
      this.allowedRoots.map(async r => {
        try {
          return await fsp.realpath(r);
        } catch {
          return r;
        }
      }),
    );

    const isInside = p => resolvedRoots.some(root => p === root || p.startsWith(root + path.sep));

    if (!allowNonExistent) {
      let real;
      try {
        real = await fsp.realpath(candidate);
      } catch {
        throw new Error(`Path not found: ${input || '.'}`);
      }
      if (!isInside(real)) throw new Error('Path outside allowed directories.');
      return real;
    }

    // For writes: verify nearest existing ancestor is inside allowed roots and not a symlink escape
    let cursor = candidate;
    const missingSegments = [];
    while (true) {
      try {
        const real = await fsp.realpath(cursor);
        const finalTarget = path.join(real, ...missingSegments.reverse());
        if (!isInside(finalTarget)) throw new Error('Path outside allowed directories.');
        return finalTarget;
      } catch (err) {
        if (err.message === 'Path outside allowed directories.') throw err;
        const parent = path.dirname(cursor);
        if (parent === cursor) throw new Error('Path outside allowed directories.');
        missingSegments.push(path.basename(cursor));
        cursor = parent;
      }
    }
  }

  toRelative(absPath) {
    const rel = path.relative(this.projectRoot, absPath);
    if (!rel || rel.startsWith('..')) return absPath;
    return rel.split(path.sep).join('/');
  }

  async listDir(relPath = '') {
    const absDir = await this.resolveSafePath(relPath);
    const stat = await fsp.stat(absDir);
    if (!stat.isDirectory()) throw new Error('Target path is not a directory.');

    const entries = await fsp.readdir(absDir, { withFileTypes: true });
    const items = [];
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      const full = path.join(absDir, entry.name);
      try {
        const st = await fsp.lstat(full);
        if (st.isSymbolicLink()) continue;
        items.push({
          name: entry.name,
          path: this.toRelative(full),
          type: st.isDirectory() ? 'dir' : 'file',
          size: st.isDirectory() ? 0 : st.size,
          mtimeMs: Math.round(st.mtimeMs),
        });
      } catch {}
    }

    items.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      if (a.type === 'file') return b.mtimeMs - a.mtimeMs;
      return a.name.localeCompare(b.name);
    });

    const currentRel = this.toRelative(absDir);
    const parentRel = absDir === this.projectRoot ? null : this.toRelative(path.dirname(absDir));

    return {
      path: currentRel === absDir ? '' : currentRel,
      parentPath: parentRel === this.projectRoot ? '' : parentRel,
      items: items.slice(0, 500),
    };
  }

  async uploadToHub({ transferId, remotePath, uploadUrl, token, maxBytes = 100 * 1024 * 1024 }) {
    try {
      const absPath = await this.resolveSafePath(remotePath);
      const stat = await fsp.stat(absPath);
      if (!stat.isFile()) throw new Error('Remote path is not a regular file.');
      if (stat.size > maxBytes) throw new Error(`File exceeds max transfer size (${maxBytes} bytes).`);

      // Compute SHA-256 before streaming header
      const sha256 = await hashFileSha256(absPath);
      const url = new URL(uploadUrl);
      const transport = url.protocol === 'https:' ? https : http;

      await new Promise((resolve, reject) => {
        const req = transport.request(
          url,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/octet-stream',
              'Content-Length': String(stat.size),
              'X-Transfer-Token': token,
              'X-File-Name': path.basename(absPath),
              'X-File-SHA256': sha256,
            },
          },
          res => {
            let body = '';
            res.on('data', c => (body += c));
            res.on('end', () => {
              if (res.statusCode >= 200 && res.statusCode < 300) resolve();
              else reject(new Error(`Hub rejected upload (${res.statusCode}): ${body.slice(0, 200)}`));
            });
          },
        );
        req.on('error', reject);
        const stream = fs.createReadStream(absPath);
        stream.on('error', err => {
          req.destroy(err);
          reject(err);
        });
        stream.pipe(req);
      });

      this.emit(MSG.FS_TRANSFER_STATUS, { transferId, ok: true, bytes: stat.size, sha256 });
    } catch (error) {
      this.emit(MSG.FS_TRANSFER_STATUS, { transferId, ok: false, error: error.message || 'File upload failed.' });
    }
  }

  async downloadFromHub({ transferId, remotePath, downloadUrl, token, expectedSha256 }) {
    let tmpPath = null;
    try {
      const absPath = await this.resolveSafePath(remotePath, { allowNonExistent: true });
      await fsp.mkdir(path.dirname(absPath), { recursive: true });
      tmpPath = `${absPath}.${process.pid}.${Date.now()}.tmp`;

      const url = new URL(downloadUrl);
      const transport = url.protocol === 'https:' ? https : http;

      const { bytes, sha256 } = await new Promise((resolve, reject) => {
        const req = transport.request(
          url,
          {
            method: 'GET',
            headers: { 'X-Transfer-Token': token },
          },
          res => {
            if (res.statusCode !== 200) {
              reject(new Error(`Hub download failed with status ${res.statusCode}`));
              res.resume();
              return;
            }
            const hash = crypto.createHash('sha256');
            const out = fs.createWriteStream(tmpPath, { mode: 0o644 });
            let total = 0;
            res.on('data', chunk => {
              total += chunk.length;
              hash.update(chunk);
            });
            res.on('error', reject);
            out.on('error', reject);
            out.on('finish', () => resolve({ bytes: total, sha256: hash.digest('hex') }));
            res.pipe(out);
          },
        );
        req.on('error', reject);
        req.end();
      });

      if (expectedSha256 && sha256 !== expectedSha256) {
        throw new Error('Downloaded file checksum mismatch.');
      }
      await fsp.rename(tmpPath, absPath);
      tmpPath = null;

      this.emit(MSG.FS_TRANSFER_STATUS, {
        transferId,
        ok: true,
        remotePath: this.toRelative(absPath),
        bytes,
        sha256,
      });
    } catch (error) {
      if (tmpPath) await fsp.rm(tmpPath, { force: true }).catch(() => {});
      this.emit(MSG.FS_TRANSFER_STATUS, { transferId, ok: false, error: error.message || 'File download failed.' });
    }
  }
}

function hashFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}
