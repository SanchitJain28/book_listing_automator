const DEFAULT_BATCH_MIN = 30;
const DEFAULT_BATCH_MAX = 35;
const DEFAULT_BACKOFF_BASE_MS = 60 * 60 * 1000; // 1 hour
const DEFAULT_BACKOFF_MAX_MS = 24 * 60 * 60 * 1000; // 24 hours cap
const DEFAULT_TRANSIENT_COOLDOWN_MS = 5 * 60 * 1000; // 5 min for SSH/network blips

const EXIT_CODE_GOOGLE_BLOCKED = 3;

function computeExponentialBackoffMs(
  consecutiveBlocks,
  {
    baseMs = DEFAULT_BACKOFF_BASE_MS,
    maxMs = DEFAULT_BACKOFF_MAX_MS,
  } = {},
) {
  const attempt = Math.max(1, Number(consecutiveBlocks) || 1);
  const raw = baseMs * Math.pow(2, attempt - 1);
  return Math.min(raw, maxMs);
}

function pickBatchSize(
  remaining,
  {
    batchMin = DEFAULT_BATCH_MIN,
    batchMax = DEFAULT_BATCH_MAX,
    random = Math.random,
  } = {},
) {
  if (remaining <= 0) return 0;
  const lo = Math.max(1, Math.min(batchMin, batchMax));
  const hi = Math.max(lo, batchMax);
  const chosen = lo + Math.floor(random() * (hi - lo + 1));
  return Math.min(remaining, chosen);
}

function createInitialState({
  inputFile,
  outputFile,
  totalItems,
  startIndex = 0,
  workers = [],
  now = Date.now(),
}) {
  const workerStates = {};
  for (const w of workers) {
    workerStates[w.id] = {
      id: w.id,
      tag: w.tag,
      type: w.type,
      consecutiveBlocks: 0,
      cooldownUntil: null,
      lastStatus: "idle",
      lastError: null,
      totalCompleted: 0,
      totalBlocks: 0,
      lastRunAt: null,
    };
  }
  return {
    version: 1,
    inputFile,
    outputFile,
    totalItems,
    cursor: Math.max(0, Math.min(startIndex, totalItems)),
    nextWorkerIdx: 0,
    workerOrder: workers.map((w) => w.id),
    workers: workerStates,
    startedAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
  };
}

function reconcileStateWithWorkers(state, workers, totalItems) {
  const next = {
    ...state,
    totalItems,
    workerOrder: workers.map((w) => w.id),
    workers: { ...(state.workers || {}) },
  };
  for (const w of workers) {
    if (!next.workers[w.id]) {
      next.workers[w.id] = {
        id: w.id,
        tag: w.tag,
        type: w.type,
        consecutiveBlocks: 0,
        cooldownUntil: null,
        lastStatus: "idle",
        lastError: null,
        totalCompleted: 0,
        totalBlocks: 0,
        lastRunAt: null,
      };
    } else {
      next.workers[w.id] = {
        ...next.workers[w.id],
        tag: w.tag,
        type: w.type,
      };
    }
  }
  if (!Number.isFinite(next.nextWorkerIdx) || next.nextWorkerIdx < 0) {
    next.nextWorkerIdx = 0;
  } else if (next.workerOrder.length > 0) {
    next.nextWorkerIdx = next.nextWorkerIdx % next.workerOrder.length;
  }
  return next;
}

/**
 * Selects the next available worker in strict round-robin order.
 * If all workers are currently cooling down, returns { workerId: null, waitMs, earliestWorkerId, earliestUntil }.
 */
function selectNextWorker(state, now = Date.now()) {
  const order = state.workerOrder || [];
  if (!order.length) {
    return { workerId: null, waitMs: 0, earliestWorkerId: null, earliestUntil: null };
  }

  const startIdx = ((state.nextWorkerIdx || 0) % order.length + order.length) % order.length;
  let earliestUntil = Infinity;
  let earliestWorkerId = null;

  for (let offset = 0; offset < order.length; offset++) {
    const idx = (startIdx + offset) % order.length;
    const id = order[idx];
    const ws = state.workers[id];
    const until = ws?.cooldownUntil ? Number(ws.cooldownUntil) : 0;

    if (!until || until <= now) {
      return {
        workerId: id,
        workerIdx: idx,
        waitMs: 0,
        earliestWorkerId: null,
        earliestUntil: null,
      };
    }
    if (until < earliestUntil) {
      earliestUntil = until;
      earliestWorkerId = id;
    }
  }

  return {
    workerId: null,
    workerIdx: -1,
    waitMs: Math.max(0, earliestUntil - now),
    earliestWorkerId,
    earliestUntil,
  };
}

/**
 * Updates orchestrator state after a worker finishes a slice.
 *
 * outcome:
 *   - "ok": slice finished cleanly -> resets consecutiveBlocks & cooldown
 *   - "blocked": worker hit 403 / CAPTCHA / /sorry/ (exit 3) -> exponential backoff (1h -> 2h -> 4h -> ...)
 *   - "error": transient SSH/runtime failure -> short cooldown so we rotate cleanly without stalling
 */
