import fs from 'node:fs';
import { createAgent } from './agent.js';

function loadConfig() {
  let fileCfg = {};
  const cfgPath = process.env.VPS_AGENT_CONFIG || '/etc/vps-agent/config.json';
  if (fs.existsSync(cfgPath)) {
    fileCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  }

  return {
    hubUrl: process.env.VPS_HUB_URL || fileCfg.hubUrl,
    serverId: process.env.VPS_AGENT_ID || fileCfg.serverId,
    agentToken: process.env.VPS_AGENT_TOKEN || fileCfg.agentToken,
    projectRoot: process.env.VPS_PROJECT_ROOT || fileCfg.projectRoot || '/root/book_listing_automator',
    stateDir: process.env.VPS_STATE_DIR || fileCfg.stateDir || '/var/lib/vps-agent',
  };
}

const config = loadConfig();
if (!config.hubUrl || !config.serverId || !config.agentToken) {
  console.error('❌ Missing agent config. Set VPS_HUB_URL, VPS_AGENT_ID, VPS_AGENT_TOKEN or /etc/vps-agent/config.json');
  process.exit(1);
}

const agent = createAgent(config);
agent.ws.on('welcome', info => {
  console.log(`✅ Connected to VPS Hub as ${config.serverId} (heartbeat ${info.heartbeatMs}ms)`);
});
agent.ws.on('disconnected', ({ code }) => {
  console.log(`⚠️ Disconnected from Hub (code ${code}), reconnecting with backoff...`);
});
agent.ws.on('error', err => {
  if (err?.code !== 'ECONNREFUSED') {
    console.error(`⚠️ WebSocket error: ${err?.message || err}`);
  }
});

agent.start();

let stopping = false;
function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`Stopping vps-agent (${signal})...`);
  agent.close();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
