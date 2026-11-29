import {
  ACADEMIC_KEYWORDS_RE,
  ACADEMIC_OR_GOV_RE,
  ACADEMIC_SUBDOMAIN_TOKEN_RE,
} from "../constants/manualSearch.js";

export function extractVpsTagFromPath(filePath) {
  if (!filePath || typeof filePath !== "string") return null;
  const match = filePath.match(/\b(VPS-\d+)\b/i);
  return match ? match[1].toUpperCase() : null;
}

export function resolveActiveVpsTag({ fileMeta, parsed, selectedPath }) {
  if (fileMeta?.vpsTag) return fileMeta.vpsTag;
  if (parsed?.vpsTags?.length) return parsed.vpsTags.join(", ");
  return extractVpsTagFromPath(fileMeta?.projectPath || selectedPath);
}

export function createDomainBlockMatcher(blockedDomains = [], systemDomains = []) {
  const exactSet = new Set();
  const prefixes = [];
  for (const d of blockedDomains) {
    if (!d) continue;
    const lower = d.toLowerCase();
    if (lower.endsWith(".")) prefixes.push(lower);
    else exactSet.add(lower);
  }
  for (const d of systemDomains) {
    if (!d) continue;
    const lower = d.toLowerCase();
    if (lower.endsWith(".")) prefixes.push(lower);
    else exactSet.add(lower);
  }

  return function isBlocked(domain) {
    if (!domain) return false;
    const host = domain.toLowerCase().replace(/^www\./, "");
    if (
      ACADEMIC_OR_GOV_RE.test(host) ||
      ACADEMIC_KEYWORDS_RE.test(host) ||
      ACADEMIC_SUBDOMAIN_TOKEN_RE.test(host)
    ) {
      return true;
    }
    if (exactSet.has(host)) return true;
    let dot = host.indexOf(".");
    while (dot !== -1) {
      const parent = host.slice(dot + 1);
      if (exactSet.has(parent)) return true;
      dot = host.indexOf(".", dot + 1);
    }
    for (let i = 0; i < prefixes.length; i++) {
      if (host.includes(prefixes[i])) return true;
    }
    return false;
  };
}

// LIFO / LIFS order: most recent (last-in) ISBN appears first at the top
export function processManualSearchEntries(
  entries,
  isDomainBlocked,
  hideBlocked = false,
) {
  if (!entries?.length) return [];
  const list = entries.map((entry) => {
    const decorated = entry.links.map((link) => ({
      ...link,
      isBlocked: isDomainBlocked(link.domain),
    }));
    const activeLinks = hideBlocked
      ? decorated.filter((l) => !l.isBlocked)
      : decorated;
    const hiddenCount = decorated.length - activeLinks.length;
    const blockedCount = decorated.filter((l) => l.isBlocked).length;
    const allowedCount = decorated.length - blockedCount;
    const effectiveStatus = entry.error
      ? "Error"
      : allowedCount > 0
        ? "With links"
        : "No links";
    return {
      ...entry,
      links: activeLinks,
      linkCount: activeLinks.length,
      allowedCount,
      blockedCount,
      hiddenCount,
      status: effectiveStatus,
    };
  });
  return list.reverse();
}

export function computeActiveDomains(processedEntries, isDomainBlocked) {
  const counts = new Map();
  const blockedFlags = new Map();
  for (const entry of processedEntries) {
    for (const link of entry.links) {
      if (link.domain) {
        counts.set(link.domain, (counts.get(link.domain) || 0) + 1);
        if (link.isBlocked) blockedFlags.set(link.domain, true);
      }
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([domain, count]) => ({
      domain,
      count,
      isBlocked: Boolean(blockedFlags.get(domain) || isDomainBlocked(domain)),
    }));
}

export function computeManualSearchSummary(processedEntries) {
  let withLinks = 0;
  let noLinks = 0;
  let errorCount = 0;
  let totalLinks = 0;
  let blockedLinks = 0;
  let hiddenLinks = 0;
  for (const entry of processedEntries) {
    totalLinks += entry.allowedCount;
    blockedLinks += entry.blockedCount;
    hiddenLinks += entry.hiddenCount;
    if (entry.status === "Error") errorCount++;
    else if (entry.allowedCount > 0) withLinks++;
    else noLinks++;
  }
  const totalIsbns = processedEntries.length;
  return {
    totalIsbns,
    withLinks,
    noLinks,
    errorCount,
    totalLinks,
    blockedLinks,
    hiddenLinks,
    avgLinks: totalIsbns ? Number((totalLinks / totalIsbns).toFixed(1)) : 0,
    hitRate: totalIsbns ? Math.round((withLinks / totalIsbns) * 100) : 0,
  };
}

export function filterManualSearchEntries(
  processedEntries,
  { query = "", statusFilter = "all", domainFilter = "all" } = {},
) {
  const needle = query.trim().toLowerCase();
  return processedEntries.filter((entry) => {
    if (statusFilter !== "all" && entry.status !== statusFilter) return false;
    if (
      domainFilter !== "all" &&
      !entry.links.some((l) => l.domain === domainFilter)
    ) {
      return false;
    }
    if (!needle) return true;
    if (entry.isbn.toLowerCase().includes(needle)) return true;
    if (entry.error?.toLowerCase().includes(needle)) return true;
    return entry.links.some(
      (l) =>
        l.url.toLowerCase().includes(needle) ||
        l.domain.toLowerCase().includes(needle) ||
        (l.title && l.title.toLowerCase().includes(needle)),
    );
  });
}

export function computeWorkerStats(processedEntries) {
  const map = new Map();
  for (const entry of processedEntries) {
    const tag = entry.vpsTag || "LOCAL / Untagged";
    const cur = map.get(tag) || {
      tag,
      total: 0,
      withLinks: 0,
      noLinks: 0,
      errors: 0,
      allowedLinks: 0,
    };
    cur.total++;
    cur.allowedLinks += entry.allowedCount;
    if (entry.status === "Error") cur.errors++;
    else if (entry.allowedCount > 0) cur.withLinks++;
    else cur.noLinks++;
    map.set(tag, cur);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export function computeWebsiteFilterCounts(activeDomains, blockedDomainSet) {
  let unblocked = 0;
  let blocked = 0;
  let autoBlocked = 0;
  for (const d of activeDomains) {
    if (!d.isBlocked) unblocked++;
    else if (blockedDomainSet.has(d.domain)) blocked++;
    else autoBlocked++;
  }
  return {
    all: activeDomains.length,
    unblocked,
    blocked,
    autoBlocked,
  };
}

export function filterWebsitesList(
  activeDomains,
  blockedDomainSet,
  { statusFilter = "all", search = "", sort = "count" } = {},
) {
  const needle = search.trim().toLowerCase();
  const list = activeDomains.filter((d) => {
    if (statusFilter === "unblocked" && d.isBlocked) return false;
    if (
      statusFilter === "blocked" &&
      (!d.isBlocked || !blockedDomainSet.has(d.domain))
    ) {
      return false;
    }
    if (
      statusFilter === "auto_blocked" &&
      (!d.isBlocked || blockedDomainSet.has(d.domain))
    ) {
      return false;
    }
    if (needle && !d.domain.toLowerCase().includes(needle)) return false;
    return true;
  });
  if (sort === "alpha") {
    return [...list].sort((a, b) => a.domain.localeCompare(b.domain));
  }
  return list;
}
