import fs from 'node:fs/promises';

const SENSITIVE_KEY_RE = /password|passwd|private_key|authorization|api[_-]?key|access[_-]?token|secret|token_hash|agent_token/i;

export function stripControlChars(text, { preserveAnsi = false } = {}) {
  if (typeof text !== 'string') return '';
  let out = text;
  if (!preserveAnsi) {
    out = out
      .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, '')
      .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
  }
  return out.replace(/[\x00-\x08\x0b-\x0c\x0e-\x1f\x7f]/g, '');
}

export function redactText(text, secrets = [], { preserveAnsi = false } = {}) {
  if (typeof text !== 'string') return '';
  let out = stripControlChars(text, { preserveAnsi })
    .replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/g, '[REDACTED PRIVATE KEY]')
    .replace(
      /((?:password|passwd|api[_-]?key|token|authorization|cookie|secret|vps_agent_token)\s*[=:]\s*)(?:Bearer\s+)?[^\s&,;'"]+/gi,
      '$1[REDACTED]',
    );

  if (Array.isArray(secrets) && secrets.length) {
    for (const secret of secrets) {
      if (typeof secret === 'string' && secret.length >= 6) {
        out = out.split(secret).join('[REDACTED]');
      }
    }
  }
  return out;
}

export function redactValue(value, secrets = [], opts = {}) {
  if (Array.isArray(value)) {
    return value.map(item => redactValue(item, secrets, opts));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY_RE.test(key) ? '[REDACTED]' : redactValue(item, secrets, opts);
    }
    return out;
  }
  if (typeof value === 'string') {
    return redactText(value, secrets, opts);
  }
  return value;
}

export async function loadEnvSecrets(envPath, extraSecrets = []) {
  const secrets = [...extraSecrets].filter(s => typeof s === 'string' && s.length >= 6);
  if (envPath) {
    try {
      const content = await fs.readFile(envPath, 'utf8');
      for (const line of content.split('\n')) {
        if (!/^\s*[^#=]+=/.test(line)) continue;
        const val = line.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '');
        if (val.length >= 6) secrets.push(val);
      }
    } catch {
      // Missing .env is fine
    }
  }
  return [...new Set(secrets)];
}
