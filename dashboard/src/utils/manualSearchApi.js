import { SCAN_DIRS } from "../constants/manualSearch";

export async function discoverOutputFiles(scanDirs = SCAN_DIRS) {
  const found = [];
  async function walk(dirPath, depth = 0) {
    if (depth > 3) return;
    try {
      const res = await fetch(
        `/api/project-files?path=${encodeURIComponent(dirPath)}`,
      );
      if (!res.ok) return;
      const data = await res.json();
      for (const item of data.items || []) {
        if (
          item.type === "file" &&
          /\.(?:json|jsonl|ndjson)$/i.test(item.name) &&
          !item.name.endsWith(".report.json") &&
          !item.name.endsWith(".state.json")
        ) {
          found.push(item);
        } else if (item.type === "folder" && depth < 3) {
          await walk(item.path, depth + 1);
        }
      }
    } catch {}
  }
  await Promise.all(scanDirs.map((dir) => walk(dir)));
  return found.sort(
    (a, b) => new Date(b.modifiedAt || 0) - new Date(a.modifiedAt || 0),
  );
}

export async function fetchProjectFile(filePath) {
  const res = await fetch(
    `/api/project-file?path=${encodeURIComponent(filePath)}`,
  );
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "Failed to load file");
  return result;
}

export async function fetchBlockedDomains() {
  const res = await fetch("/api/manual-search/blocked");
  if (!res.ok) return null;
  return res.json();
}

export async function mutateBlockedDomains(payload, fallbackError) {
  const res = await fetch("/api/manual-search/blocked", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || fallbackError);
  return data;
}

export async function fetchVpsServers() {
  const res = await fetch("/api/manual-search/vps/servers");
  if (!res.ok) return null;
  return res.json();
}

export async function syncVpsOutputRequest(serverId) {
  const res = await fetch("/api/manual-search/vps/sync-output", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ server: serverId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Failed to sync VPS ${serverId} output`);
  }
  return data;
}

export async function fetchVpsLogsRequest(serverId, lines = 300) {
  const res = await fetch(
    `/api/manual-search/vps/logs?server=${encodeURIComponent(serverId)}&lines=${lines}`,
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not load VPS logs");
  return data;
}

export function downloadCsvFile(csvContent, fileName) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
