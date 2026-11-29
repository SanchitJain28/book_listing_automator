"use strict";

const fs = require("node:fs");
const path = require("node:path");

const PROJECT_ROOT = path.resolve(__dirname, "../..");

function parseCliArgs(argv = process.argv.slice(2)) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const eq = token.indexOf("=");
      if (eq !== -1) {
        args[token.slice(2, eq)] = token.slice(eq + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith("--")) {
          args[key] = next;
          i++;
        } else {
          args[key] = true;
        }
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

function parseServerIds(spec) {
  if (!spec) return [];
  const ids = [];
  for (const part of String(spec).split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const range = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      const step = start <= end ? 1 : -1;
      for (let n = start; step > 0 ? n <= end : n >= end; n += step) {
        ids.push(String(n));
      }
    } else if (/^\d+$/.test(trimmed)) {
      ids.push(String(Number(trimmed)));
    }
  }
  return [...new Set(ids)];
}

function parseVpsInfo(contents) {
  return [
    ...contents.matchAll(
      /^##\s+VPS\s+(\d+)\s*$([\s\S]*?)(?=^##\s+VPS\s+\d+\s*$|$(?![\s\S]))/gim,
    ),
  ]
    .map((match) => {
      const ip = match[2].match(/^\s*-\s*IP\s*:\s*([^\s]+)\s*$/im)?.[1];
      const password = match[2]
        .match(/^\s*-\s*PASSWORD\s*:\s*(.*?)\s*$/im)?.[1]
        ?.replace(/^`|`$/g, "");
      if (
        !ip ||
        !password ||
        !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip) ||
        ip.split(".").some((n) => Number(n) > 255)
      ) {
        return null;
      }
      return { id: match[1], name: `VPS ${match[1]}`, ip, password };
    })
    .filter(Boolean);
}

function loadVpsServers(root = PROJECT_ROOT, serverSpec = null) {
  const infoPath = path.join(root, "VPSInfo.md");
  const servers = parseVpsInfo(fs.readFileSync(infoPath, "utf8"));
  if (!serverSpec) return servers;
  const wanted = parseServerIds(serverSpec);
  const byId = new Map(servers.map((s) => [s.id, s]));
  return wanted.map((id) => byId.get(id)).filter(Boolean);
}

function readIsbnLines(filePath) {
  return fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && l.toUpperCase() !== "ISBN" && /^[0-9Xx-]+$/.test(l));
}

function isRecordError(obj) {
  if (!obj) return true;
  return Boolean(
    obj.title === "Error" ||
      obj.price === "Error" ||
      obj.found_isbn === "Error" ||
      obj.error ||
      obj.status === "error" ||
      !obj.stock_status ||
      String(obj.stock_status || "").toLowerCase().includes("error"),
  );
}

function resolveBatchPaths({
  root = PROJECT_ROOT,
  platform = "amazon-india",
  date,
}) {
  const inputDir = path.join(root, "input-data", platform, "isbns", date);
  const outputDir = path.join(root, "output", platform, "isbns", date);
  const nestedOutputDir =
    platform === "amazon-isbn-enchanced"
      ? path.join(root, "output", platform, platform, "isbns", date)
      : null;

  return {
    inputDir,
    inputFile: path.join(inputDir, "input.txt"),
    inputChunksDir: path.join(inputDir, "chunks"),
    outputDir,
    outputChunksDir: path.join(outputDir, "chunks"),
    outputFile: path.join(outputDir, "input.json"),
    nestedOutputDir,
    nestedOutputChunksDir: nestedOutputDir
      ? path.join(nestedOutputDir, "chunks")
      : null,
    nestedOutputFile: nestedOutputDir
      ? path.join(nestedOutputDir, "input.json")
      : null,
  };
}

module.exports = {
  PROJECT_ROOT,
  parseCliArgs,
  parseServerIds,
  parseVpsInfo,
  loadVpsServers,
  readIsbnLines,
  isRecordError,
  resolveBatchPaths,
};
