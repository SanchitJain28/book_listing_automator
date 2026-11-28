import EventEmitter from 'node:events';
import WebSocket from 'ws';
import { MSG, parseMessage, serializeMessage } from '../../vps-protocol/messages.js';

const MAX_BUFFER_BYTES = 4 * 1024 * 1024;

export class AgentWsClient extends EventEmitter {
  constructor({
    hubUrl,
    serverId,
    agentToken,
    helloMeta = {},
    minBackoffMs = 1000,
    maxBackoffMs = 30_000,
    staleMs = 55_000,
  }) {
    super();
    this.hubUrl = hubUrl;
    this.serverId = serverId;
    this.agentToken = agentToken;
    this.helloMeta = helloMeta;
    this.minBackoffMs = minBackoffMs;
    this.maxBackoffMs = maxBackoffMs;
    this.staleMs = staleMs;

    this.ws = null;
    this.closed = false;
    this.connected = false;
    this.attempt = 0;
    this.reconnectTimer = null;
    this.watchdogTimer = null;
    this.lastActivityAt = Date.now();
  }

  start() {
    this.closed = false;
    this.connect();
  }

  connect() {
    if (this.closed) return;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;

    const ws = new WebSocket(this.hubUrl, {
      handshakeTimeout: 10_000,
      perMessageDeflate: false,
    });
    this.ws = ws;

    ws.on('open', () => {
      if (this.closed || this.ws !== ws) {
        ws.close();
        return;
      }
      this.attempt = 0;
      this.lastActivityAt = Date.now();
      this.send(MSG.AGENT_HELLO, {
        serverId: this.serverId,
        token: this.agentToken,
        ...this.helloMeta,
      });
      this.startWatchdog();
    });

    ws.on('message', raw => {
      this.lastActivityAt = Date.now();
      const parsed = parseMessage(raw);
      if (!parsed.ok) return;
      const msg = parsed.message;

      if (msg.type === MSG.HUB_WELCOME) {
        this.connected = true;
        this.emit('welcome', msg.payload);
        return;
      }
      if (msg.type === MSG.PING) {
        this.send(MSG.PONG, { sentAt: msg.payload?.sentAt || msg.ts, agentTime: Date.now() }, { replyTo: msg.id });
        return;
      }
      this.emit('message', msg);
    });

    ws.on('close', (code, reasonBuf) => {
      this.stopWatchdog();
      if (this.ws === ws) this.ws = null;
      const wasConnected = this.connected;
      this.connected = false;
      if (wasConnected) {
        this.emit('disconnected', { code, reason: reasonBuf?.toString?.() || '' });
      }
      // 4003 = unauthorized / revoked token -> back off longer but still retry in case rotated
      if (!this.closed) {
        this.scheduleReconnect(code === 4003 ? 15_000 : null);
      }
    });

    ws.on('error', err => {
      this.emit('error', err);
    });
  }

  startWatchdog() {
    this.stopWatchdog();
    this.watchdogTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      if (Date.now() - this.lastActivityAt > this.staleMs) {
        try {
          this.ws.terminate();
        } catch {}
      }
    }, 10_000);
    this.watchdogTimer.unref?.();
  }

  stopWatchdog() {
    clearInterval(this.watchdogTimer);
    this.watchdogTimer = null;
  }

  scheduleReconnect(overrideMinMs = null) {
    if (this.closed || this.reconnectTimer) return;
    this.attempt += 1;
    const base = overrideMinMs || Math.min(this.maxBackoffMs, this.minBackoffMs * 2 ** Math.min(this.attempt - 1, 6));
    const jitter = base * (0.75 + Math.random() * 0.5);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, Math.round(jitter));
    this.reconnectTimer.unref?.();
  }

  send(type, payload = {}, opts = {}) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    if (this.ws.bufferedAmount > MAX_BUFFER_BYTES) return false;
    this.ws.send(serializeMessage(type, payload, opts));
    return true;
  }

  close() {
    this.closed = true;
    this.connected = false;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.stopWatchdog();
    if (this.ws) {
      try {
        this.ws.close(1000, 'Agent stopping');
      } catch {}
      this.ws = null;
    }
  }
}
