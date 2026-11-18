const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  buildSearchUrl,
  parseGbp,
  extractSearch,
  scrapeAnyBook,
} = require("../scrapers/anybook/scraper");

const referenceHtml = fs.readFileSync(
  path.join(__dirname, "../references/anybook-reference.md"),
  "utf8",
);

test("extractSearch parses AnyBook accordion listing from reference HTML", () => {
  const isbn = "9780312234706";
  const url = buildSearchUrl(isbn);
  const data = extractSearch(referenceHtml, isbn, url);

  assert.equal(data.blocked, false);
  assert.equal(data.no_results, false);
  assert.equal(data.listings.length, 1);

  const item = data.listings[0];
  assert.equal(
    item.title,
    "Towards a European Nationality: Citizenship, Immigration and Nationality Law in the Eu",
  );
  assert.equal(item.author, "Hansen, R.");
  assert.equal(item.found_isbn, "9780312234706");
  assert.equal(item.isbn_matched, true);
  assert.equal(item.isbn_match, true);
  assert.equal(item.price, 2.94);
  assert.equal(item.buy_direct_price, 2.94);
  assert.equal(item.book_price, 3.27);
  assert.equal(item.mrp, 3.27);
  assert.equal(item.price_text, "£2.94");
  assert.equal(item.currency, "GBP");
  assert.equal(item.condition, "Good Condition");
  assert.equal(item.binding, "Hardback");
  assert.equal(item.publisher, "Palgrave Macmillan");
  assert.equal(item.publication_date, "2001");
  assert.equal(item.weight, "600g");
  assert.equal(item.category, "Legal");
  assert.equal(item.book_id, "5962186");
  assert.equal(item.in_stock, true);
  assert.equal(item.stock_status, "In Stock");
});

test("extractSearch detects ISBN-10 / ISBN-13 equivalence and mismatches", () => {
  // 0312234708 is the ISBN-10 equivalent of 9780312234706
  const equiv = extractSearch(referenceHtml, "0312234708");
  assert.equal(equiv.listings[0].isbn_matched, true);

  const mismatch = extractSearch(referenceHtml, "9780397473069");
  assert.equal(mismatch.listings[0].isbn_matched, false);
  assert.equal(mismatch.listings[0].found_isbn, "9780312234706");
});

test("extractSearch identifies No books found warning when no accordion items exist", () => {
  const emptyHtml =
    '<main><div class="alert alert-warning text-center mt-4">No books found. Try a different search.</div></main>';
  const res = extractSearch(emptyHtml, "9780397473069");
  assert.equal(res.no_results, true);
  assert.equal(res.listings.length, 0);
});

test("scrapeAnyBook navigates to direct search URL and extracts best listing", async () => {
  const visited = [];
  const page = {
    goto: async (url) => {
      visited.push(url);
      return { status: () => 200 };
    },
    waitForSelector: async () => {},
    content: async () => referenceHtml,
    url: () => visited[visited.length - 1],
  };

  const result = await scrapeAnyBook(page, { isbn: "9780312234706" });
  assert.equal(
    visited[0],
    "https://www.anybook.com/advancedsearch.php?search_mode=smart&isbn=9780312234706&date_listed=all&order_by=title_asc",
  );
  assert.equal(result.found, true);
  assert.equal(result.price, 2.94);
  assert.equal(result.price_text, "£2.94");
  assert.equal(result.found_isbn, "9780312234706");
  assert.equal(result.isbn_matched, true);
  assert.equal(result.isbn_match, true);
  assert.equal(result.parseGbp === undefined, true);
  assert.equal(parseGbp("Buy Direct: £2.94"), 2.94);
});
