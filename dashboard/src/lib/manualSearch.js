import { parseOutput } from "./output.js";

export function extractDomain(urlStr) {
  if (!urlStr || typeof urlStr !== "string") return "";
  try {
    return new URL(urlStr).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function normalizeManualSearchRecords(rawRecords) {
  const list = Array.isArray(rawRecords) ? rawRecords : [];
  const domainCounts = new Map();
  const vpsTagSet = new Set();
  let totalLinks = 0;
  let withLinks = 0;
  let noLinks = 0;
  let errorCount = 0;

  const entries = list.map((raw, index) => {
    const isbn = String(raw?.searched_isbn || raw?.isbn || "").trim();
    const googleUrl =
      raw?.google_url ||
      (isbn
        ? `https://www.google.com/search?q=${encodeURIComponent(isbn)}&hl=en&gl=in`
        : null);
    const error = raw?.error ? String(raw.error) : null;
    const scrapedAt = raw?.scraped_at || raw?.scrapedAt || null;
    const vpsTag = raw?.vps_tag ? String(raw.vps_tag).trim() : null;
    if (vpsTag) vpsTagSet.add(vpsTag);

    const titleByUrl = new Map();
    const rankByUrl = new Map();
    const organicList = Array.isArray(raw?.organic_links)
      ? raw.organic_links
      : [];
    for (const item of organicList) {
      if (item && typeof item === "object" && item.url) {
        if (!titleByUrl.has(item.url) && item.title) {
          titleByUrl.set(item.url, String(item.title).trim());
        }
        if (!rankByUrl.has(item.url) && Number.isFinite(item.rank)) {
          rankByUrl.set(item.url, item.rank);
        }
      }
    }

    const rawLinks = Array.isArray(raw?.links)
      ? raw.links
      : Array.isArray(raw?.links_found)
        ? raw.links_found
        : organicList.map((item) => item?.url).filter(Boolean);

    const rawBlockedLinks = Array.isArray(raw?.blocked_links)
      ? raw.blocked_links
      : [];

    const seen = new Set();
    const links = [];
    let fallbackOrder = 0;

    for (const entry of rawLinks) {
      const url =
        typeof entry === "string"
          ? entry.trim()
          : String(entry?.url || "").trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      fallbackOrder++;
      const domain = extractDomain(url);
      const title =
        (typeof entry === "object" && entry?.title
          ? String(entry.title).trim()
          : null) ||
        titleByUrl.get(url) ||
        null;
      const explicitRank =
        typeof entry === "object" && Number.isFinite(entry?.rank)
          ? entry.rank
          : rankByUrl.get(url);
      if (domain) {
        domainCounts.set(domain, (domainCounts.get(domain) || 0) + 1);
      }
      links.push({
        rank: explicitRank ?? 10000 + fallbackOrder,
        url,
        domain,
        title,
        isOrganic: titleByUrl.has(url),
        fromBlockedList: false,
      });
    }

    for (const entry of rawBlockedLinks) {
      const url =
        typeof entry === "string"
          ? entry.trim()
          : String(entry?.url || "").trim();
      const domain =
        (typeof entry === "object" && entry?.domain
          ? String(entry.domain)
              .trim()
              .toLowerCase()
              .replace(/^www\./, "")
          : "") || extractDomain(url);
      const effectiveUrl = url || (domain ? `https://${domain}` : "");
      if (!effectiveUrl || seen.has(effectiveUrl)) continue;
      seen.add(effectiveUrl);
      fallbackOrder++;
      const title =
        (typeof entry === "object" && entry?.title
          ? String(entry.title).trim()
          : null) ||
        (typeof entry === "object" && entry?.cite
          ? String(entry.cite).trim()
          : null) ||
        null;
      const explicitRank =
        typeof entry === "object" && Number.isFinite(entry?.rank)
          ? entry.rank
          : null;
      if (domain) {
        domainCounts.set(domain, (domainCounts.get(domain) || 0) + 1);
      }
      links.push({
        rank: explicitRank ?? 10000 + fallbackOrder,
        url: effectiveUrl,
        domain,
        title,
        isOrganic: explicitRank !== null,
        fromBlockedList: true,
      });
    }

    links.sort((a, b) => a.rank - b.rank);
    links.forEach((l, idx) => {
      l.rank = idx + 1;
    });

    const status = error
      ? "Error"
      : links.length > 0
        ? "With links"
        : "No links";
    totalLinks += links.length;
    if (error) errorCount++;
    else if (links.length > 0) withLinks++;
    else noLinks++;

    return {
      id: `ms-${index}-${isbn || "row"}`,
      index: index + 1,
      isbn,
      googleUrl,
      links,
      linkCount: links.length,
      status,
      error,
      scrapedAt,
      vpsTag,
      raw,
    };
  });

  const domains = [...domainCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([domain, count]) => ({ domain, count }));

  return {
    entries,
    domains,
    vpsTags: [...vpsTagSet],
    summary: {
      totalIsbns: entries.length,
      withLinks,
      noLinks,
      errorCount,
      totalLinks,
      avgLinks: entries.length
        ? Number((totalLinks / entries.length).toFixed(1))
        : 0,
      hitRate: entries.length
        ? Math.round((withLinks / entries.length) * 100)
        : 0,
    },
  };
}

export function parseManualSearchContent(text) {
  const records = parseOutput(text);
  return normalizeManualSearchRecords(records);
}

function escapeCsvCell(value) {
  const str = value == null ? "" : String(value);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function buildManualSearchCsv(entries) {
  const headers = [
    "Row",
    "ISBN",
    "Status",
    "Rank",
    "Domain",
    "Title",
    "URL",
    "Google_URL",
    "Error",
    "Scraped_At",
  ];
  const lines = [headers.join(",")];
  for (const entry of entries) {
    if (!entry.links.length) {
      lines.push(
        [
          entry.index,
          entry.isbn,
          entry.status,
          "",
          "",
          "",
          "",
          entry.googleUrl || "",
          entry.error || "",
          entry.scrapedAt || "",
        ]
          .map(escapeCsvCell)
          .join(","),
      );
      continue;
    }
    for (const link of entry.links) {
      lines.push(
        [
          entry.index,
          entry.isbn,
          entry.status,
          link.rank,
          link.domain,
          link.title || "",
          link.url,
          entry.googleUrl || "",
          entry.error || "",
          entry.scrapedAt || "",
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  }
  return lines.join("\n") + "\n";
}
