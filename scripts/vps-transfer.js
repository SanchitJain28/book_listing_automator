#!/usr/bin/env node
"use strict";

/**
 * Reusable VPS chunk uploader & output downloader using VPSInfo.md credentials.
 * Replaces dated upload-vps-*.js and download-vps-*.js scripts.
 *
 * Usage:
 *   node scripts/vps-transfer.js --mode upload --date 2026-11-12 [--platform amazon-india] [--servers 3-16]
 *   node scripts/vps-transfer.js --mode download --date 2026-11-12 [--platform amazon-isbn-enchanced] [--servers 3-16]
 */

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const {
  PROJECT_ROOT,
  loadVpsServers,
  parseCliArgs,
  resolveBatchPaths,
} = require("./lib/vpsInfo");

const REMOTE_ROOT = "/root/book_listing_automator";

function runSshPass(password, binary, args, stdio = "pipe") {
  const result = spawnSync("sshpass", ["-p", password, binary, ...args], {
    stdio,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error((result.stderr || "").trim() || `${binary} exited with code ${result.status}`);
  }
  return result;
}

function uploadChunks({ servers, localDir, remoteDir }) {
  console.log(`🚀 Uploading chunks from ${localDir} -> ${remoteDir} (${servers.length} VPSes)\n`);
  for (const vps of servers) {
    const filename = `chunk-vps${vps.id}.txt`;
    const localFile = path.join(localDir, filename);
    if (!fs.existsSync(localFile)) {
      console.error(`❌ Local chunk not found: ${localFile}`);
      continue;
    }
    console.log(`📡 [${vps.name} | ${vps.ip}] Uploading ${filename}...`);
    try {
      runSshPass(vps.password, "ssh", [
        "-o", "StrictHostKeyChecking=no",
        "-o", "ConnectTimeout=15",
        `root@${vps.ip}`,
        `mkdir -p "${remoteDir}"`,
      ]);
      runSshPass(
        vps.password,
        "scp",
        [
          "-o", "StrictHostKeyChecking=no",
          "-o", "ConnectTimeout=15",
          localFile,
          `root@${vps.ip}:${remoteDir}/${filename}`,
        ],
        "inherit",
      );
      console.log(`✅ [${vps.name}] Uploaded ${filename}\n`);
    } catch (err) {
      console.error(`❌ [${vps.name}] Error: ${err.message}\n`);
    }
  }
}

function downloadChunks({ servers, localDir, mirrorDir, remoteDir }) {
  fs.mkdirSync(localDir, { recursive: true });
  if (mirrorDir) fs.mkdirSync(mirrorDir, { recursive: true });

  console.log(`🚀 Downloading chunks from ${remoteDir} -> ${localDir} (${servers.length} VPSes)\n`);
  const summary = [];

  for (const vps of servers) {
    const filename = `chunk-vps${vps.id}.json`;
    const localFile = path.join(localDir, filename);
    console.log(`⬇️ [${vps.name} | ${vps.ip}] Fetching ${filename}...`);
    try {
      runSshPass(vps.password, "scp", [
        "-o", "StrictHostKeyChecking=no",
        "-o", "ConnectTimeout=15",
        `root@${vps.ip}:${remoteDir}/${filename}`,
        localFile,
      ]);
      if (fs.existsSync(localFile)) {
        if (mirrorDir) fs.copyFileSync(localFile, path.join(mirrorDir, filename));
        const stats = fs.statSync(localFile);
        const lines = fs.readFileSync(localFile, "utf8").trim().split("\n").filter(Boolean).length;
        console.log(`✅ [${vps.name}] Saved ${filename} (${lines} lines, ${(stats.size / 1024).toFixed(2)} KB)\n`);
        summary.push({ id: vps.id, ip: vps.ip, file: filename, lines, status: "OK" });
      } else {
        summary.push({ id: vps.id, ip: vps.ip, file: filename, lines: 0, status: "NOT_FOUND" });
      }
    } catch (err) {
      console.error(`❌ [${vps.name}] Download failed: ${err.message}\n`);
      summary.push({ id: vps.id, ip: vps.ip, file: filename, lines: 0, status: "ERROR" });
    }
  }

  console.table(summary);
}

function main() {
  const args = parseCliArgs();
  const mode = args.mode || args._[0];
  const date = args.date || args._[1];
  const platform = args.platform || "amazon-india";

  if (!["upload", "download"].includes(mode) || !date) {
    console.error(
      "Usage: node scripts/vps-transfer.js --mode <upload|download> --date YYYY-MM-DD [--platform amazon-india] [--servers 3-16]",
    );
    process.exit(1);
  }

  const servers = loadVpsServers(PROJECT_ROOT, args.servers || null);
  if (!servers.length) {
    console.error("❌ No matching servers found in VPSInfo.md.");
    process.exit(1);
  }

  const batch = resolveBatchPaths({ platform, date });
  if (mode === "upload") {
    const rel = path.relative(PROJECT_ROOT, batch.inputChunksDir);
    uploadChunks({
      servers,
      localDir: batch.inputChunksDir,
      remoteDir: `${REMOTE_ROOT}/${rel}`,
    });
  } else {
    const primaryLocal = batch.nestedOutputChunksDir || batch.outputChunksDir;
    const mirrorLocal = batch.nestedOutputChunksDir ? batch.outputChunksDir : null;
    const rel = path.relative(PROJECT_ROOT, primaryLocal);
    downloadChunks({
      servers,
      localDir: primaryLocal,
      mirrorDir: mirrorLocal,
      remoteDir: `${REMOTE_ROOT}/${rel}`,
    });
  }
}

if (require.main === module) {
  main();
}
