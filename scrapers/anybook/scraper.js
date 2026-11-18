const cheerio = require("cheerio");
const { normalizeIsbn, sameIsbn } = require("./core/isbn");

const ORIGIN = "https://www.anybook.com";

function cleanText(value) {
  const str = String(value || "").replace(/\s+/g, " ").trim();
  return str || null;
}

function parseGbp(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const str = String(value).replace(/Buy Direct:\s*/i, "").trim();
  const match = str.match(/(?:£|GBP)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!match) return null;
  const num = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(num) ? num : null;
}

function buildSearchUrl(isbn, orderBy = "title_asc") {
  const params = new URLSearchParams({
    search_mode: "smart",
    isbn: String(isbn || "").trim(),
    date_listed: "all",
    order_by: orderBy,
  });
  return `${ORIGIN}/advancedsearch.php?${params.toString()}`;
}

function parseListingCard($, element, targetIsbn) {
  const card = $(element);
  const copyBtn = card.find(".copy-details").first();
  const shareBtn = card.find(".share-book").first();
  const headerTextMuted = card.find(".accordion-header .small.text-muted, .small.text-muted").first();
  const mutedText = cleanText(headerTextMuted.text()) || "";

  // 1. Title
  const title =
    cleanText(card.find(".accordion-header .fw-bold, .fw-bold").first().text()) ||
    cleanText(copyBtn.attr("data-title")) ||
    cleanText(shareBtn.attr("data-title")) ||
    null;

  // 2. Author
  let author = cleanText(copyBtn.attr("data-author"));
  if (!author && mutedText.includes("|")) {
    const firstPart = cleanText(mutedText.split("|")[0]);
    if (firstPart && !/^ISBN:/i.test(firstPart)) {
      author = firstPart;
    }
  }

  // 3. ISBN
  let rawFoundIsbn = cleanText(copyBtn.attr("data-isbn"));
  if (!rawFoundIsbn && mutedText.includes("ISBN:")) {
    const match = mutedText.match(/ISBN:\s*([0-9X-]+)/i);
    if (match) rawFoundIsbn = match[1].trim();
  }
  const foundIsbn = normalizeIsbn(rawFoundIsbn) || rawFoundIsbn || null;
  const normalizedTarget = normalizeIsbn(targetIsbn) || cleanText(targetIsbn);
  const isbnMatched = Boolean(
    foundIsbn &&
      normalizedTarget &&
      (sameIsbn(foundIsbn, normalizedTarget) || foundIsbn === normalizedTarget),
  );

  // 4. Prices (Prefer "Buy Direct" price as checkout price, fallback to normal book price)
  const buyDirectEl = card.find(".buy-direct-price").first();
  const normalPriceEl = card.find(".book-price").first();
  const dataPriceAttr = cleanText(card.attr("data-price"));

  const buyDirectText = buyDirectEl.length
    ? cleanText(buyDirectEl.text().replace(/Buy Direct:\s*/i, ""))
    : null;
  const normalPriceText = normalPriceEl.length
    ? cleanText(normalPriceEl.text())
    : null;

  const buyDirectNum = parseGbp(buyDirectText) ?? parseGbp(dataPriceAttr);
  const normalPriceNum = parseGbp(normalPriceText);

  const price = buyDirectNum ?? normalPriceNum ?? null;
  const mrp = normalPriceNum ?? buyDirectNum ?? null;
  const priceText =
    buyDirectText ||
    normalPriceText ||
    (price !== null ? `£${price.toFixed(2)}` : null);

  // 5. Condition
  const conditionEl = card.find(".book-condition").first();
  const condition =
    cleanText(conditionEl.attr("title")) ||
    cleanText(conditionEl.find("[title]").first().attr("title")) ||
    null;

  // 6. Book ID & Stock status
  const addToCartEl = card.find('[onclick*="addToCart"]').first();
  const onclickAttr = addToCartEl.attr("onclick") || "";
  const idFromOnclick = onclickAttr.match(/addToCart\(['"]?([^'")]+)['"]?\)/)?.[1];
  const bodyMetaText = cleanText(card.find(".accordion-body .text-muted.small").text()) || "";
  const idFromBody = bodyMetaText.match(/\bID:\s*([A-Za-z0-9_-]+)/i)?.[1];

  const bookId =
    cleanText(shareBtn.attr("data-book-number")) ||
    cleanText(idFromOnclick) ||
    cleanText(idFromBody) ||
    null;

  const hasAddToCart =
    addToCartEl.length > 0 ||
    /add to cart/i.test(card.find(".accordion-header").text());
  const inStock = hasAddToCart || price !== null;

  // 7. Accordion body metadata (description, publisher, publication year, weight, binding, category)
  const publisher = cleanText(card.find(".publisher-link").first().text());
  const category = cleanText(card.find(".category-link").first().text());
  const bodyParagraph = cleanText(card.find(".accordion-body > p").first().text());

  let description = null;
  let publicationDate = cleanText(card.attr("data-published-date"));
  let weight = null;
  let binding = null;

  if (bodyParagraph) {
    const segments = bodyParagraph
      .split("|")
      .map((s) => cleanText(s))
      .filter(Boolean);
    if (segments.length > 0) {
      description = segments[0];
    }
    for (const seg of segments.slice(1)) {
      if (!publicationDate && /^(?:1\d{3}|20\d{2})$/.test(seg)) {
        publicationDate = seg;
      } else if (!weight && /^\d+(?:\.\d+)?\s*(?:g|kg)$/i.test(seg)) {
        weight = seg;
      }
    }
    if (/\b(?:hardback|hardcover)\b/i.test(description || "")) {
      binding = "Hardback";
    } else if (/\b(?:paperback|softcover)\b/i.test(description || "")) {
      binding = "Paperback";
    }
  }

  const aiDescription = cleanText(
    card.find(".ai-description-content").first().text(),
  );

  return {
    book_id: bookId,
    title,
    author,
    price,
    mrp,
    buy_direct_price: buyDirectNum,
    book_price: normalPriceNum,
    price_text: priceText,
    currency: "GBP",
    in_stock: inStock,
    stock_status: inStock ? "In Stock" : "Out of Stock",
    condition,
    binding,
    publisher,
    publication_date: publicationDate,
    weight,
    category,
    description,
    ai_description: aiDescription,
    date_of_entry: cleanText(card.attr("data-dateofentry")),
    found_isbn: foundIsbn,
    isbn_matched: isbnMatched,
    isbn_match: isbnMatched,
    seller: "AnyBook",
  };
}

