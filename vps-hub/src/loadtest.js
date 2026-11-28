import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { MSG, parseMessage } from '../../vps-protocol/messages.js';
import { createHubServer } from './server.js';
import { createAgent } from '../../vps-agent/src/agent.js';

const AGENT_COUNT = Number(process.env.LOADTEST_AGENTS || 50);

async function run() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vps-hub-load-'));
  const hub = createHubServer({
    dbPath: ':memory:',
    host: '127.0.0.1',
    port: 0,
    allowNoAuth: true,
    heartbeatMs: 10_000,
    staleMs: 30_000,
  });
  const info = await hub.start();
  const agents = [];
  let clientWs;

  try {
    const t0 = Date.now();
    const serverIds = [];
    for (let i = 1; i <= AGENT_COUNT; i++) {
      const id = `vps-${String(i).padStart(2, '0')}`;
      serverIds.push(id);
      const res = await fetch(`${info.httpUrl}/api/servers/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name: `VPS ${i}`, tags: [i <= 25 ? 'batch-a' : 'batch-b'] }),
      });
      const { agentToken } = await res.json();
      const agent = createAgent({
        hubUrl: info.wsAgentUrl,
        serverId: id,
        agentToken,
        projectRoot: tmpDir,
        telemetryIntervalMs: 5000,
      });
      agents.push(agent);
      agent.start();
    }

    // Wait for all agents to connect
    const deadline = Date.now() + 15_000;
    while (hub.registry.agents.size < AGENT_COUNT && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 50));
    }
    const connectMs = Date.now() - t0;
    if (hub.registry.agents.size !== AGENT_COUNT) {
      throw new Error(`Only ${hub.registry.agents.size}/${AGENT_COUNT} agents connected.`);
    }

    // Connect a dashboard client and run a 50-VPS parallel fleet broadcast command
    clientWs = new WebSocket(info.wsClientUrl);
    await new Promise(resolve => clientWs.once('open', resolve));

    const latencies = [];
    let completedTargets = 0;

    const cmdStart = Date.now();
    const donePromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Fleet command timed out (${completedTargets}/${AGENT_COUNT} done)`)), 15_000);
      clientWs.on('message', raw => {
        const parsed = parseMessage(raw);
        if (!parsed.ok) return;
        const msg = parsed.message;
        if (msg.type === MSG.CMD_OUTPUT && msg.payload.agentTs) {
          latencies.push(Date.now() - msg.payload.agentTs);
        }
        if (msg.type === MSG.CMD_DONE) {
          completedTargets += 1;
          if (completedTargets >= AGENT_COUNT) {
            clearTimeout(timer);
            resolve();
          }
        }
      });
    });

    const execRes = await fetch(`${info.httpUrl}/api/commands/exec`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'echo "ok $(hostname)"', serverIds }),
    });
    if (execRes.status !== 202) throw new Error(`Exec failed: ${execRes.status}`);
    await donePromise;
    const fleetDurationMs = Date.now() - cmdStart;

    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
    const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
    const rssMb = (process.memoryUsage().rss / (1024 * 1024)).toFixed(1);

    console.log(`✅ Load test passed with ${AGENT_COUNT} simultaneous agents!`);
    console.log(`   All ${AGENT_COUNT} agents connected : ${connectMs} ms`);
    console.log(`   50-VPS parallel broadcast : ${fleetDurationMs} ms`);
    console.log(`   Stream latency p50 / p95  : ${p50} ms / ${p95} ms`);
    console.log(`   Combined Hub+50Agents RSS : ${rssMb} MB`);
  } finally {
    clientWs?.close();
    for (const a of agents) a.close();
    await hub.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

run().catch(err => {
  console.error('❌ Load test failed:', err);
  process.exit(1);
});
