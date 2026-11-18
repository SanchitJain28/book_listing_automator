const cheerio = require("cheerio");
const { normalizeIsbn, sameIsbn } = require("./core/isbn");

const ORIGIN = "https://www.worldofbooks.com";
const ALGOLIA_APP_ID = "AR33G9NJGJ";
const ALGOLIA_SEARCH_KEY = "75493ee01799de95f5dd2bfa938fb4be";
const ALGOLIA_DSN_HOST = `${ALGOLIA_APP_ID.toLowerCase()}-dsn.algolia.net`;

const routedTargets = new WeakSet();

function cleanText(value) {
  const str = String(value || "").replace(/\s+/g, " ").trim();
  return str || null;
}

function parseGbp(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const str = String(value).trim();
  const match = str.match(/(?:£|GBP|\$|€)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!match) return null;
  const num = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(num) ? num : null;
}

function resolveWobUrl(href) {
  if (!href) return null;
  try {
    return new URL(href, ORIGIN).href;
  } catch {
    return null;
  }
}

function buildSearchUrl(isbn) {
  const params = new URLSearchParams({ q: String(isbn || "").trim() });
  return `${ORIGIN}/en-gb/search?${params.toString()}`;
}

/**
 * Ensures requests to World of Books' Algolia proxy (`algolia.worldofbooks.com` with `x-algolia-api-key: proxy`)
 * are routed to Algolia's direct DSN endpoint so `.card--standard` search results render reliably in Playwright.
 */
async function ensureAlgoliaRoute(page) {
  if (!page || typeof page.route !== "function") return;
  const target = typeof page.context === "function" ? page.context() : page;
  if (!target || typeof target.route !== "function" || routedTargets.has(target)) {
    return;
  }
  routedTargets.add(target);
  await target
    .route("**/algolia.worldofbooks.com/**", async (route) => {
      const req = route.request();
      const newUrl = req
        .url()
        .replace("algolia.worldofbooks.com", ALGOLIA_DSN_HOST);
      const headers = {
        ...req.headers(),
        "x-algolia-api-key": ALGOLIA_SEARCH_KEY,
        "x-algolia-application-id": ALGOLIA_APP_ID,
      };
      await route.continue({ url: newUrl, headers });
    })
    .catch(() => {});
}

