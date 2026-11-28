import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { MSG, parseMessage, serializeMessage } from '../../vps-protocol/messages.js';
import { createHubServer } from './server.js';
import { createAgent } from '../../vps-agent/src/agent.js';

function waitForClientMessage(ws, predicate, label = 'message', timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMsg);
      reject(new Error(`Timed out waiting for client WS ${label}.`));
    }, timeoutMs);
    const onMsg = raw => {
      const parsed = parseMessage(raw);
      if (parsed.ok && predicate(parsed.message)) {
        clearTimeout(timer);
        ws.off('message', onMsg);
        resolve(parsed.message);
      }
    };
    ws.on('message', onMsg);
  });
}

test('full end-to-end Hub + Agent lifecycle: auth, enroll, telemetry, logs, rotation, fleet cmds, cancel, file sync, security', async t => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vps-hub-e2e-'));
  const logsDir = path.join(tmpDir, 'logs');
  await fs.mkdir(logsDir, { recursive: true });
  const testLogFile = path.join(logsDir, 'app.log');
  await fs.writeFile(testLogFile, 'boot line 1\nboot line 2\n', 'utf8');
  await fs.writeFile(path.join(tmpDir, '.env'), 'SECRET_API_KEY=super_secret_value_999\n', 'utf8');

  const hub = createHubServer({
    dbPath: ':memory:',
    host: '127.0.0.1',
    port: 0,
    adminPassword: 'test-admin-password',
    adminToken: 'test-admin-token',
    heartbeatMs: 2000,
    staleMs: 6000,
  });

  const info = await hub.start();
  const agents = [];
  let clientWs = null;

  t.after(async () => {
    clientWs?.close();
    for (const a of agents) a.close();
    await hub.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  // 1. Unauthenticated API call is rejected
  const unauthRes = await fetch(`${info.httpUrl}/api/servers`);
  assert.equal(unauthRes.status, 401);

  // 2. Login via password works and sets session cookie
  const loginRes = await fetch(`${info.httpUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'test-admin-password' }),
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.equal(loginData.ok, true);
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${loginData.token}`,
  };

  // 3. Create one-time enrollment token and enroll VPS-1
  const enrollTokRes = await fetch(`${info.httpUrl}/api/servers/enroll-token`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ serverId: 'vps-1', name: 'VPS 1', tags: ['scrapers'] }),
  });
  assert.equal(enrollTokRes.status, 201);
  const { token: oneTimeToken, installCommand } = await enrollTokRes.json();
  assert.ok(installCommand.includes(oneTimeToken));

  const enrollRes = await fetch(`${info.httpUrl}/api/enroll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: oneTimeToken, hostname: 'vps1.local', osInfo: 'Ubuntu 24.04' }),
  });
  assert.equal(enrollRes.status, 201);
  const enrolled1 = await enrollRes.json();
  assert.equal(enrolled1.serverId, 'vps-1');
  assert.ok(enrolled1.agentToken);

  // One-time token cannot be reused
  const replayRes = await fetch(`${info.httpUrl}/api/enroll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: oneTimeToken }),
  });
  assert.equal(replayRes.status, 401);

  // Also register a second server VPS-2 directly
  const reg2Res = await fetch(`${info.httpUrl}/api/servers/register`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ id: 'vps-2', name: 'VPS 2', tags: ['google-links'] }),
  });
  const enrolled2 = await reg2Res.json();

  // 4. Connect Dashboard Client WS
  clientWs = new WebSocket(`${info.wsClientUrl}?token=${encodeURIComponent(loginData.token)}`);
  const snapPromise = waitForClientMessage(clientWs, m => m.type === MSG.FLEET_SNAPSHOT, 'FLEET_SNAPSHOT');
  await new Promise(resolve => clientWs.once('open', resolve));
  const snapshot = await snapPromise;
  assert.equal(snapshot.payload.servers.length, 2);

  // 5. Boot both real Node.js agents and verify they come online + push telemetry
  const agent1 = createAgent({
    hubUrl: info.wsAgentUrl,
    serverId: 'vps-1',
    agentToken: enrolled1.agentToken,
    projectRoot: tmpDir,
    stateDir: path.join(tmpDir, 'state-1'),
    telemetryIntervalMs: 1200,
  });
  const agent2 = createAgent({
    hubUrl: info.wsAgentUrl,
    serverId: 'vps-2',
    agentToken: enrolled2.agentToken,
    projectRoot: tmpDir,
    stateDir: path.join(tmpDir, 'state-2'),
    telemetryIntervalMs: 1200,
  });
  agents.push(agent1, agent2);

  const telPromise = waitForClientMessage(
    clientWs,
    m => m.type === MSG.TELEMETRY_SNAPSHOT && m.payload.serverId === 'vps-1',
    'TELEMETRY_SNAPSHOT',
  );
  agent1.start();
  agent2.start();
  const telMsg = await telPromise;
  assert.equal(typeof telMsg.payload.telemetry.memory.totalBytes, 'number');
  assert.ok(telMsg.payload.telemetry.cpu.cores >= 1);

  // Wait until agent2 is also connected
  if (!hub.registry.isOnline('vps-2')) {
    await new Promise(resolve => hub.registry.once('agent.connected', resolve));
  }

  // 6. Real-time Log Streaming: initial tail + live append + secret redaction + rotation
  const streamId = 'stream_app_log';
  const initLogPromise = waitForClientMessage(
    clientWs,
    m => m.type === MSG.LOGS_CHUNK && m.payload.streamId === streamId,
    'LOGS_CHUNK_INIT',
  );
  clientWs.send(
    serializeMessage(MSG.LOGS_SUBSCRIBE, {
      serverId: 'vps-1',
      streamId,
      sourceType: 'file',
      target: 'logs/app.log',
      lines: 50,
    }),
  );
  const initLog = await initLogPromise;
  assert.ok(initLog.payload.lines.some(l => l.text.includes('boot line 2')));

  // Append a live line containing an .env secret and verify sub-second delivery + redaction
  const liveLogPromise = waitForClientMessage(
    clientWs,
    m => m.type === MSG.LOGS_CHUNK && m.payload.streamId === streamId && m.payload.lines.some(l => l.text.includes('live event')),
    'LOGS_CHUNK_LIVE',
  );
  const appendAt = Date.now();
  await fs.appendFile(testLogFile, 'ERROR live event secret=super_secret_value_999\n', 'utf8');
  const liveLog = await liveLogPromise;
  const deliveryLatencyMs = Date.now() - appendAt;
  assert.ok(deliveryLatencyMs < 1000, `Expected <1000ms log delivery, got ${deliveryLatencyMs}ms`);
  const lineObj = liveLog.payload.lines.find(l => l.text.includes('live event'));
  assert.equal(lineObj.level, 'error');
  assert.ok(!lineObj.text.includes('super_secret_value_999'), 'Secret must be redacted');

  // Test log rotation (truncate)
  const rotatedPromise = waitForClientMessage(
    clientWs,
    m => m.type === MSG.LOGS_ROTATED && m.payload.streamId === streamId,
    'LOGS_ROTATED',
  );
  await fs.writeFile(testLogFile, 'fresh rotated line\n', 'utf8');
  await rotatedPromise;

  clientWs.send(serializeMessage(MSG.LOGS_UNSUBSCRIBE, { serverId: 'vps-1', streamId }));

  // 7. Fleet Command Execution (multi-VPS) + Dangerous Command Guardrail
  const dangerRes = await fetch(`${info.httpUrl}/api/commands/exec`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ command: 'rm -rf /tmp/nope', serverIds: ['vps-1'] }),
  });
  assert.equal(dangerRes.status, 400);
  const dangerBody = await dangerRes.json();
  assert.equal(dangerBody.code, 'DANGEROUS_COMMAND');

  const fleetRes = await fetch(`${info.httpUrl}/api/commands/exec`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ command: 'echo "hello from fleet" && echo "err line" >&2', serverIds: ['vps-1', 'vps-2'] }),
  });
  assert.equal(fleetRes.status, 202);
  const { run } = await fleetRes.json();
  assert.equal(run.targetCount, 2);

  // Wait for both targets to complete
  await waitForClientMessage(
    clientWs,
    m =>
      m.type === MSG.FLEET_RUN_UPDATE &&
      m.payload.run?.id === run.id &&
      m.payload.run.status === 'completed',
    'FLEET_RUN_UPDATE',
    6000,
  );
  const runDetailRes = await fetch(`${info.httpUrl}/api/commands/${run.id}`, { headers: authHeaders });
  const { run: finishedRun } = await runDetailRes.json();
  assert.equal(finishedRun.status, 'completed');
  assert.ok(finishedRun.targets.every(t => t.exitCode === 0 && t.outputTail.includes('hello from fleet')));

  // 8. Cancel a long-running command cleanly
  const longRes = await fetch(`${info.httpUrl}/api/commands/exec`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ command: 'sleep 30', serverIds: ['vps-1'] }),
  });
  const { run: longRun } = await longRes.json();
  const cancelledPromise = waitForClientMessage(
    clientWs,
    m => m.type === MSG.CMD_DONE && m.payload.runId === longRun.id && m.payload.status === 'cancelled',
    'CMD_DONE_CANCELLED',
    6000,
  );
  await new Promise(r => setTimeout(r, 150));
  await fetch(`${info.httpUrl}/api/commands/${longRun.id}/cancel`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ serverId: 'vps-1' }),
  });
  await cancelledPromise;

  // 9. Out-of-band File Browse, Upload, Download & Path Traversal Protection
  const uploadPayload = Buffer.from('{"isbn":"9780143127741","price":499}\n', 'utf8');
  const uploadRes = await fetch(
    `${info.httpUrl}/api/servers/vps-1/files/upload?path=${encodeURIComponent('output/google-links/test-out.jsonl')}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${loginData.token}` },
      body: uploadPayload,
    },
  );
  assert.equal(uploadRes.status, 200);
  const uploadMeta = await uploadRes.json();
  assert.equal(uploadMeta.ok, true);
  assert.equal(uploadMeta.bytes, uploadPayload.length);

  const listRes = await fetch(
    `${info.httpUrl}/api/servers/vps-1/files?path=${encodeURIComponent('output/google-links')}`,
    { headers: authHeaders },
  );
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.ok(listData.items.some(i => i.name === 'test-out.jsonl'));

  const dlRes = await fetch(
    `${info.httpUrl}/api/servers/vps-1/files/download?path=${encodeURIComponent('output/google-links/test-out.jsonl')}`,
    { headers: authHeaders },
  );
  assert.equal(dlRes.status, 200);
  const dlText = await dlRes.text();
  assert.equal(dlText, uploadPayload.toString('utf8'));

  // Traversal outside projectRoot must be rejected
  const evilListRes = await fetch(
    `${info.httpUrl}/api/servers/vps-1/files?path=${encodeURIComponent('../../etc')}`,
    { headers: authHeaders },
  );
  assert.equal(evilListRes.status, 500);
});