function extractSearch(html, targetIsbn, searchUrl = null) {
  const $ = cheerio.load(String(html || ""));
  const pageTitle = cleanText($("title, h1").text()) || "";

  if (
    /captcha|verify (?:that )?you are human|access denied|too many requests|cloudflare/i.test(
      pageTitle,
    ) ||
    /cf-chl-|captcha-container/i.test(String(html || ""))
  ) {
    return {
      blocked: true,
      no_results: false,
      listings: [],
      error: "AnyBook returned a human-verification or access-denied page.",
    };
  }

  const cards = $("#searchResultsAccordion .accordion-item, .accordion-item");
  const listings = [];
  cards.each((_, el) => {
    const parsed = parseListingCard($, el, targetIsbn);
    if (parsed.title || parsed.price !== null || parsed.found_isbn) {
      listings.push({ ...parsed, url: searchUrl });
    }
  });

  const warningText = cleanText($(".alert-warning").text()) || "";
  const noResults =
    listings.length === 0 && /no books found/i.test(warningText);

  return {
    blocked: false,
    no_results: noResults,
    listings,
  };
}

/**
 * Scrapes AnyBook.com for a given ISBN or direct search URL.
 * Supports both `scrapeAnyBook(page, { directUrl, isbn })` and `scrapeAnyBook(page, directUrl, isbn)`.
 */
async function scrapeAnyBook(page, optionsOrUrl = {}, maybeIsbn = null) {
  let directUrl = null;
  let rawIsbn = null;

  if (typeof optionsOrUrl === "string" || optionsOrUrl === null) {
    directUrl = optionsOrUrl;
    rawIsbn = maybeIsbn;
  } else if (typeof optionsOrUrl === "object") {
    directUrl = optionsOrUrl.directUrl || optionsOrUrl.url || null;
    rawIsbn =
      optionsOrUrl.isbn ||
      optionsOrUrl.searched_isbn ||
      optionsOrUrl.search_isbn ||
      maybeIsbn;
  }

  const searchIsbn = cleanText(rawIsbn);
  const targetUrl =
    directUrl && String(directUrl).includes("anybook.com")
      ? directUrl
      : buildSearchUrl(searchIsbn);

  const baseResult = {
    store: "AnyBook",
    searched_isbn: searchIsbn,
    search_isbn: searchIsbn,
    found: false,
    title: null,
    author: null,
    price: null,
    mrp: null,
    price_text: "N/A",
    currency: "GBP",
    in_stock: false,
    stock_status: "Not Found",
    condition: null,
    binding: null,
    publisher: null,
    publication_date: null,
    weight: null,
    category: null,
    book_id: null,
    found_isbn: "N/A",
    isbn_matched: false,
    isbn_match: false,
    seller: "AnyBook",
    total_listings: 0,
    listings: [],
    url: targetUrl,
  };

  if (!searchIsbn && !directUrl) {
    return {
      ...baseResult,
      stock_status: "Error",
      error_code: "invalid_input",
      error: "An ISBN or AnyBook URL is required.",
    };
  }

  const response = await page.goto(targetUrl, {
    timeout: 45000,
    waitUntil: "domcontentloaded",
  });

  const status = response ? response.status() : 200;
  if (status === 429 || status === 403) {
    const err = new Error(`AnyBook blocked the request (HTTP ${status})`);
    err.code = "blocked";
    err.status = status;
    throw err;
  }

  await page
    .waitForSelector("#searchResultsAccordion, .accordion-item, .alert-warning", {
      timeout: 10000,
    })
    .catch(() => {});

  const html = await page.content();
  const currentUrl = typeof page.url === "function" ? page.url() : targetUrl;
  const extracted = extractSearch(html, searchIsbn, currentUrl);

  if (extracted.blocked) {
    const err = new Error(extracted.error);
    err.code = "blocked";
    throw err;
  }

  if (!extracted.listings.length) {
    return {
      ...baseResult,
      stock_status: extracted.no_results ? "Not Found" : "Not Listed",
      url: currentUrl,
    };
  }

  // Prefer ISBN-matched listings sorted by lowest price, fallback to first result
  const matchedListings = extracted.listings.filter((item) => item.isbn_matched);
  const pool = matchedListings.length > 0 ? matchedListings : extracted.listings;
  const bestListing = [...pool].sort((a, b) => {
    const pa = a.price ?? Number.POSITIVE_INFINITY;
    const pb = b.price ?? Number.POSITIVE_INFINITY;
    return pa - pb;
  })[0];

  return {
    ...baseResult,
    ...bestListing,
    found: true,
    total_listings: extracted.listings.length,
    listings: extracted.listings,
    url: currentUrl,
  };
}

module.exports = {
  ORIGIN,
  buildSearchUrl,
  parseGbp,
  parseListingCard,
  extractSearch,
  scrapeAnyBook,
};
