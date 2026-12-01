#!/usr/bin/env node
/**
 * Round-Robin Multi-Node Orchestrator for google-links-isbn.js
 *
 * Coordinates Local + VPS 6 + VPS 24 (or any configured worker list):
 *  - Runs 30-35 ISBNs on Local -> stops -> 30-35 on VPS-6 -> stops -> 30-35 on VPS-24 -> repeat
 *  - Merges every completed slice cleanly into ONE unified JSONL output file (with vps_tag per row)
 *  - On HTTP 403 / CAPTCHA / rate-limit (exit code 3), puts ONLY that worker into exponential backoff:
 *      1st block = 1h, 2nd = 2h, 3rd = 4h, 4th = 8h ... (capped at 24h)
 *    and immediately rotates to the next available worker with zero skipped or duplicate ISBNs.
 *  - Persists state after every slice so Ctrl+C / restart resumes cleanly.
 *
 * Usage:
 *   node scripts/google-links-orchestrator.js input-data/manual-search-queries/input-10.txt
 *   node scripts/google-links-orchestrator.js input-data/manual-search-queries/input-10.txt --start-line 125 --workers local,vps-6,vps-24
 */

const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const { pathToFileURL } = require("url");
const { readSearchTerms, readJsonLines } = require("../utils/file");
const { resolveMovedInputPath } = require("../utils/scraperInit");
const {
  DEFAULT_BATCH_MIN,
  DEFAULT_BATCH_MAX,
  DEFAULT_BACKOFF_BASE_MS,
  DEFAULT_BACKOFF_MAX_MS,
  DEFAULT_TRANSIENT_COOLDOWN_MS,
  pickBatchSize,
  createInitialState,
  reconcileStateWithWorkers,
  selectNextWorker,
  recordWorkerOutcome,
  formatDuration,
  extractOrchestratorExitCode,
  classifyWorkerExit,
  parseWorkerSpec,
} = require("../utils/googleLinksOrchestratorCore");

const ROOT = path.resolve(__dirname, "..");
const REMOTE_ROOT = "/root/book_listing_automator";
const SCRAPER_REL = "scrapers/google-links/google-links-isbn.js";

function parseArgs(argv) {
  const getFlagValue = (flag) => {
    const idx = argv.indexOf(flag);
    if (idx !== -1 && argv[idx + 1] && !argv[idx + 1].startsWith("--")) {
      return argv[idx + 1];
    }
    const prefix = `${flag}=`;
    const eq = argv.find((a) => a.startsWith(prefix));
    return eq ? eq.slice(prefix.length) : null;
  };

  const inputArg = argv.find((a) => !a.startsWith("-"));
  const workersStr = getFlagValue("--workers") || "local,vps-6,vps-24";
  const localProfile = getFlagValue("--local-profile") || "profiles/google-unused";
  const batchMin = parseInt(getFlagValue("--batch-min") || String(DEFAULT_BATCH_MIN), 10);
  const batchMax = parseInt(getFlagValue("--batch-max") || String(DEFAULT_BATCH_MAX), 10);
  const backoffBaseMin = parseFloat(getFlagValue("--backoff-base-min") || "60");
  const backoffMaxMin = parseFloat(getFlagValue("--backoff-max-min") || "1440");
  const delayMin = getFlagValue("--delay-min");
  const delayMax = getFlagValue("--delay-max");
  const startLineStr = getFlagValue("--start-line");
  const startLineRaw = parseInt(startLineStr, 10);
  const hasStartLine = startLineStr !== null && Number.isFinite(startLineRaw) && startLineRaw >= 1;
  const startLine = hasStartLine ? startLineRaw : 1;
  const outputOverride = getFlagValue("--output");
  const stateOverride = getFlagValue("--state");
  const headlessLocal = argv.includes("--headless-local");
  const noProfileLocal = argv.includes("--incognito-local");
  const noProfileVps = argv.includes("--incognito-vps");
  const skipSync = argv.includes("--skip-sync");
  const resetState = argv.includes("--reset");
  const help = argv.includes("--help") || argv.includes("-h");

  return {
    inputArg,
    workersStr,
    localProfile,
    batchMin: Number.isFinite(batchMin) && batchMin >= 1 ? batchMin : DEFAULT_BATCH_MIN,
    batchMax: Number.isFinite(batchMax) && batchMax >= 1 ? batchMax : DEFAULT_BATCH_MAX,
    backoffBaseMs:
      Number.isFinite(backoffBaseMin) && backoffBaseMin > 0
        ? Math.round(backoffBaseMin * 60 * 1000)
        : DEFAULT_BACKOFF_BASE_MS,
    backoffMaxMs:
      Number.isFinite(backoffMaxMin) && backoffMaxMin > 0
        ? Math.round(backoffMaxMin * 60 * 1000)
        : DEFAULT_BACKOFF_MAX_MS,
    delayMin,
    delayMax,
    startLine,
    hasStartLine,
    outputOverride: outputOverride ? path.resolve(outputOverride) : null,
    stateOverride: stateOverride ? path.resolve(stateOverride) : null,
    headlessLocal,
    noProfileLocal,
    noProfileVps,
    skipSync,
    resetState,
    help,
  };
}

