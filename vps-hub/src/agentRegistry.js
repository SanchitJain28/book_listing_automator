import EventEmitter from 'node:events';
import { MSG, parseMessage, serializeMessage } from '../../vps-protocol/messages.js';

const MAX_WS_BUFFER_BYTES = 4 * 1024 * 1024;
const HEARTBEAT_INTERVAL_MS = 15_000;
const STALE_TIMEOUT_MS = 45_000;

export class AgentRegistry extends EventEmitter {
  constructor(db, auth, { heartbeatMs = HEARTBEAT_INTERVAL_MS, staleMs = STALE_TIMEOUT_MS } = {}) {
    super();
    this.db = db;
    this.auth = auth;
    this.heartbeatMs = heartbeatMs;
    this.staleMs = staleMs;
    this.agents = new Map(); // serverId -> session
    this.pendingRpc = new Map(); // msgId -> { resolve, reject, timer }

    this.heartbeatTimer = setInterval(() => this.sweepHeartbeats(), this.heartbeatMs);
    this.heartbeatTimer.unref?.();
  }

  close() {
    clearInterval(this.heartbeatTimer);
    for (const [id, pending] of this.pendingRpc) {
      clearTimeout(pending.timer);
      pending.reject(new Error('Hub server shutting down.'));
      this.pendingRpc.delete(id);
    }
    for (const session of this.agents.values()) {
      try {
        session.ws.close(1001, 'Hub shutting down');
      } catch {}
    }
    this.agents.clear();
  }

  handleConnection(ws, req) {
    const remoteIp =
      (req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : null) ||
      req.socket?.remoteAddress?.replace(/^::ffff:/, '') ||
      '';

    let authenticatedSession = null;
    const authTimer = setTimeout(() => {
      if (!authenticatedSession) {
        try {
          ws.close(4001, 'Authentication timeout');
        } catch {}
      }
    }, 10_000);
    authTimer.unref?.();

    ws.on('message', raw => {
      const parsed = parseMessage(raw);
      if (!parsed.ok) {
        this.sendRaw(ws, MSG.ERROR, { error: parsed.error });
        return;
      }
      const msg = parsed.message;

      if (!authenticatedSession) {
        if (msg.type !== MSG.AGENT_HELLO) {
          this.sendRaw(ws, MSG.ERROR, { error: 'Expected agent.hello first.' });
          ws.close(4002, 'Unauthenticated');
          return;
        }
        clearTimeout(authTimer);
        const { serverId, token, hostname, osInfo, agentVersion, gitCommit } = msg.payload || {};
        const serverRow = this.auth.verifyAgentToken(serverId, token);
        if (!serverRow) {
          this.sendRaw(ws, MSG.ERROR, { error: 'Invalid serverId or agent token.' });
          ws.close(4003, 'Unauthorized');
          return;
        }

        // Replace any existing socket for the same serverId cleanly
        const previous = this.agents.get(serverId);
        if (previous && previous.ws !== ws) {
          previous.replaced = true;
          try {
            previous.ws.close(4009, 'Replaced by newer agent connection');
          } catch {}
        }

        const now = Date.now();
        authenticatedSession = {
          serverId,
          ws,
          remoteIp,
          connectedAt: now,
          lastSeenAt: now,
          lastPingSentAt: 0,
          rttMs: null,
          replaced: false,
        };
        this.agents.set(serverId, authenticatedSession);

        const updatedServer = this.db.markServerConnected(serverId, {
          hostname,
          ip: remoteIp,
          osInfo,
          agentVersion,
          gitCommit,
        });
        const activity = this.db.recordActivity({
          serverId,
          event: 'agent_connected',
          level: 'info',
          message: `Agent connected (${agentVersion || 'v1'}) from ${remoteIp || 'unknown IP'}`,
        });

        this.sendRaw(ws, MSG.HUB_WELCOME, {
          serverId,
          serverTime: now,
          heartbeatMs: this.heartbeatMs,
        }, { replyTo: msg.id });

        this.emit('agent.connected', { server: updatedServer, activity });
        return;
      }

      // Authenticated message handling
      authenticatedSession.lastSeenAt = Date.now();
      this.handleAgentMessage(authenticatedSession, msg);
    });

    ws.on('close', () => {
      clearTimeout(authTimer);
      if (!authenticatedSession || authenticatedSession.replaced) return;
      const { serverId } = authenticatedSession;
      if (this.agents.get(serverId) === authenticatedSession) {
        this.agents.delete(serverId);
        const updatedServer = this.db.markServerOffline(serverId);
        const activity = this.db.recordActivity({
          serverId,
          event: 'agent_disconnected',
          level: 'warn',
          message: 'Agent disconnected',
        });
        this.emit('agent.disconnected', { server: updatedServer, activity });
      }
    });

    ws.on('error', () => {
      // Close event handles cleanup
    });
  }

