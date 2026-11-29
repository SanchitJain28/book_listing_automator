const test = require("node:test");
const assert = require("node:assert/strict");
const {
  computeExponentialBackoffMs,
  pickBatchSize,
  createInitialState,
  selectNextWorker,
  recordWorkerOutcome,
  extractOrchestratorExitCode,
  classifyWorkerExit,
  parseWorkerSpec,
  formatDuration,
} = require("../utils/googleLinksOrchestratorCore");

const HOUR = 60 * 60 * 1000;

test("computeExponentialBackoffMs doubles from 1h -> 2h -> 4h -> 8h and caps at 24h", () => {
  assert.equal(computeExponentialBackoffMs(1), 1 * HOUR);
  assert.equal(computeExponentialBackoffMs(2), 2 * HOUR);
  assert.equal(computeExponentialBackoffMs(3), 4 * HOUR);
  assert.equal(computeExponentialBackoffMs(4), 8 * HOUR);
  assert.equal(computeExponentialBackoffMs(5), 16 * HOUR);
  assert.equal(computeExponentialBackoffMs(6), 24 * HOUR);
  assert.equal(computeExponentialBackoffMs(10), 24 * HOUR);
});

test("pickBatchSize stays within 30-35 and clamps to remaining ISBNs", () => {
  assert.equal(pickBatchSize(1000, { random: () => 0 }), 30);
  assert.equal(pickBatchSize(1000, { random: () => 0.999 }), 35);
  assert.equal(pickBatchSize(12, { random: () => 0.5 }), 12);
  assert.equal(pickBatchSize(0), 0);
});

test("round-robin rotates Local -> VPS-6 -> VPS-24 -> Local and handles 1h -> 2h exponential backoff on blocks", () => {
  const workers = ["local", "vps-6", "vps-24"].map((s) => parseWorkerSpec(s));
  let now = 1_700_000_000_000;
  let state = createInitialState({
    inputFile: "input.txt",
    outputFile: "output/google-links/orchestrated-input.json",
    totalItems: 1000,
    startIndex: 0,
    workers,
    now,
  });

  // Turn 1: Local runs 32 ISBNs cleanly
  let pick = selectNextWorker(state, now);
  assert.equal(pick.workerId, "local");
  state = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "ok",
    completedCount: 32,
    now,
  }).state;
  assert.equal(state.cursor, 32);

  // Turn 2: VPS-6 runs 34 ISBNs cleanly
  pick = selectNextWorker(state, now);
  assert.equal(pick.workerId, "vps-6");
  state = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "ok",
    completedCount: 34,
    now,
  }).state;
  assert.equal(state.cursor, 66);

  // Turn 3: VPS-24 hits 403 after completing 12 of 33 ISBNs -> 1h backoff
  pick = selectNextWorker(state, now);
  assert.equal(pick.workerId, "vps-24");
  const firstBlock = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "blocked",
    completedCount: 12,
    errorMessage: "Google HTTP 403 Forbidden",
    now,
  });
  state = firstBlock.state;
  assert.equal(state.cursor, 78); // 66 + 12 (no lost or duplicate ISBNs!)
  assert.equal(firstBlock.backoffMs, 1 * HOUR);
  assert.equal(state.workers["vps-24"].consecutiveBlocks, 1);
  assert.equal(state.workers["vps-24"].cooldownUntil, now + 1 * HOUR);

  // Turn 4: Local runs cleanly -> Turn 5: VPS-6 hits 403 -> 1h backoff
  pick = selectNextWorker(state, now);
  assert.equal(pick.workerId, "local");
  state = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "ok",
    completedCount: 30,
    now,
  }).state;

  pick = selectNextWorker(state, now);
  assert.equal(pick.workerId, "vps-6");
  state = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "blocked",
    completedCount: 5,
    now: now + 5_000,
  }).state;
  assert.equal(state.workers["vps-6"].cooldownUntil, now + 5_000 + 1 * HOUR);

  // Turn 6: VPS-24 is still cooling down, so Local is picked automatically!
  pick = selectNextWorker(state, now + 10_000);
  assert.equal(pick.workerId, "local");

  // Local also gets blocked -> now ALL 3 workers are in cooldown
  state = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "blocked",
    completedCount: 0,
    now: now + 10_000,
  }).state;

  const waiting = selectNextWorker(state, now + 20_000);
  assert.equal(waiting.workerId, null);
  assert.equal(waiting.earliestWorkerId, "vps-24");
  assert.equal(waiting.waitMs, 1 * HOUR - 20_000);

  // Advance 1 hour -> VPS-24 unlocks first, runs, and gets blocked AGAIN -> 2h backoff!
  now += 1 * HOUR;
  pick = selectNextWorker(state, now);
  assert.equal(pick.workerId, "vps-24");
  const secondBlock = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "blocked",
    completedCount: 0,
    now,
  });
  state = secondBlock.state;
  assert.equal(secondBlock.backoffMs, 2 * HOUR);
  assert.equal(state.workers["vps-24"].consecutiveBlocks, 2);

  // Advance 5s -> VPS-6 unlocks and succeeds cleanly -> its consecutiveBlocks resets to 0
  now += 5_000;
  pick = selectNextWorker(state, now);
  assert.equal(pick.workerId, "vps-6");
  state = recordWorkerOutcome(state, pick.workerId, pick.workerIdx, {
    outcome: "ok",
    completedCount: 31,
    now,
  }).state;
  assert.equal(state.workers["vps-6"].consecutiveBlocks, 0);
  assert.equal(state.workers["vps-6"].cooldownUntil, null);
});

test("classifyWorkerExit, extractOrchestratorExitCode, and formatDuration handle xvfb-run quirks and blocks", () => {
  // AlmaLinux xvfb-run returns exit 1 on line 186 kill bug even when node exited 0
  assert.equal(
    extractOrchestratorExitCode(
      "🎉 Completed\n__ORCH_NODE_EXIT__:0\n/usr/bin/xvfb-run: line 186: kill: (123) - No such process\n__ORCH_EXIT_CODE__:1\n",
      1,
    ),
    0,
  );
  // Real Google block (exit 3) from node inside xvfb-run is preserved
  assert.equal(
    extractOrchestratorExitCode(
      "🛑 Stopping cleanly\n__ORCH_NODE_EXIT__:3\n__ORCH_EXIT_CODE__:3\n",
      1,
    ),
    3,
  );
  // Wrapper failure before node launched falls back to __ORCH_EXIT_CODE__
  assert.equal(extractOrchestratorExitCode("__ORCH_EXIT_CODE__:1\n", 0), 1);

  assert.equal(classifyWorkerExit({ exitCode: 3 }).outcome, "blocked");
  assert.equal(
    classifyWorkerExit({ exitCode: 1, stderr: "Google HTTP 403 Forbidden" }).outcome,
    "blocked",
  );
  assert.equal(classifyWorkerExit({ exitCode: 0 }).outcome, "ok");
  assert.equal(classifyWorkerExit({ exitCode: 1, stderr: "SSH timeout" }).outcome, "error");
  assert.equal(formatDuration(1 * HOUR), "1h");
  assert.equal(formatDuration(2 * HOUR + 15 * 60 * 1000), "2h 15m");
});
