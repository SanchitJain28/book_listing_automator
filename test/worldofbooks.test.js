const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  buildSearchUrl,
  parseGbp,
  extractWorldOfBooks,
  scrapeWorldOfBooks,
} = require("../scrapers/worldofbooks/scraper");

const referenceDoc = fs.readFileSync(
  path.join(__dirname, "../references/worldofbooks-reference.md"),
  "utf8",
);

const [, searchSection, emptySection, productSection] = referenceDoc.split(
  /## (?:Search Results Page|Empty Search Results|Product Page) Reference[^\n]*\n/,
);

test("extractWorldOfBooks parses search results card (.card--standard) from live reference HTML", () => {
  const isbn = "9780141036144";
  const res = extractWorldOfBooks(
    searchSection,
    isbn,
    buildSearchUrl(isbn),
  );

  assert.equal(res.blocked, false);
  assert.equal(res.no_results, false);
  assert.equal(res.type, "Search Page");
  assert.equal(res.listings.length, 1);

  const item = res.listings[0];
  assert.equal(item.title, "1984");
  assert.equal(item.author, "George Orwell");
  assert.equal(item.price, 6.4);
  assert.equal(item.price_text, "£6.40");
  assert.equal(item.currency, "GBP");
  assert.equal(item.found_isbn, "9780141036144");
  assert.equal(item.isbn_matched, true);
  assert.equal(item.isbn_match, true);
  assert.equal(item.in_stock, true);
  assert.equal(item.stock_status, "In Stock");
  assert.equal(item.product_id, "9787089846545");
  assert.equal(item.promo, "Buy 2, Get 25% off Another");
  assert.equal(
    item.url,
    "https://www.worldofbooks.com/en-gb/products/1984-book-george-orwell-9780141036144#9787089846545",
  );
});

test("extractWorldOfBooks detects empty search results (.ais-InfiniteHits--empty / 0 products)", () => {
  const res = extractWorldOfBooks(emptySection, "9789999999999");
  assert.equal(res.blocked, false);
  assert.equal(res.no_results, true);
  assert.equal(res.listings.length, 0);
});

test("extractWorldOfBooks parses product page (product-info, condition variants, additional-info-table)", () => {
  const isbn = "9780141036144";
  const res = extractWorldOfBooks(
    productSection,
    isbn,
    "https://www.worldofbooks.com/en-gb/products/1984-book-george-orwell-9780141036144",
  );

  assert.equal(res.blocked, false);
  assert.equal(res.no_results, false);
  assert.equal(res.type, "Product Page");
  assert.equal(res.listings.length, 1);

  const item = res.listings[0];
  assert.equal(item.title, "1984");
  assert.equal(item.author, "George Orwell");
  assert.equal(item.price, 6.4);
  assert.equal(item.lowest_price, 5.7);
  assert.equal(item.price_text, "£6.40");
  assert.equal(item.condition, "Very Good");
  assert.equal(item.conditions.length, 3);
  assert.deepEqual(
    item.conditions.map((c) => ({ condition: c.condition, price: c.price })),
    [
      { condition: "New", price: 8.99 },
      { condition: "Very Good", price: 6.4 },
      { condition: "Well Read", price: 5.7 },
    ],
  );
  assert.equal(item.binding, "Paperback");
  assert.equal(item.publisher, "Penguin Books Ltd");
  assert.equal(item.publication_date, "2008-07-03");
  assert.equal(item.pages, "336");
  assert.equal(item.isbn13, "9780141036144");
  assert.equal(item.isbn10, "0141036141");
  assert.equal(item.found_isbn, "9780141036144");
  assert.equal(item.isbn_matched, true);
  assert.equal(item.in_stock, true);
});

test("scrapeWorldOfBooks navigates and returns structured listing", async () => {
  const visited = [];
  const page = {
    goto: async (url) => {
      visited.push(url);
      return { status: () => 200 };
    },
    waitForSelector: async () => {},
    content: async () => searchSection,
    url: () => visited[visited.length - 1],
  };

  const result = await scrapeWorldOfBooks(page, { isbn: "0141036141" });
  assert.equal(
    visited[0],
    "https://www.worldofbooks.com/en-gb/search?q=0141036141",
  );
  assert.equal(result.found, true);
  assert.equal(result.price, 6.4);
  assert.equal(result.price_text, "£6.40");
  assert.equal(result.found_isbn, "9780141036144");
  assert.equal(result.isbn_matched, true);
  assert.equal(result.type, "Search Page");
  assert.equal(parseGbp("£6.40"), 6.4);
});