function parseSearchCard($, element, targetIsbn) {
  const card = $(element);
  const linkEl = card
    .find("a.product-card, .card__heading a, a[href*='/products/']")
    .first();
  const addBtn = card.find("button.plp__add, button.product-form__submit").first();
  const priceEl = card.find(".price-item--regular, .price-item, .price").first();
  const authorEl = card.find(".author, .truncate-author").first();
  const promoEl = card.find(".plp-promos-container .pill").first();
  const imgEl = card.find("img").first();

  const title =
    cleanText(linkEl.attr("data-item_name")) ||
    cleanText(addBtn.attr("data-item_name")) ||
    cleanText(linkEl.text()) ||
    cleanText(imgEl.attr("alt")) ||
    null;

  const author = cleanText(authorEl.text()) || null;
  const href = linkEl.attr("href");
  const productUrl = resolveWobUrl(href);

  const priceTextRaw = cleanText(priceEl.text());
  const dataPriceAttr =
    cleanText(addBtn.attr("data-price")) || cleanText(linkEl.attr("data-price"));
  const price = parseGbp(priceTextRaw) ?? parseGbp(dataPriceAttr);
  const priceText =
    priceTextRaw || (price !== null ? `£${price.toFixed(2)}` : null);

  const eanFromAttr =
    cleanText(linkEl.attr("data-item_ean")) ||
    cleanText(addBtn.attr("data-item_ean")) ||
    cleanText(addBtn.attr("data-item_id"));
  const eanFromHref = href?.match(/(\d{13}|\d{9}[\dX])(?:[#?]|$)/i)?.[1];
  const eanFromImg = imgEl
    .attr("src")
    ?.match(/\/images\/(\d{13}|\d{9}[\dX])\b/i)?.[1];

  const rawFoundIsbn = eanFromAttr || eanFromHref || eanFromImg || null;
  const foundIsbn = normalizeIsbn(rawFoundIsbn) || rawFoundIsbn || null;
  const normalizedTarget = normalizeIsbn(targetIsbn) || cleanText(targetIsbn);
  const isbnMatched = Boolean(
    foundIsbn &&
      normalizedTarget &&
      (sameIsbn(foundIsbn, normalizedTarget) || foundIsbn === normalizedTarget),
  );

  const inStockAttr = linkEl.attr("data-is_in_stock");
  const hasAddBtn = addBtn.length > 0 && !addBtn.is("[disabled]");
  const inStock =
    inStockAttr === "true"
      ? true
      : inStockAttr === "false"
        ? false
        : hasAddBtn || price !== null;

  const productId =
    cleanText(card.attr("data-product-id")) ||
    cleanText(linkEl.attr("data-item_id")) ||
    cleanText(addBtn.attr("data-product-id")) ||
    null;

  const promo = cleanText(promoEl.text());

  return {
    product_id: productId,
    title,
    author,
    price,
    mrp: price,
    price_text: priceText,
    currency: "GBP",
    in_stock: inStock,
    stock_status: inStock ? "In Stock" : "Out of Stock",
    promo,
    found_isbn: foundIsbn,
    isbn_matched: isbnMatched,
    isbn_match: isbnMatched,
    seller: "World of Books",
    type: "Search Page",
    url: productUrl,
  };
}

function parseProductPage($, targetIsbn, pageUrl = null) {
  const productInfo = $("product-info").first();
  if (!productInfo.length) return null;

  // Additional info table fields
  const tableMap = {};
  $(".additional-info-table tr").each((_, tr) => {
    const cells = $(tr).find("td");
    if (cells.length >= 2) {
      const key = cleanText($(cells[0]).text())?.toLowerCase();
      const val = cleanText($(cells[1]).text());
      if (key && val && !/^unavailable$/i.test(val)) {
        tableMap[key] = val;
      }
    }
  });

  // Structured JSON-LD data
  let bookLd = null;
  let productLd = null;
  $('script[type="application/ld+json"]').each((_, script) => {
    try {
      const parsed = JSON.parse($(script).text());
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item?.["@type"] === "Book") bookLd = item;
        if (item?.["@type"] === "Product") productLd = item;
      }
    } catch {}
  });

  // Author
  const author =
    cleanText(productInfo.find(".author-item a, .author a").first().text()) ||
    tableMap["author"] ||
    cleanText(bookLd?.author?.name) ||
    null;

  // Title (strip trailing "by Author" inside h1 if present)
  const h1Clone = productInfo.find(".product__title h1, h1").first().clone();
  h1Clone.find(".author-item").remove();
  const title =
    cleanText(h1Clone.text()) ||
    tableMap["title"] ||
    cleanText(bookLd?.name) ||
    cleanText(productLd?.name) ||
    null;

  // Condition variants
  const conditions = [];
  productInfo
    .find(".condition-selector-container .radio_button_container")
    .each((_, container) => {
      const input = $(container).find('input[type="radio"]').first();
      const label = $(container).find("label").first();
      const condName =
        cleanText(input.attr("data-condition")) ||
        cleanText(label.find("span").first().text());
      const amountText = cleanText(label.find(".amount").text());
      const dataPricePence = input.attr("data-price");
      const priceVal =
        parseGbp(amountText) ??
        (dataPricePence && /^\d+$/.test(dataPricePence)
          ? Number(dataPricePence) / 100
          : null);
      const stockCount = input.attr("data-stock")
        ? Number(input.attr("data-stock"))
        : null;
      const sku = cleanText(input.attr("data-sku"));
      const checked =
        input.attr("checked") !== undefined || input.is(":checked");

      if (condName || priceVal !== null) {
        conditions.push({
          condition: condName,
          price: priceVal,
          price_text:
            amountText || (priceVal !== null ? `£${priceVal.toFixed(2)}` : null),
          sku,
          stock: Number.isFinite(stockCount) ? stockCount : null,
          selected: checked,
        });
      }
    });

  // Fallback to JSON-LD offers if DOM condition radio buttons weren't hydrated yet
  if (conditions.length === 0 && Array.isArray(productLd?.offers)) {
    for (const offer of productLd.offers) {
      const avail = String(offer.availability || "");
      const inStockOffer = /InStock/i.test(avail);
      const offerPrice = parseGbp(offer.price);
      if (inStockOffer && offerPrice && offerPrice > 0) {
        conditions.push({
          condition: /NewCondition/i.test(offer.itemCondition || "")
            ? "New"
            : "Used",
          price: offerPrice,
          price_text: `£${offerPrice.toFixed(2)}`,
          sku: cleanText(offer.sku),
          stock: null,
          selected: false,
        });
      }
    }
  }

  // Price: displayed regular price or selected condition price
  const regularPriceEl = productInfo
    .find(".price-item--regular, .price-item")
    .filter((_, el) => Boolean(cleanText($(el).text())))
    .first();
  const regularPriceText = cleanText(regularPriceEl.text());
  const selectedVariant =
    conditions.find((c) => c.selected) || conditions[0] || null;

  const price =
    parseGbp(regularPriceText) ?? (selectedVariant ? selectedVariant.price : null);
  const priceText =
    regularPriceText ||
    selectedVariant?.price_text ||
    (price !== null ? `£${price.toFixed(2)}` : null);

  const lowestPrice =
    conditions.length > 0
      ? Math.min(
          ...conditions
            .map((c) => c.price)
            .filter((p) => typeof p === "number" && Number.isFinite(p)),
        )
      : price;

  // ISBN verification
  const isbn13 =
    cleanText($("#info-isbn13").text()) ||
    tableMap["isbn 13"] ||
    cleanText(bookLd?.isbn) ||
    cleanText(productLd?.sku) ||
    null;
  const isbn10 =
    cleanText($("#info-isbn10").text()) || tableMap["isbn 10"] || null;
  const foundIsbn =
    normalizeIsbn(isbn13) || normalizeIsbn(isbn10) || isbn13 || isbn10 || null;
  const normalizedTarget = normalizeIsbn(targetIsbn) || cleanText(targetIsbn);
  const isbnMatched = Boolean(
    normalizedTarget &&
      ((foundIsbn && sameIsbn(foundIsbn, normalizedTarget)) ||
        (isbn13 && sameIsbn(isbn13, normalizedTarget)) ||
        (isbn10 && sameIsbn(isbn10, normalizedTarget))),
  );

  const addBtn = productInfo
    .find("button.product-form__submit, button[name='add']")
    .first();
  const inStock =
    (addBtn.length > 0 && !addBtn.is("[disabled]")) ||
    conditions.length > 0 ||
    price !== null;

  const condition =
    selectedVariant?.condition ||
    cleanText($("#info-condition").text()) ||
    tableMap["condition"] ||
    null;
  const binding =
    cleanText($("#info-binding-type").text()) ||
    tableMap["binding type"] ||
    cleanText(bookLd?.bookFormat) ||
    null;
  const publisher =
    cleanText($("#info-publisher").text()) ||
    tableMap["publisher"] ||
    cleanText(bookLd?.publisher?.name) ||
    null;
  const publicationDate =
    cleanText($("#info-year-published").text()) ||
    tableMap["year published"] ||
    cleanText(bookLd?.datePublished) ||
    null;
  const pages =
    cleanText($("#info-number-of-pages").text()) ||
    tableMap["number of pages"] ||
    cleanText(bookLd?.numberOfPages) ||
    null;
  const sku =
    selectedVariant?.sku ||
    cleanText($("#info-sku").text()) ||
    tableMap["sku"] ||
    null;

  return {
    sku,
    title,
    author,
    price,
    mrp: price,
    lowest_price: Number.isFinite(lowestPrice) ? lowestPrice : price,
    price_text: priceText,
    currency: "GBP",
    in_stock: inStock,
    stock_status: inStock ? "In Stock" : "Out of Stock",
    condition,
    conditions,
    binding,
    publisher,
    publication_date: publicationDate,
    pages,
    isbn13: normalizeIsbn(isbn13) || isbn13,
    isbn10: normalizeIsbn(isbn10) || isbn10,
    found_isbn: foundIsbn,
    isbn_matched: isbnMatched,
    isbn_match: isbnMatched,
    seller: "World of Books",
    type: "Product Page",
    url: pageUrl || cleanText(bookLd?.url) || null,
  };
}

function extractWorldOfBooks(html, targetIsbn, currentUrl = null) {
  const $ = cheerio.load(String(html || ""));
  const titleText = cleanText($("title, h1").text()) || "";

  if (
    /captcha|verify (?:that )?you are human|access denied|too many requests|cloudflare/i.test(
      titleText,
    ) ||
    /cf-chl-|captcha-container/i.test(String(html || ""))
  ) {
    return {
      blocked: true,
      no_results: false,
      type: null,
      listings: [],
      error: "World of Books returned a challenge or access-denied page.",
    };
  }

  // Scenario 1: Product Page (`product-info`)
  if ($("product-info").length > 0) {
    const product = parseProductPage($, targetIsbn, currentUrl);
    if (product && (product.title || product.price !== null)) {
      return {
        blocked: false,
        no_results: false,
        type: "Product Page",
        listings: [product],
      };
    }
  }

  // Scenario 2: Search Results Page (`.card--standard`)
  const listings = [];
  $(".card--standard").each((_, el) => {
    const parsed = parseSearchCard($, el, targetIsbn);
    if (parsed.title || parsed.price !== null || parsed.found_isbn) {
      listings.push({
        ...parsed,
        url: parsed.url || currentUrl,
      });
    }
  });

  const countText = cleanText($(".plp-sorting__product_count").text()) || "";
  const noResultsHeader = cleanText($(".no-results-header").text()) || "";
  const hasEmptyHits = $(".ais-InfiniteHits--empty").length > 0;
  const noResults =
    listings.length === 0 &&
    (hasEmptyHits ||
      /^0\s+products?\b/i.test(countText) ||
      /we found no results/i.test(noResultsHeader));

  return {
    blocked: false,
    no_results: noResults,
    type: listings.length > 0 ? "Search Page" : null,
    listings,
  };
}

/**
 * Scrapes World of Books for a given ISBN or direct product/search URL.
 * Supports both `scrapeWorldOfBooks(page, { directUrl, isbn })` and `scrapeWorldOfBooks(page, directUrl, isbn)`.
 */
async function scrapeWorldOfBooks(page, optionsOrUrl = {}, maybeIsbn = null) {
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

  const searchIsbn =
    cleanText(rawIsbn) ||
    directUrl?.match(/(\d{13}|\d{9}[\dX])(?:[#?]|$)/i)?.[1] ||
    null;
  const targetUrl =
    directUrl && String(directUrl).includes("worldofbooks.com")
      ? directUrl
      : buildSearchUrl(searchIsbn);

  const baseResult = {
    store: "World of Books",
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
    found_isbn: "N/A",
    isbn_matched: false,
    isbn_match: false,
    seller: "World of Books",
    type: null,
    total_listings: 0,
    listings: [],
    url: targetUrl,
  };

  if (!searchIsbn && !directUrl) {
    return {
      ...baseResult,
      stock_status: "Error",
      error_code: "invalid_input",
      error: "An ISBN or World of Books URL is required.",
    };
  }

  await ensureAlgoliaRoute(page);

  const response = await page.goto(targetUrl, {
    timeout: 45000,
    waitUntil: "domcontentloaded",
  });

  const status = response ? response.status() : 200;
  if (status === 429 || status === 403) {
    const err = new Error(`World of Books blocked the request (HTTP ${status})`);
    err.code = "blocked";
    err.status = status;
    throw err;
  }

  await page
    .waitForSelector(
      "product-info .price-item--regular, .card--standard, .ais-InfiniteHits--empty, .no-results-header",
      { timeout: 12000 },
    )
    .catch(() => {});

  const html = await page.content();
  const currentUrl = typeof page.url === "function" ? page.url() : targetUrl;
  const extracted = extractWorldOfBooks(html, searchIsbn, currentUrl);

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
  };
}

module.exports = {
  ORIGIN,
  ALGOLIA_APP_ID,
  ALGOLIA_SEARCH_KEY,
  buildSearchUrl,
  parseGbp,
  parseSearchCard,
  parseProductPage,
  extractWorldOfBooks,
  ensureAlgoliaRoute,
  scrapeWorldOfBooks,
};
