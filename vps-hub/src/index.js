import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHubServer } from './server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.resolve(__dirname, '../data/hub.db');

const host = process.env.VPS_HUB_HOST || '127.0.0.1';
const port = Number(process.env.VPS_HUB_PORT || 8787);
const dbPath = process.env.VPS_HUB_DB_PATH || defaultDbPath;
const publicUrl = process.env.VPS_HUB_PUBLIC_URL || '';
const adminPassword = process.env.VPS_HUB_PASSWORD || null;
const adminToken = process.env.VPS_HUB_ADMIN_TOKEN || null;
const allowNoAuth = process.env.VPS_HUB_ALLOW_NO_AUTH === '1' || (!adminPassword && !adminToken && (host === '127.0.0.1' || host === 'localhost'));
const staticDir = process.env.VPS_HUB_STATIC_DIR || null;

if (!allowNoAuth && !adminPassword && !adminToken) {
  console.error('❌ Refusing to bind publicly without VPS_HUB_PASSWORD or VPS_HUB_ADMIN_TOKEN.');
  process.exit(1);
}

const hub = createHubServer({
  dbPath,
  host,
  port,
  publicUrl,
  adminPassword,
  adminToken,
  allowNoAuth,
  staticDir,
});

const info = await hub.start();
console.log(`🚀 VPS Hub running at ${info.httpUrl}`);
console.log(`   Agent WS : ${info.wsAgentUrl}`);
console.log(`   Client WS: ${info.wsClientUrl}`);
console.log(`   SQLite DB: ${dbPath}`);
console.log(`   Auth     : ${hub.auth.isAuthEnabled() ? 'Enabled (password/token required)' : 'Local open mode (127.0.0.1 only)'}`);

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nReceived ${signal}, shutting down VPS Hub gracefully...`);
  await hub.close();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
