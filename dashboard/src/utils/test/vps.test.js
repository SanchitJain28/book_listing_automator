import test from "node:test";
import assert from "node:assert/strict";
import {
  computeBatchTotals,
  computeFleetStats,
  extractLogAttempts,
  filterFleetServers,
  filterLegacyLogEntries,
  filterLogLines,
  formatBytes,
  formatCount,
  formatGib,
  formatUptime,
  mapConnectionToChipState,
  parseCommaTags,
  resolveRemoteDestPath,
} from "../vps.js";

test("formatGib, formatBytes, formatUptime, and formatCount format telemetry values", () => {
  assert.equal(formatGib(null), "—");
  assert.equal(formatGib(2 * 1024 ** 3), "2.0 GiB");
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2.0 KB");
  assert.equal(formatBytes(2 * 1024 ** 2), "2.00 MB");
  assert.equal(formatUptime(null), "—");
  assert.equal(formatUptime(90060), "1d 1h");
  assert.equal(formatUptime(3660), "1h 1m");
  assert.equal(formatUptime(120), "2m");
  assert.equal(formatCount(12345), "12,345");
});

test("parseCommaTags and mapConnectionToChipState normalize inputs", () => {
  assert.deepEqual(parseCommaTags(" scrapers, , google-links "), [
    "scrapers",
    "google-links",
  ]);
  assert.equal(mapConnectionToChipState("Connected"), "Running");
  assert.equal(mapConnectionToChipState("Auth rejected"), "Blocked");
  assert.equal(mapConnectionToChipState("SSH failed"), "Blocked");
  assert.equal(mapConnectionToChipState("Connecting"), "Queued");
});

test("computeFleetStats aggregates online servers telemetry", () => {
  const stats = computeFleetStats([
    {
      id: "vps-1",
      status: "online",
      telemetry: {
        cpu: { percent: 40 },
        memory: { usedBytes: 2 * 1024 ** 3, totalBytes: 8 * 1024 ** 3 },
        tmuxSessions: [{ name: "s1" }, { name: "s2" }],
      },
    },
    {
      id: "vps-2",
      status: "online",
      telemetry: {
        cpu: { percent: 20 },
        memory: { usedBytes: 4 * 1024 ** 3, totalBytes: 8 * 1024 ** 3 },
        tmuxSessions: [{ name: "s3" }],
      },
    },
    {
      id: "vps-3",
      status: "offline",
      telemetry: { cpu: { percent: 99 } },
    },
  ]);

  assert.deepEqual(stats, {
    online: 2,
    total: 3,
    avgCpu: "30.0%",
    ramUsed: "6.0 GiB / 16.0 GiB",
    tmuxCount: 3,
  });
});

test("filterFleetServers filters by status and search query", () => {
  const servers = [
    { id: "vps-1", name: "Scraper A", status: "online", ip: "10.0.0.1", tags: ["amazon"] },
    { id: "vps-2", name: "Scraper B", status: "offline", ip: "10.0.0.2", tags: ["google"] },
  ];
  assert.equal(filterFleetServers(servers, { statusFilter: "online" }).length, 1);
  assert.equal(filterFleetServers(servers, { query: "google" }).length, 1);
  assert.equal(
    filterFleetServers(servers, { statusFilter: "online", query: "google" }).length,
    0,
  );
});

test("filterLogLines, filterLegacyLogEntries, and extractLogAttempts filter log streams", () => {
  const hubLines = [
    { level: "info", text: "Started scraper" },
    { level: "error", text: "HTTP 429 on 9780141036144" },
  ];
  assert.equal(filterLogLines(hubLines, { level: "error" }).length, 1);
  assert.equal(filterLogLines(hubLines, { search: "9780141036144" }).length, 1);

  const legacyEntries = [
    { level: "info", attempt_id: "a1", message: "ok", isbn: "111" },
    { level: "error", attempt_id: "a2", message: "blocked", isbn: "222" },
  ];
  assert.deepEqual(extractLogAttempts(legacyEntries), ["a1", "a2"]);
  assert.equal(
    filterLegacyLogEntries(legacyEntries, {
      level: "error",
      attempt: "a2",
      search: "222",
    }).length,
    1,
  );
});

test("computeBatchTotals and resolveRemoteDestPath compute expected outputs", () => {
  const totals = computeBatchTotals([
    { processed: 10, total: 100, counts: { matched: 5, blocked: 2, errors: 1 } },
    { processed: 20, total: 50, counts: { matched: 12, blocked: 0, errors: 3 } },
  ]);
  assert.deepEqual(totals, {
    processed: 30,
    total: 150,
    matched: 17,
    blocked: 2,
    errors: 4,
  });

  assert.equal(
    resolveRemoteDestPath("input-data/", "books.txt"),
    "input-data/books.txt",
  );
  assert.equal(
    resolveRemoteDestPath("/input-data/custom.txt", "books.txt"),
    "input-data/custom.txt",
  );
  assert.equal(resolveRemoteDestPath("", "books.txt"), "books.txt");
});
