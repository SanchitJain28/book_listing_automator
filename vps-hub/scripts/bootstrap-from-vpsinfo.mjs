#!/usr/bin/env node
/**
 * One-time migration helper: reads VPSInfo.md, mints a one-time enrollment token
 * for each VPS on the Hub, pulls the latest repo on the VPS over SSH, and runs install.sh.
 *
 * Usage:
 *   VPS_HUB_URL=https://hub.yourdomain.com VPS_HUB_ADMIN_TOKEN=... node vps-hub/scripts/bootstrap-from-vpsinfo.mjs
 * Optional:
 *   VPS_IDS=1,2,3 (limit to specific VPS numbers)
 *   DRY_RUN=1
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serversFromInfo } from '../../dashboard/server/vpsManager.js';
import { getConnectionPool } from '../../dashboard/server/vpsConnectionPool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

const hubUrl = (process.env.VPS_HUB_URL || '').replace(/\/$/, '');
const adminToken = process.env.VPS_HUB_ADMIN_TOKEN || '';
const filterIds = process.env.VPS_IDS ? new Set(process.env.VPS_IDS.split(',').map(s => s.trim())) : null;
const dryRun = process.env.DRY_RUN === '1';

if (!hubUrl || !adminToken) {
  console.error('Usage: VPS_HUB_URL=https://hub.yourdomain.com VPS_HUB_ADMIN_TOKEN=... node vps-hub/scripts/bootstrap-from-vpsinfo.mjs');
  process.exit(1);
}

const infoText = await fs.readFile(path.join(repoRoot, 'VPSInfo.md'), 'utf8');
const servers = serversFromInfo(infoText).filter(s => !filterIds || filterIds.has(s.id));

console.log(`Found ${servers.length} VPS(es) to enroll into ${hubUrl}${dryRun ? ' (DRY RUN)' : ''}...`);
const pool = getConnectionPool();

try {
  for (const server of servers) {
    const serverId = `vps-${server.id}`;
    console.log(`\n==> [${serverId}] ${server.name} (${server.ip})`);
    if (dryRun) {
      console.log(`    Would mint enrollment token and install vps-agent.service.`);
      continue;
    }

    const res = await fetch(`${hubUrl}/api/servers/enroll-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ serverId, name: server.name, tags: ['migrated'] }),
    });
    if (!res.ok) {
      console.error(`    ❌ Failed to mint enrollment token (${res.status}): ${await res.text()}`);
      continue;
    }
    const { installCommand } = await res.json();
    const remoteCmd = `cd /root/book_listing_automator && git pull --ff-only origin main && ${installCommand}`;

    try {
      const { stdout, stderr, code } = await pool.exec(server, remoteCmd, '', { timeout: 120_000 });
      if (code === 0) {
        console.log(`    ✅ Enrolled ${serverId} successfully.`);
      } else {
        console.error(`    ❌ Exit ${code}: ${(stderr || stdout).slice(-400)}`);
      }
    } catch (err) {
      console.error(`    ❌ SSH bootstrap error: ${err.message}`);
    }
  }
} finally {
  pool.close();
}
