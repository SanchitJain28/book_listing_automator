#!/usr/bin/env node
"use strict";

/**
 * Reusable ISBN chunk splitter for multi-VPS runs.
 * Replaces dated split-YYYY-MM-DD.js scripts.
 *
 * Usage:
 *   node scripts/split-chunks.js --date 2026-11-12 --platform amazon-india --servers 3-16
 *   node scripts/split-chunks.js --input path/to/input.txt --out-dir path/to/chunks --servers 1-11
 */

const fs = require("node:fs");
const path = require("node:path");
const {
  PROJECT_ROOT,
  parseCliArgs,
  parseServerIds,
  readIsbnLines,
  resolveBatchPaths,
} = require("./lib/vpsInfo");

function main() {
  const args = parseCliArgs();
  const date = args.date || args._[0];
  const platform = args.platform || "amazon-india";
  const serverIds = parseServerIds(args.servers || "3-16");

  if (!date && !args.input) {
    console.error(
      "Usage: node scripts/split-chunks.js --date YYYY-MM-DD [--platform amazon-india] [--servers 3-16] [--input file] [--out-dir dir]",
    );
    process.exit(1);
  }
  if (!serverIds.length) {
    console.error("❌ No valid VPS server IDs provided via --servers.");
    process.exit(1);
  }

  const batch = date ? resolveBatchPaths({ platform, date }) : null;
  const inputFile = args.input
    ? path.resolve(PROJECT_ROOT, args.input)
    : batch.inputFile;
  const chunksDir = args["out-dir"]
    ? path.resolve(PROJECT_ROOT, args["out-dir"])
    : batch.inputChunksDir;

  if (!fs.existsSync(inputFile)) {
    console.error(`❌ Input file not found: ${inputFile}`);
    process.exit(1);
  }

  fs.mkdirSync(chunksDir, { recursive: true });
  const lines = readIsbnLines(inputFile);
  const totalChunks = serverIds.length;
  const baseSize = Math.floor(lines.length / totalChunks);
  const remainder = lines.length % totalChunks;

  console.log("==================================================");
  console.log(`📋 Splitting ${lines.length.toLocaleString()} ISBNs (${platform}${date ? ` · ${date}` : ""})`);
  console.log(`📦 Targets: ${totalChunks} chunks (VPS ${serverIds[0]}..${serverIds[serverIds.length - 1]})`);
  console.log(`   Base size: ${baseSize}/chunk | Remainder: ${remainder} chunks get +1`);
  console.log("==================================================\n");

  let startIndex = 0;
  let totalWritten = 0;

  serverIds.forEach((id, i) => {
    const filename = `chunk-vps${id}.txt`;
    const size = baseSize + (i < remainder ? 1 : 0);
    const chunkItems = lines.slice(startIndex, startIndex + size);
    startIndex += size;
    totalWritten += chunkItems.length;

    const destPath = path.join(chunksDir, filename);
    fs.writeFileSync(destPath, chunkItems.join("\n") + "\n", "utf8");
    console.log(
      `  📄 [${String(i + 1).padStart(2, "0")}/${totalChunks}] ${filename.padEnd(16)}: ${String(chunkItems.length).padStart(5)} ISBNs -> ${destPath}`,
    );
  });

  console.log(`\n✅ Verification: ${totalWritten} / ${lines.length} ISBNs written to ${chunksDir}`);
}

if (require.main === module) {
  main();
}
