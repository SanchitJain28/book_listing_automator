import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MSG,
  PROTOCOL_VERSION,
  createMessage,
  detectDangerousCommand,
  parseMessage,
  sanitizeServerId,
  serializeMessage,
} from './messages.js';
import { redactText, redactValue } from './redact.js';

test('protocol create/serialize/parse roundtrip', () => {
  const raw = serializeMessage(MSG.AGENT_HELLO, { serverId: 'vps-1', version: '1.0.0' });
  const parsed = parseMessage(raw);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.message.v, PROTOCOL_VERSION);
  assert.equal(parsed.message.type, MSG.AGENT_HELLO);
  assert.equal(parsed.message.payload.serverId, 'vps-1');
});

test('parseMessage rejects malformed or unknown messages', () => {
  assert.equal(parseMessage('not json').ok, false);
  assert.equal(parseMessage(JSON.stringify({ v: 99, type: MSG.PING, id: '1' })).ok, false);
  assert.equal(parseMessage(JSON.stringify({ v: 1, type: 'evil.type', id: '1' })).ok, false);
  assert.equal(parseMessage(JSON.stringify({ v: 1, type: MSG.PING, id: '' })).ok, false);
  assert.equal(parseMessage(JSON.stringify({ v: 1, type: MSG.PING, id: '1', payload: [] })).ok, false);
});

test('detectDangerousCommand flags destructive commands and allows normal ones', () => {
  assert.equal(detectDangerousCommand('rm -rf /tmp/foo').dangerous, true);
  assert.equal(detectDangerousCommand('sudo reboot').dangerous, true);
  assert.equal(detectDangerousCommand('dd if=/dev/zero of=/dev/sda').dangerous, true);
  assert.equal(detectDangerousCommand('git pull && npm test').dangerous, false);
  assert.equal(detectDangerousCommand('tmux ls').dangerous, false);
});

test('sanitizeServerId normalizes server IDs', () => {
  assert.equal(sanitizeServerId('  VPS 12! '), 'vps-12');
  assert.equal(sanitizeServerId('prod_eu-01'), 'prod_eu-01');
  assert.equal(sanitizeServerId('   '), null);
});

test('redactText and redactValue strip secrets and sensitive fields', () => {
  const text = 'Connecting to https://user:superpass123@host.io with token=abc123456 and MY_SECRET_XYZ';
  const cleaned = redactText(text, ['MY_SECRET_XYZ']);
  assert.ok(!cleaned.includes('superpass123'));
  assert.ok(!cleaned.includes('abc123456'));
  assert.ok(!cleaned.includes('MY_SECRET_XYZ'));

  const obj = redactValue({ host: '1.2.3.4', api_key: 'secret999', nested: { password: 'pw' } });
  assert.equal(obj.api_key, '[REDACTED]');
  assert.equal(obj.nested.password, '[REDACTED]');
  assert.equal(obj.host, '1.2.3.4');
});
