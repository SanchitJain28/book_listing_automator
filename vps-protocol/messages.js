import crypto from 'node:crypto';

export const PROTOCOL_VERSION = 1;

export const MSG = Object.freeze({
  // Lifecycle
  AGENT_HELLO: 'agent.hello',
  HUB_WELCOME: 'hub.welcome',
  PING: 'ping',
  PONG: 'pong',
  ERROR: 'error',

  // Telemetry
  TELEMETRY_SNAPSHOT: 'telemetry.snapshot',
  TELEMETRY_RATE: 'telemetry.rate',

  // Logs
  LOGS_SUBSCRIBE: 'logs.subscribe',
  LOGS_UNSUBSCRIBE: 'logs.unsubscribe',
  LOGS_CHUNK: 'logs.chunk',
  LOGS_ROTATED: 'logs.rotated',
  LOGS_ERROR: 'logs.error',
  LOGS_SOURCES_LIST: 'logs.sources.list',
  LOGS_SOURCES_RESULT: 'logs.sources.result',

  // Commands
  CMD_EXEC: 'cmd.exec',
  CMD_CANCEL: 'cmd.cancel',
  CMD_OUTPUT: 'cmd.output',
  CMD_DONE: 'cmd.done',

  // Files (metadata over WS, binary payload over signed HTTP stream)
  FS_LIST: 'fs.list',
  FS_LIST_RESULT: 'fs.list.result',
  FS_UPLOAD_TO_HUB: 'fs.upload_to_hub',
  FS_DOWNLOAD_FROM_HUB: 'fs.download_from_hub',
  FS_TRANSFER_STATUS: 'fs.transfer.status',

  // Agent management
  AGENT_UPDATE: 'agent.update',
  AGENT_UPDATE_STATUS: 'agent.update.status',

  // Dashboard Client <-> Hub
  CLIENT_SUBSCRIBE: 'client.subscribe',
  CLIENT_FOCUS: 'client.focus',
  FLEET_SNAPSHOT: 'fleet.snapshot',
  SERVER_UPDATE: 'server.update',
  FLEET_RUN_UPDATE: 'fleet.run.update',
  ACTIVITY_EVENT: 'activity.event',
});

const VALID_TYPES = new Set(Object.values(MSG));

export function makeId(prefix = 'msg') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
}

export function createMessage(type, payload = {}, { id, replyTo, ts } = {}) {
  if (!VALID_TYPES.has(type)) {
    throw new Error(`Unknown protocol message type: ${type}`);
  }
  const envelope = {
    v: PROTOCOL_VERSION,
    type,
    id: id || makeId(),
    ts: typeof ts === 'number' ? ts : Date.now(),
    payload: payload ?? {},
  };
  if (replyTo) envelope.replyTo = replyTo;
  return envelope;
}

export function serializeMessage(type, payload = {}, opts = {}) {
  return JSON.stringify(createMessage(type, payload, opts));
}

export function parseMessage(raw) {
  let obj;
  try {
    const str = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
    obj = JSON.parse(str);
  } catch {
    return { ok: false, error: 'Invalid JSON frame.' };
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, error: 'Frame must be a JSON object.' };
  }
  if (obj.v !== PROTOCOL_VERSION) {
    return { ok: false, error: `Unsupported protocol version: ${obj.v}` };
  }
  if (typeof obj.type !== 'string' || !VALID_TYPES.has(obj.type)) {
    return { ok: false, error: `Unsupported message type: ${obj.type}` };
  }
  if (typeof obj.id !== 'string' || !obj.id || obj.id.length > 128) {
    return { ok: false, error: 'Invalid message id.' };
  }
  if (obj.payload !== undefined && (typeof obj.payload !== 'object' || obj.payload === null || Array.isArray(obj.payload))) {
    return { ok: false, error: 'Message payload must be an object.' };
  }
  return {
    ok: true,
    message: {
      v: obj.v,
      type: obj.type,
      id: obj.id,
      ts: typeof obj.ts === 'number' ? obj.ts : Date.now(),
      replyTo: typeof obj.replyTo === 'string' ? obj.replyTo : undefined,
      payload: obj.payload || {},
    },
  };
}

const DANGEROUS_PATTERNS = [
  { pattern: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f|\brm\s+-[a-zA-Z]*f[a-zA-Z]*r|\brm\s+--no-preserve-root/i, reason: 'Recursive force delete (rm -rf)' },
  { pattern: /\b(?:mkfs(?:\.\w+)?|fdisk|parted|wipefs)\b/i, reason: 'Disk formatting or partitioning command' },
  { pattern: /\bdd\s+[^\n]*\bof=\/dev\//i, reason: 'Raw device write via dd' },
  { pattern: /(?:^|[;&|]\s*)(?:sudo\s+)?(?:shutdown|reboot|poweroff|halt|init\s+[06]|systemctl\s+(?:reboot|poweroff|halt))\b/i, reason: 'System reboot or shutdown' },
  { pattern: />\s*\/dev\/(?:sd|vd|nvme|hd|xvd)/i, reason: 'Direct write to block device' },
  { pattern: /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/, reason: 'Fork bomb pattern' },
  { pattern: /\bchmod\s+-R\s+777\s+\/(?:\s|$)/i, reason: 'Recursive 777 on root filesystem' },
  { pattern: /\b(?:iptables\s+-F|ufw\s+disable)\b/i, reason: 'Firewall flush or disable' },
];

export function detectDangerousCommand(command) {
  const text = String(command || '').trim();
  if (!text) return { dangerous: false, reasons: [] };
  const reasons = [];
  for (const rule of DANGEROUS_PATTERNS) {
    if (rule.pattern.test(text)) reasons.push(rule.reason);
  }
  return { dangerous: reasons.length > 0, reasons };
}

export function sanitizeServerId(value) {
  const cleaned = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || null;
}