function recordWorkerOutcome(
  state,
  workerId,
  workerIdx,
  {
    outcome,
    completedCount = 0,
    errorMessage = null,
    now = Date.now(),
    backoffBaseMs = DEFAULT_BACKOFF_BASE_MS,
    backoffMaxMs = DEFAULT_BACKOFF_MAX_MS,
    transientCooldownMs = DEFAULT_TRANSIENT_COOLDOWN_MS,
  },
) {
  const order = state.workerOrder || [];
  const prevWorker = state.workers[workerId];
  const safeCompleted = Math.max(0, Number(completedCount) || 0);
  const nextCursor = Math.min(state.totalItems, state.cursor + safeCompleted);
  const nextWorkerIdx = order.length > 0 ? (workerIdx + 1) % order.length : 0;

  let nextWorkerState;
  let backoffMs = 0;

  if (outcome === "ok") {
    nextWorkerState = {
      ...prevWorker,
      consecutiveBlocks: 0,
      cooldownUntil: null,
      lastStatus: "ok",
      lastError: null,
      totalCompleted: (prevWorker.totalCompleted || 0) + safeCompleted,
      lastRunAt: new Date(now).toISOString(),
    };
  } else if (outcome === "blocked") {
    const nextBlocks = (prevWorker.consecutiveBlocks || 0) + 1;
    backoffMs = computeExponentialBackoffMs(nextBlocks, {
      baseMs: backoffBaseMs,
      maxMs: backoffMaxMs,
    });
    nextWorkerState = {
      ...prevWorker,
      consecutiveBlocks: nextBlocks,
      cooldownUntil: now + backoffMs,
      lastStatus: "blocked",
      lastError: errorMessage || "Google 403 / CAPTCHA / rate-limit detected",
      totalCompleted: (prevWorker.totalCompleted || 0) + safeCompleted,
      totalBlocks: (prevWorker.totalBlocks || 0) + 1,
      lastRunAt: new Date(now).toISOString(),
    };
  } else {
    backoffMs = transientCooldownMs;
    nextWorkerState = {
      ...prevWorker,
      cooldownUntil: now + backoffMs,
      lastStatus: "error",
      lastError: errorMessage || "Worker execution error",
      totalCompleted: (prevWorker.totalCompleted || 0) + safeCompleted,
      lastRunAt: new Date(now).toISOString(),
    };
  }

  return {
    state: {
      ...state,
      cursor: nextCursor,
      nextWorkerIdx,
      workers: {
        ...state.workers,
        [workerId]: nextWorkerState,
      },
      updatedAt: new Date(now).toISOString(),
    },
    backoffMs,
  };
}

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  if (m > 0 && s > 0) return `${m}m ${s}s`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

function extractOrchestratorExitCode(stdout = "", fallbackCode = 1) {
  // Prefer the exit code captured directly from `node` inside xvfb-run so
  // AlmaLinux's xvfb-run line-186 "kill: No such process" bug never causes a false exit 1.
  const nodeMatches = [...String(stdout || "").matchAll(/__ORCH_NODE_EXIT__:(\d+)/g)];
  if (nodeMatches.length > 0) {
    return parseInt(nodeMatches[nodeMatches.length - 1][1], 10);
  }
  const wrapperMatches = [...String(stdout || "").matchAll(/__ORCH_EXIT_CODE__:(\d+)/g)];
  if (wrapperMatches.length > 0) {
    return parseInt(wrapperMatches[wrapperMatches.length - 1][1], 10);
  }
  return Number.isFinite(fallbackCode) ? fallbackCode : 1;
}

function classifyWorkerExit({ exitCode, stdout = "", stderr = "" }) {
  if (exitCode === EXIT_CODE_GOOGLE_BLOCKED) {
    return { outcome: "blocked", reason: "Google HTTP 403 / CAPTCHA / rate-limit (exit 3)" };
  }
  const combined = `${stdout}\n${stderr}`;
  if (
    /Google HTTP 403 Forbidden|Google CAPTCHA \/ Rate-Limit|403\.\s*That['’]s an error|Your client does not have permission to get URL/i.test(
      combined,
    )
  ) {
    return { outcome: "blocked", reason: "Google 403 / CAPTCHA detected in output" };
  }
  if (exitCode === 0) {
    return { outcome: "ok", reason: null };
  }
  return {
    outcome: "error",
    reason: `Worker exited with code ${exitCode}`,
  };
}

function parseWorkerSpec(spec, { localProfile = "profiles/google-unused" } = {}) {
  const raw = String(spec || "").trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower === "local") {
    return {
      id: "local",
      type: "local",
      tag: "LOCAL",
      profile: localProfile,
    };
  }
  const m = lower.match(/^vps[-_ ]?(\d+)$/);
  if (m) {
    const num = m[1];
    return {
      id: `vps-${num}`,
      type: "vps",
      serverId: num,
      tag: `VPS-${num}`,
      profile: `profiles/google-vps-${num}`,
    };
  }
  throw new Error(
    `Invalid worker "${raw}". Use "local" or "vps-<number>" (e.g. local,vps-6,vps-24).`,
  );
}

module.exports = {
  DEFAULT_BATCH_MIN,
  DEFAULT_BATCH_MAX,
  DEFAULT_BACKOFF_BASE_MS,
  DEFAULT_BACKOFF_MAX_MS,
  DEFAULT_TRANSIENT_COOLDOWN_MS,
  EXIT_CODE_GOOGLE_BLOCKED,
  computeExponentialBackoffMs,
  pickBatchSize,
  createInitialState,
  reconcileStateWithWorkers,
  selectNextWorker,
  recordWorkerOutcome,
  formatDuration,
  extractOrchestratorExitCode,
  classifyWorkerExit,
  parseWorkerSpec,
};
