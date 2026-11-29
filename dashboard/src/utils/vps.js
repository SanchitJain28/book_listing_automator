export function formatGib(bytes) {
  return bytes == null ? "—" : `${(bytes / 1024 ** 3).toFixed(1)} GiB`;
}

export function formatMib(bytes) {
  return bytes == null
    ? "—"
    : `${(bytes / 1024 ** 2).toLocaleString(undefined, { maximumFractionDigits: 1 })} MiB`;
}

export function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
}

export function formatUptime(sec) {
  if (!sec && sec !== 0) return "—";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatCount(value) {
  return Number(value || 0).toLocaleString();
}

export function formatTimestamp(date, fallback = "No output yet") {
  return date ? new Date(date).toLocaleString() : fallback;
}

export function parseCommaTags(input) {
  return String(input || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function mapConnectionToChipState(connectionState) {
  if (connectionState === "Connected") return "Running";
  if (/failed|rejected/i.test(connectionState || "")) return "Blocked";
  return "Queued";
}

export function computeFleetStats(servers = []) {
  const onlineServers = servers.filter((s) => s.status === "online");
  let cpuSum = 0;
  let cpuCount = 0;
  let memUsed = 0;
  let memTotal = 0;
  let tmuxCount = 0;

  for (const s of onlineServers) {
    if (s.telemetry?.cpu?.percent != null) {
      cpuSum += s.telemetry.cpu.percent;
      cpuCount += 1;
    }
    if (s.telemetry?.memory) {
      memUsed += s.telemetry.memory.usedBytes || 0;
      memTotal += s.telemetry.memory.totalBytes || 0;
    }
    tmuxCount += s.telemetry?.tmuxSessions?.length || 0;
  }

  return {
    online: onlineServers.length,
    total: servers.length,
    avgCpu: cpuCount ? `${(cpuSum / cpuCount).toFixed(1)}%` : "—",
    ramUsed: memTotal ? `${formatGib(memUsed)} / ${formatGib(memTotal)}` : "—",
    tmuxCount,
  };
}

export function filterFleetServers(
  servers = [],
  { query = "", statusFilter = "all" } = {},
) {
  const q = query.trim().toLowerCase();
  return servers.filter((s) => {
    if (statusFilter !== "all" && s.status !== statusFilter) return false;
    if (!q) return true;
    const hay =
      `${s.id} ${s.name} ${s.ip} ${s.hostname} ${(s.tags || []).join(" ")} ${s.gitCommit}`.toLowerCase();
    return hay.includes(q);
  });
}

export function filterLogLines(lines = [], { level = "all", search = "" } = {}) {
  const q = search.trim().toLowerCase();
  return lines.filter((l) => {
    if (level !== "all" && l.level !== level) return false;
    if (q && !l.text.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function filterLegacyLogEntries(
  entries = [],
  { level = "all", attempt = "all", search = "" } = {},
) {
  const q = search.toLowerCase();
  return entries.filter(
    (r) =>
      (level === "all" || r.level === level) &&
      (attempt === "all" || r.attempt_id === attempt) &&
      `${r.message || r.text || ""} ${r.isbn || ""}`.toLowerCase().includes(q),
  );
}

export function extractLogAttempts(entries = []) {
  return [...new Set(entries.map((r) => r.attempt_id).filter(Boolean))];
}

export function computeBatchTotals(scrapers = []) {
  return scrapers.reduce(
    (sum, row) => ({
      processed: sum.processed + row.processed,
      total: sum.total + row.total,
      matched: sum.matched + row.counts.matched,
      blocked: sum.blocked + row.counts.blocked,
      errors: sum.errors + row.counts.errors,
    }),
    { processed: 0, total: 0, matched: 0, blocked: 0, errors: 0 },
  );
}

export function resolveRemoteDestPath(destPath, fileName) {
  const base = String(destPath || "").trim().replace(/^\/+/, "");
  return !base || base.endsWith("/") ? `${base}${fileName}` : base;
}

export function downloadBlobFile(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadTextFile(text, fileName) {
  downloadBlobFile(new Blob([text], { type: "text/plain;charset=utf-8" }), fileName);
}
