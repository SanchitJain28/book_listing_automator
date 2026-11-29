import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExportFileName,
  buildTableColumns,
  computeBookStats,
  extractStores,
  filterScraperRows,
  filterTableRows,
  formatFileSizeKb,
  getColumnVisibilityModel,
} from "../explorerRecords.js";

test("extractStores returns sorted unique stores across books and offers", () => {
  const stores = extractStores({
    books: [{ store: "Waterstones" }, { store: "AbeBooks" }],
    offers: [{ store: "AbeBooks" }, { store: "Biblio" }],
  });
  assert.deepEqual(stores, ["AbeBooks", "Biblio", "Waterstones"]);
});

test("filterTableRows shapes raw rows and filters case-insensitively across values", () => {
  const records = [
    { isbn: "9780141036144", title: "1984", price: 12 },
    { isbn: "9780061120084", title: "To Kill a Mockingbird", price: 15 },
  ];

  const allRows = filterTableRows(records, "");
  assert.equal(allRows.length, 2);
  assert.equal(allRows[0].id, "table-0");
  assert.equal(allRows[0].table, true);
  assert.equal(allRows[0].title, "Row 1");

  const filtered = filterTableRows(records, "  mockingbird ");
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "table-1");
});

test("filterScraperRows filters by status, store, match, and text query", () => {
  const rows = [
    {
      title: "Dune",
      isbn: "9780441172719",
      foundIsbn: "9780441172719",
      author: "Frank Herbert",
      seller: "BookWorld",
      store: "AbeBooks",
      status: "In stock",
      match: "Matched",
    },
    {
      title: "Foundation",
      isbn: "9780553293357",
      foundIsbn: "",
      author: "Isaac Asimov",
      seller: "MegaBooks",
      store: "Biblio",
      status: "Out of stock",
      match: "Mismatch",
    },
  ];

  assert.equal(filterScraperRows(rows, { status: "In stock" }).length, 1);
  assert.equal(filterScraperRows(rows, { store: "Biblio" }).length, 1);
  assert.equal(filterScraperRows(rows, { match: "Matched" }).length, 1);
  assert.equal(filterScraperRows(rows, { query: "asimov" }).length, 1);
  assert.equal(
    filterScraperRows(rows, { status: "In stock", store: "Biblio" }).length,
    0,
  );
});

test("computeBookStats counts matched, errors/blocks, and match rate", () => {
  const stats = computeBookStats([
    { match: "Matched", status: "In stock" },
    { match: "Matched", status: "Blocked" },
    { match: "Mismatch", status: "Error" },
    { match: "Unverified", status: "Not found" },
  ]);
  assert.deepEqual(stats, { matched: 2, errors: 2, matchRate: 50 });
  assert.deepEqual(computeBookStats([]), {
    matched: 0,
    errors: 0,
    matchRate: 0,
  });
});

test("buildTableColumns builds columns from the first record keys", () => {
  const cols = buildTableColumns([{ isbn: "123", title: "Test" }]);
  assert.equal(cols.length, 2);
  assert.equal(cols[0].headerName, "isbn");
  assert.equal(cols[0].valueGetter(null, { raw: { isbn: "123" } }), "123");
  assert.equal(cols[1].valueGetter(null, { raw: {} }), "");
  assert.deepEqual(buildTableColumns([]), []);
});

test("getColumnVisibilityModel toggles books vs offers columns", () => {
  const books = getColumnVisibilityModel("books");
  const offers = getColumnVisibilityModel("offers");
  assert.equal(books.offerCount, true);
  assert.equal(books.seller, false);
  assert.equal(books.shipping, false);
  assert.equal(offers.offerCount, false);
  assert.equal(offers.seller, true);
  assert.equal(offers.shipping, true);
});

test("formatFileSizeKb and buildExportFileName format metadata cleanly", () => {
  assert.equal(formatFileSizeKb(null), "");
  assert.equal(formatFileSizeKb(1536), "1.5 KB");
  assert.equal(buildExportFileName("results.jsonl", "books"), "results-books");
  assert.equal(
    buildExportFileName("report.v1.csv", "offers"),
    "report.v1-offers",
  );
});