function printHelp() {
  console.log(`
Google Links Multi-Node Orchestrator (Local + VPS-6 + VPS-24)

Usage:
  node scripts/google-links-orchestrator.js <input-file.txt> [options]

Options:
  --workers <list>         Comma-separated worker rotation (default: local,vps-6,vps-24)
  --batch-min <n>          Min ISBNs per worker turn (default: 30)
  --batch-max <n>          Max ISBNs per worker turn (default: 35)
  --backoff-base-min <m>   Initial cooldown on 403/CAPTCHA in minutes (default: 60 = 1h)
  --backoff-max-min <m>    Max exponential backoff cap in minutes (default: 1440 = 24h)
  --start-line <n>         1-based starting line in input file (overrides saved cursor)
  --output <path>          Unified output JSONL path (default: output/google-links/orchestrated-<name>.json)
  --state <path>           State checkpoint file path (default: <output>.state.json)
  --local-profile <dir>    Chrome profile for local worker (default: profiles/google-unused)
  --incognito-local        Run local worker in incognito (no --profile)
  --incognito-vps          Run VPS workers in incognito (no --profile)
  --headless-local         Run local Chrome headless
  --delay-min <ms>         Pass-through --delay-min to google-links-isbn.js
  --delay-max <ms>         Pass-through --delay-max to google-links-isbn.js
  --skip-sync              Skip syncing scraper + input file to VPS workers on startup
  --reset                  Ignore saved state file and start fresh
`);
}

function loadInputItems(inputFile) {
  if (inputFile.endsWith(".txt")) {
    return readSearchTerms(inputFile)
      .filter(
        (isbn) =>
          isbn.toLowerCase() !== "isbn" &&
          isbn.toLowerCase() !== "search_term",
      )
      .map((isbn) => ({ searched_isbn: isbn }));
  }
  return readJsonLines(inputFile);
}

function defaultUnifiedOutput(inputFile) {
  const base = path.basename(inputFile, path.extname(inputFile));
  return path.join(ROOT, "output", "google-links", `orchestrated-${base}.json`);
}

