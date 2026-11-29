import test from "node:test";
import assert from "node:assert/strict";
import {
  computeActiveDomains,
  computeManualSearchSummary,
  computeWebsiteFilterCounts,
  computeWorkerStats,
  createDomainBlockMatcher,
  extractVpsTagFromPath,
  filterManualSearchEntries,
  filterWebsitesList,
  processManualSearchEntries,
  resolveActiveVpsTag,
} from "../manualSearchRecords.js";

test("extractVpsTagFromPath and resolveActiveVpsTag extract VPS tags", () => {
  assert.equal(
    extractVpsTagFromPath("output/google-links/results-vps-6.jsonl"),
    "VPS-6",
  );
  assert.equal(extractVpsTagFromPath("output/google-links/local.jsonl"), null);
  assert.equal(
    resolveActiveVpsTag({
      fileMeta: { vpsTag: "VPS-9" },
      parsed: { vpsTags: ["VPS-1"] },
      selectedPath: "results-vps-2.jsonl",
    }),
    "VPS-9",
  );
  assert.equal(
    resolveActiveVpsTag({
      fileMeta: null,
      parsed: { vpsTags: ["VPS-1", "VPS-2"] },
      selectedPath: "",
    }),
    "VPS-1, VPS-2",
  );
});

test("createDomainBlockMatcher matches exact, parent, prefix, academic, and system domains", () => {
  const isBlocked = createDomainBlockMatcher(
    ["amazon.com", "books."],
    ["google.com"],
  );
  assert.equal(isBlocked("www.amazon.com"), true);
  assert.equal(isBlocked("smile.amazon.com"), true);
  assert.equal(isBlocked("books.example.org"), true);
  assert.equal(isBlocked("mit.edu"), true);
  assert.equal(isBlocked("library.gov.uk"), true);
  assert.equal(isBlocked("campusstore.shop.com"), true);
  assert.equal(isBlocked("shop.google.com"), true);
  assert.equal(isBlocked("waterstones.com"), false);
  assert.equal(isBlocked(""), false);
});

test("processManualSearchEntries decorates links, hides blocked when enabled, and reverses to LIFO", () => {
  const isBlocked = createDomainBlockMatcher(["amazon.com"], []);
  const entries = [
    {
      id: "1",
      index: 1,
      isbn: "111",
      vpsTag: "VPS-6",
      links: [
        { domain: "amazon.com", url: "https://amazon.com/1", title: "Amz" },
        { domain: "biblio.com", url: "https://biblio.com/1", title: "Bib" },
      ],
    },
    {
      id: "2",
      index: 2,
      isbn: "222",
      error: "CAPTCHA",
      links: [],
    },
  ];

  const shown = processManualSearchEntries(entries, isBlocked, false);
  assert.equal(shown[0].id, "2");
  assert.equal(shown[0].status, "Error");
  assert.equal(shown[1].status, "With links");
  assert.equal(shown[1].allowedCount, 1);
  assert.equal(shown[1].blockedCount, 1);
  assert.equal(shown[1].hiddenCount, 0);
  assert.equal(shown[1].links.length, 2);

  const hidden = processManualSearchEntries(entries, isBlocked, true);
  assert.equal(hidden[1].links.length, 1);
  assert.equal(hidden[1].hiddenCount, 1);
});

test("computeActiveDomains, computeManualSearchSummary, and computeWorkerStats aggregate correctly", () => {
  const isBlocked = createDomainBlockMatcher(["amazon.com"], []);
  const processed = processManualSearchEntries(
    [
      {
        id: "1",
        isbn: "111",
        vpsTag: "VPS-6",
        links: [
          { domain: "biblio.com", url: "https://biblio.com/a" },
          { domain: "amazon.com", url: "https://amazon.com/a" },
        ],
      },
      {
        id: "2",
        isbn: "222",
        vpsTag: "VPS-6",
        links: [{ domain: "biblio.com", url: "https://biblio.com/b" }],
      },
      {
        id: "3",
        isbn: "333",
        links: [],
      },
    ],
    isBlocked,
    false,
  );

  const domains = computeActiveDomains(processed, isBlocked);
  assert.deepEqual(domains, [
    { domain: "biblio.com", count: 2, isBlocked: false },
    { domain: "amazon.com", count: 1, isBlocked: true },
  ]);

  const summary = computeManualSearchSummary(processed);
  assert.deepEqual(summary, {
    totalIsbns: 3,
    withLinks: 2,
    noLinks: 1,
    errorCount: 0,
    totalLinks: 2,
    blockedLinks: 1,
    hiddenLinks: 0,
    avgLinks: 0.7,
    hitRate: 67,
  });

  const workers = computeWorkerStats(processed);
  assert.equal(workers[0].tag, "VPS-6");
  assert.equal(workers[0].total, 2);
  assert.equal(workers[1].tag, "LOCAL / Untagged");
  assert.equal(workers[1].total, 1);
});

test("filterManualSearchEntries filters by status, domain, and query", () => {
  const entries = [
    {
      isbn: "9780141036144",
      status: "With links",
      links: [
        {
          domain: "biblio.com",
          url: "https://biblio.com/1984",
          title: "Nineteen Eighty-Four",
        },
      ],
    },
    {
      isbn: "9780061120084",
      status: "Error",
      error: "Rate limited",
      links: [],
    },
  ];

  assert.equal(
    filterManualSearchEntries(entries, { statusFilter: "Error" }).length,
    1,
  );
  assert.equal(
    filterManualSearchEntries(entries, { domainFilter: "biblio.com" }).length,
    1,
  );
  assert.equal(
    filterManualSearchEntries(entries, { query: "eighty-four" }).length,
    1,
  );
  assert.equal(
    filterManualSearchEntries(entries, { query: "rate limited" }).length,
    1,
  );
});

test("computeWebsiteFilterCounts and filterWebsitesList handle unblocked, blocked, auto-blocked, and sorting", () => {
  const activeDomains = [
    { domain: "zbooks.com", count: 10, isBlocked: false },
    { domain: "amazon.com", count: 8, isBlocked: true },
    { domain: "mit.edu", count: 4, isBlocked: true },
  ];
  const blockedSet = new Set(["amazon.com"]);

  assert.deepEqual(computeWebsiteFilterCounts(activeDomains, blockedSet), {
    all: 3,
    unblocked: 1,
    blocked: 1,
    autoBlocked: 1,
  });

  assert.deepEqual(
    filterWebsitesList(activeDomains, blockedSet, {
      statusFilter: "auto_blocked",
    }).map((d) => d.domain),
    ["mit.edu"],
  );

  assert.deepEqual(
    filterWebsitesList(activeDomains, blockedSet, { sort: "alpha" }).map(
      (d) => d.domain,
    ),
    ["amazon.com", "mit.edu", "zbooks.com"],
  );
});