  handleAgentMessage(session, msg) {
    const { serverId } = session;
    const hubTs = Date.now();

    if (msg.type === MSG.PONG) {
      const sentAt = msg.payload?.sentAt || session.lastPingSentAt;
      if (sentAt) {
        session.rttMs = Math.max(0, hubTs - sentAt);
        this.db.markServerHeartbeat(serverId, session.rttMs);
        this.emit('agent.heartbeat', { serverId, rttMs: session.rttMs, lastSeenAt: hubTs });
      }
      return;
    }

    if (msg.type === MSG.PING) {
      this.sendRaw(session.ws, MSG.PONG, { sentAt: msg.payload?.sentAt || msg.ts, serverTime: hubTs }, { replyTo: msg.id });
      return;
    }

    // Resolve pending request-response RPCs (e.g., fs.list, logs.sources.list)
    if (msg.replyTo && this.pendingRpc.has(msg.replyTo)) {
      const pending = this.pendingRpc.get(msg.replyTo);
      clearTimeout(pending.timer);
      this.pendingRpc.delete(msg.replyTo);
      if (msg.type === MSG.ERROR) {
        pending.reject(new Error(msg.payload?.error || 'Agent returned error.'));
      } else {
        pending.resolve(msg.payload);
      }
      return;
    }

    switch (msg.type) {
      case MSG.TELEMETRY_SNAPSHOT: {
        this.db.saveTelemetry(serverId, msg.payload);
        this.emit('agent.telemetry', {
          serverId,
          telemetry: msg.payload,
          hubTs,
        });
        break;
      }
      case MSG.LOGS_CHUNK:
      case MSG.LOGS_ROTATED:
      case MSG.LOGS_ERROR: {
        this.emit('agent.log', {
          serverId,
          type: msg.type,
          payload: { ...msg.payload, hubTs },
        });
        break;
      }
      case MSG.CMD_OUTPUT:
      case MSG.CMD_DONE: {
        this.emit('agent.command', {
          serverId,
          type: msg.type,
          payload: { ...msg.payload, hubTs },
        });
        break;
      }
      case MSG.FS_TRANSFER_STATUS: {
        this.emit('agent.transfer', { serverId, payload: msg.payload });
        break;
      }
      case MSG.AGENT_UPDATE_STATUS: {
        const level = msg.payload?.ok === false ? 'error' : 'info';
        const activity = this.db.recordActivity({
          serverId,
          event: 'agent_update',
          level,
          message: msg.payload?.message || 'Agent update status updated',
        });
        this.emit('agent.update', { serverId, payload: msg.payload, activity });
        break;
      }
      default:
        break;
    }
  }

  sweepHeartbeats() {
    const now = Date.now();
    for (const [serverId, session] of this.agents) {
      if (now - session.lastSeenAt > this.staleMs) {
        try {
          session.ws.terminate();
        } catch {}
        continue;
      }
      session.lastPingSentAt = now;
      this.send(serverId, MSG.PING, { sentAt: now });
    }
  }

  isOnline(serverId) {
    const s = this.agents.get(serverId);
    return Boolean(s && s.ws.readyState === 1);
  }

  disconnectAgent(serverId, reason = 'Disconnected by hub') {
    const s = this.agents.get(serverId);
    if (!s) return false;
    try {
      s.ws.close(4008, reason);
    } catch {}
    return true;
  }

  sendRaw(ws, type, payload = {}, opts = {}) {
    if (!ws || ws.readyState !== 1) return false;
    if (ws.bufferedAmount > MAX_WS_BUFFER_BYTES) return false;
    ws.send(serializeMessage(type, payload, opts));
    return true;
  }

  send(serverId, type, payload = {}, opts = {}) {
    const session = this.agents.get(serverId);
    if (!session) return false;
    return this.sendRaw(session.ws, type, payload, opts);
  }

  request(serverId, type, payload = {}, { timeoutMs = 15_000 } = {}) {
    const session = this.agents.get(serverId);
    if (!session || session.ws.readyState !== 1) {
      return Promise.reject(new Error(`Server ${serverId} is offline.`));
    }
    const id = `rpc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRpc.delete(id);
        reject(new Error(`Timed out waiting for ${type} from ${serverId}.`));
      }, timeoutMs);
      timer.unref?.();
      this.pendingRpc.set(id, { resolve, reject, timer });
      const ok = this.sendRaw(session.ws, type, payload, { id });
      if (!ok) {
        clearTimeout(timer);
        this.pendingRpc.delete(id);
        reject(new Error(`Could not send ${type} to ${serverId} (buffer full or closed).`));
      }
    });
  }
}