function saveStateAtomic(statePath, state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  const tmp = `${statePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + "\n", "utf8");
  fs.renameSync(tmp, statePath);
}

function appendJsonlRows(outputFile, rawContent) {
  if (!rawContent || !rawContent.trim()) return 0;
  const validLines = [];
  for (const line of rawContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      JSON.parse(trimmed);
      validLines.push(trimmed);
    } catch {
      // Ignore any trailing incomplete line
    }
  }
  if (!validLines.length) return 0;
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.appendFileSync(outputFile, validLines.join("\n") + "\n", "utf8");
  return validLines.length;
}

function sleepInterruptible(ms, shouldStop) {
  return new Promise((resolve) => {
    const end = Date.now() + ms;
    const tick = () => {
      if (shouldStop() || Date.now() >= end) return resolve();
      const remaining = end - Date.now();
      setTimeout(tick, Math.min(remaining, 1000));
    };
    tick();
  });
}

async function loadVpsHelpers() {
  const { serversFromInfo } = await import(
    pathToFileURL(path.join(ROOT, "dashboard/server/vpsManager.js")).href
  );
  const { getConnectionPool } = await import(
    pathToFileURL(path.join(ROOT, "dashboard/server/vpsConnectionPool.js")).href
  );
  const servers = serversFromInfo(
    await fsp.readFile(path.join(ROOT, "VPSInfo.md"), "utf8"),
  );
  return { servers, pool: getConnectionPool() };
}

async function syncFilesToVps(pool, server, inputFileAbs) {
  const relInput = path.relative(ROOT, inputFileAbs).replace(/\\/g, "/");
  if (relInput.startsWith("..") || path.isAbsolute(relInput)) {
    throw new Error(`Input file must reside inside ${ROOT} to sync to ${server.name}`);
  }

  const filesToSync = [
    "scrapers/google-links/google-links-isbn.js",
    "scrapers/google-links/urlFilter.js",
    "utils/googleBrowser.js",
    "utils/scraperInit.js",
    "utils/spinner.js",
    relInput,
  ];
  const payload = {};
  for (const rel of filesToSync) {
    payload[rel] = await fsp.readFile(path.join(ROOT, rel), "utf8");
  }

  const pyCmd = `python3 -c '
import json, sys
from pathlib import Path
ROOT = Path(${JSON.stringify(REMOTE_ROOT)})
data = json.loads(sys.stdin.read())
for rel, content in data.items():
    target = ROOT / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(target.suffix + ".tmp")
    tmp.write_text(content, encoding="utf-8")
    tmp.replace(target)
print("SYNC_OK")
'`;
  const res = await pool.exec(server, pyCmd, JSON.stringify(payload), {
    timeout: 60000,
  });
  if (res.code !== 0) {
    throw new Error(`Sync to ${server.name} failed: ${res.stderr || res.stdout}`);
  }
}

function runLocalSlice({
  inputFileAbs,
  startLine,
  limit,
  worker,
  opts,
  onChild,
}) {
  const slicePath = path.join(
    os.tmpdir(),
    `glinks-slice-local-${Date.now()}-${startLine}.json`,
  );
  const args = [
    path.join(ROOT, SCRAPER_REL),
    inputFileAbs,
    "--output",
    slicePath,
    "--start-line",
    String(startLine),
    "--limit",
    String(limit),
    "--vps-tag",
    worker.tag,
    "--non-interactive",
    "--no-cursor",
    "--break-every",
    "0",
  ];
  if (!opts.noProfileLocal && worker.profile) {
    args.push("--profile", path.resolve(ROOT, worker.profile));
  }
  if (opts.headlessLocal) args.push("--headless");
  if (opts.delayMin) args.push("--delay-min", String(opts.delayMin));
  if (opts.delayMax) args.push("--delay-max", String(opts.delayMax));

  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (onChild) onChild(child);

    let stdout = "";
    let stderr = "";
    let lineBuf = "";
    const emitLocalLine = (rawLine) => {
      const cleaned = rawLine
        .replace(/\x1b\[(?:0?1?G|2?K)/g, "\r")
        .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
        .replace(/[^\n]*\r/g, "")
        .trim();
      if (!cleaned) return;
      console.log(`  [${worker.tag}] ${cleaned}`);
    };
    child.stdout.on("data", (chunk) => {
      const s = chunk.toString();
      stdout += s;
      lineBuf += s;
      let nl;
      while ((nl = lineBuf.indexOf("\n")) !== -1) {
        emitLocalLine(lineBuf.slice(0, nl));
        lineBuf = lineBuf.slice(nl + 1);
      }
    });
    child.stderr.on("data", (chunk) => {
      const s = chunk.toString();
      stderr += s;
      process.stderr.write(s);
    });
    child.on("close", (code) => {
      if (lineBuf.trim()) emitLocalLine(lineBuf);
      if (onChild) onChild(null);
      let sliceContent = "";
      try {
        if (fs.existsSync(slicePath)) {
          sliceContent = fs.readFileSync(slicePath, "utf8");
          fs.rmSync(slicePath, { force: true });
        }
      } catch {}
      resolve({
        exitCode: code ?? 1,
        stdout,
        stderr,
        sliceContent,
      });
    });
  });
}

async function runVpsSlice({
  pool,
  server,
  inputFileAbs,
  startLine,
  limit,
  worker,
  opts,
}) {
  const relInput = path.relative(ROOT, inputFileAbs).replace(/\\/g, "/");
  const remoteSlice = `/tmp/glinks-slice-${worker.id}-${Date.now()}-${startLine}.json`;
  const remoteLog = `${REMOTE_ROOT}/logs/google-links-${worker.tag}.log`;
  const cliArgs = [
    SCRAPER_REL,
    relInput,
    "--output",
    remoteSlice,
    "--start-line",
    String(startLine),
    "--limit",
    String(limit),
    "--vps-tag",
    worker.tag,
    "--non-interactive",
    "--no-cursor",
    "--break-every",
    "0",
  ];
  if (!opts.noProfileVps && worker.profile) {
    cliArgs.push("--profile", worker.profile);
  }
  if (opts.delayMin) cliArgs.push("--delay-min", String(opts.delayMin));
  if (opts.delayMax) cliArgs.push("--delay-max", String(opts.delayMax));

  const shellQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
  const innerCmd = `node ${cliArgs.map(shellQuote).join(" ")}; rc=$?; echo "__ORCH_NODE_EXIT__:\${rc}"; exit \${rc}`;
  const xvfbCmd = `xvfb-run -a -s "-screen 0 1366x768x24" bash -c ${shellQuote(innerCmd)}`;
  const profileLockCleanup =
    !opts.noProfileVps && worker.profile
      ? `if ! pgrep -f "google-links-isbn.js" >/dev/null 2>&1; then rm -f ${shellQuote(`${REMOTE_ROOT}/${worker.profile}`)}/Singleton*; fi`
      : "";

  const remoteScript = `
cd ${shellQuote(REMOTE_ROOT)}
mkdir -p logs output/google-links
rm -f ${shellQuote(remoteSlice)}
${profileLockCleanup}
echo "=== [${worker.tag}] ORCHESTRATOR SLICE lines ${startLine}..${startLine + limit - 1} ($(date -u)) ===" >> ${shellQuote(remoteLog)}
set +e
${xvfbCmd} 2>&1 | tee -a ${shellQuote(remoteLog)}
EXIT_CODE=\${PIPESTATUS[0]}
echo "__ORCH_EXIT_CODE__:\${EXIT_CODE}"
`;

  // Generous timeout: ~75s/ISBN worst-case for a 35-ISBN slice (~43 min)
  const timeoutMs = Math.max(15 * 60 * 1000, limit * 75 * 1000);
  let lineBuffer = "";
  const emitLiveLine = (rawLine) => {
    const cleaned = rawLine
      .replace(/\x1b\[(?:0?1?G|2?K)/g, "\r")
      .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
      .replace(/[^\n]*\r/g, "")
      .replace(/(?:[✶✸✹✺✷]\s+Searching Google for ISBN:\s*[0-9Xx-]+\.\.\.)+/g, "")
      .trim();
    if (
      !cleaned ||
      cleaned.startsWith("__ORCH_EXIT_CODE__:") ||
      cleaned.startsWith("__ORCH_NODE_EXIT__:") ||
      /xvfb-run: line \d+: kill:.*No such process/.test(cleaned)
    ) {
      return;
    }
    console.log(`  [${worker.tag}] ${cleaned}`);
  };

  const runRes = await pool.exec(server, "bash -s", remoteScript, {
    timeout: timeoutMs,
    maxBytes: 10 * 1024 * 1024,
    onStdout: (chunk) => {
      lineBuffer += chunk;
      let nl;
      while ((nl = lineBuffer.indexOf("\n")) !== -1) {
        const line = lineBuffer.slice(0, nl);
        lineBuffer = lineBuffer.slice(nl + 1);
        emitLiveLine(line);
      }
    },
  });
  if (lineBuffer.trim()) emitLiveLine(lineBuffer);

  const exitCode = extractOrchestratorExitCode(runRes.stdout, runRes.code);

  // Pull slice output file back and delete temp slice on VPS
  let sliceContent = "";
  try {
    const readRes = await pool.exec(
      server,
      "bash -s",
      `if [ -f ${shellQuote(remoteSlice)} ]; then cat ${shellQuote(remoteSlice)}; rm -f ${shellQuote(remoteSlice)}; fi`,
      { timeout: 60000, maxBytes: 25 * 1024 * 1024 },
    );
    sliceContent = readRes.stdout || "";
  } catch (err) {
    console.error(`  ⚠️ [${worker.tag}] Failed reading remote slice output: ${err.message}`);
  }

  return {
    exitCode,
    stdout: runRes.stdout,
    stderr: runRes.stderr,
    sliceContent,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.inputArg) {
    printHelp();
    process.exit(opts.help ? 0 : 1);
  }

  const { absoluteInput: inputFileAbs } = resolveMovedInputPath(opts.inputArg, ROOT);
  if (!fs.existsSync(inputFileAbs)) {
    console.error(`❌ Input file not found: ${inputFileAbs}`);
    process.exit(1);
  }

  const workers = opts.workersStr
    .split(",")
    .map((s) => parseWorkerSpec(s, { localProfile: opts.localProfile }))
    .filter(Boolean);
  if (!workers.length) {
    console.error("❌ No valid workers configured.");
    process.exit(1);
  }

  const items = loadInputItems(inputFileAbs);
  if (!items.length) {
    console.error("❌ No ISBNs found in input file.");
    process.exit(1);
  }

  const outputFile = opts.outputOverride || defaultUnifiedOutput(inputFileAbs);
  const statePath = opts.stateOverride || `${outputFile}.state.json`;

  let state;
  if (!opts.resetState && fs.existsSync(statePath)) {
    const loaded = JSON.parse(fs.readFileSync(statePath, "utf8"));
    state = reconcileStateWithWorkers(loaded, workers, items.length);
    state.inputFile = path.relative(ROOT, inputFileAbs);
    if (opts.hasStartLine) {
      state.cursor = Math.min(Math.max(0, opts.startLine - 1), items.length);
    }
    saveStateAtomic(statePath, state);
    console.log(
      `♻️  Resuming orchestrator from line ${state.cursor + 1}/${items.length} (state: ${path.relative(ROOT, statePath)})`,
    );
  } else {
    state = createInitialState({
      inputFile: path.relative(ROOT, inputFileAbs),
      outputFile: path.relative(ROOT, outputFile),
      totalItems: items.length,
      startIndex: opts.startLine - 1,
      workers,
    });
    saveStateAtomic(statePath, state);
  }

  const hasVps = workers.some((w) => w.type === "vps");
  let pool = null;
  const serverById = new Map();

  if (hasVps) {
    const loaded = await loadVpsHelpers();
    pool = loaded.pool;
    for (const w of workers.filter((x) => x.type === "vps")) {
      const srv = loaded.servers.find((s) => s.id === w.serverId);
      if (!srv) {
        console.error(`❌ ${w.tag} is not configured in VPSInfo.md`);
        pool.close();
        process.exit(1);
      }
      serverById.set(w.serverId, srv);
    }

    if (!opts.skipSync) {
      console.log("🔄 Syncing latest scraper & input file to VPS workers...");
      for (const w of workers.filter((x) => x.type === "vps")) {
        const srv = serverById.get(w.serverId);
        await syncFilesToVps(pool, srv, inputFileAbs);
        console.log(`  ✅ Synced ${w.tag}`);
      }
    }
  }

  console.log("\n==============================================================");
  console.log("🚀 Google Links Multi-Node Orchestrator");
  console.log(`   Input:   ${path.relative(ROOT, inputFileAbs)} (${items.length} ISBNs)`);
  console.log(`   Output:  ${path.relative(ROOT, outputFile)}`);
  console.log(`   State:   ${path.relative(ROOT, statePath)}`);
  console.log(`   Workers: ${workers.map((w) => w.tag).join(" → ")} (round-robin)`);
  console.log(`   Batch:   ${opts.batchMin}-${opts.batchMax} ISBNs per turn`);
  console.log(
    `   Backoff: ${formatDuration(opts.backoffBaseMs)} initial (2x exponential, max ${formatDuration(opts.backoffMaxMs)})`,
  );
  console.log("==============================================================\n");

  let stopping = false;
  let activeChild = null;
  const onSignal = (sig) => {
    if (stopping) process.exit(130);
    stopping = true;
    console.log(`\n🛑 Received ${sig} — saving state and stopping gracefully...`);
    if (activeChild) {
      try {
        activeChild.kill("SIGTERM");
      } catch {}
    }
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  try {
    while (!stopping && state.cursor < items.length) {
      const now = Date.now();
      const pick = selectNextWorker(state, now);

      if (!pick.workerId) {
        const unlockAt = new Date(pick.earliestUntil).toLocaleTimeString();
        console.log(
          `\n⏳ All workers are in cooldown. Next available: ${state.workers[pick.earliestWorkerId].tag} in ${formatDuration(pick.waitMs)} (at ${unlockAt}). Sleeping...`,
        );
        const sleepChunk = Math.min(pick.waitMs, 60000);
        await sleepInterruptible(sleepChunk, () => stopping);
        continue;
      }

      const worker = workers.find((w) => w.id === pick.workerId);
      const remaining = items.length - state.cursor;
      const batchSize = pickBatchSize(remaining, {
        batchMin: opts.batchMin,
        batchMax: opts.batchMax,
      });
      const startLine = state.cursor + 1;
      const endLine = state.cursor + batchSize;

      console.log(
        `\n▶ [${worker.tag}] Turn: lines ${startLine}–${endLine} (${batchSize} ISBNs, ${remaining} remaining)`,
      );

      let runResult;
      try {
        if (worker.type === "local") {
          runResult = await runLocalSlice({
            inputFileAbs,
            startLine,
            limit: batchSize,
            worker,
            opts,
            onChild: (c) => {
              activeChild = c;
            },
          });
        } else {
          const srv = serverById.get(worker.serverId);
          runResult = await runVpsSlice({
            pool,
            server: srv,
            inputFileAbs,
            startLine,
            limit: batchSize,
            worker,
            opts,
          });
        }
      } catch (err) {
        runResult = {
          exitCode: 1,
          stdout: "",
          stderr: err.message,
          sliceContent: "",
        };
      }

      const completedCount = appendJsonlRows(outputFile, runResult.sliceContent);
      const classified = classifyWorkerExit(runResult);

      // If user hit Ctrl+C during a slice, still save any completed rows without penalizing the worker
      if (stopping && classified.outcome !== "blocked") {
        state = {
          ...state,
          cursor: Math.min(state.totalItems, state.cursor + completedCount),
          updatedAt: new Date().toISOString(),
        };
        saveStateAtomic(statePath, state);
        console.log(
          `💾 Saved ${completedCount} completed row(s). Resume cursor: line ${state.cursor + 1}.`,
        );
        break;
      }

      const updated = recordWorkerOutcome(state, worker.id, pick.workerIdx, {
        outcome: classified.outcome,
        completedCount,
        errorMessage: classified.reason,
        now: Date.now(),
        backoffBaseMs: opts.backoffBaseMs,
        backoffMaxMs: opts.backoffMaxMs,
        transientCooldownMs: DEFAULT_TRANSIENT_COOLDOWN_MS,
      });
      state = updated.state;
      saveStateAtomic(statePath, state);

      const ws = state.workers[worker.id];
      if (classified.outcome === "ok") {
        console.log(
          `✅ [${worker.tag}] Completed ${completedCount}/${batchSize} ISBNs. Progress: ${state.cursor}/${state.totalItems}. Rotating to next worker.`,
        );
      } else if (classified.outcome === "blocked") {
        const untilStr = new Date(ws.cooldownUntil).toLocaleTimeString();
        console.log(
          `⏸️  [${worker.tag}] Blocked (${classified.reason}) after ${completedCount}/${batchSize} ISBNs. Exponential backoff #${ws.consecutiveBlocks}: sleeping ${formatDuration(updated.backoffMs)} (until ${untilStr}).`,
        );
      } else {
        const untilStr = new Date(ws.cooldownUntil).toLocaleTimeString();
        console.log(
          `⚠️  [${worker.tag}] Error (${classified.reason}) after ${completedCount}/${batchSize} ISBNs. Short cooldown ${formatDuration(updated.backoffMs)} (until ${untilStr}).`,
        );
      }
    }

    if (state.cursor >= items.length) {
      console.log(
        `\n🎉 Orchestrator finished all ${items.length} ISBNs! Unified output: ${outputFile}`,
      );
    }
  } finally {
    if (pool) pool.close();
  }
}

main().catch((err) => {
  console.error("❌ Orchestrator fatal error:", err.message);
  process.exit(1);
});
