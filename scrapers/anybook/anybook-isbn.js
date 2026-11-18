const path = require("path");
const { getResumeIndex } = require("../../utils/resume");
const { initBrowser, getRandomDelay } = require("../../utils/browser");
const {
  readJsonLines,
  readSearchTerms,
  appendResult,
} = require("../../utils/file");
const { initScraper } = require("../../utils/scraperInit");
const { startSpinner, stopSpinner } = require("../../utils/spinner");
const { scrapeAnyBook } = require("./scraper");

async function main() {
  const { inputFile, isHeadless, outputFilePath } = initScraper(
    "scrapers/anybook/anybook-isbn.js",
    "anybook",
    ".json",
  );

  const outputIdx = process.argv.indexOf("--output");
  if (
    outputIdx !== -1 &&
    (!process.argv[outputIdx + 1] || process.argv[outputIdx + 1].startsWith("--"))
  ) {
    throw new Error("--output requires a file path");
  }
  const finalOutputPath =
    outputIdx === -1 ? outputFilePath : path.resolve(process.argv[outputIdx + 1]);

  const isTxt = inputFile.toLowerCase().endsWith(".txt");
  const inputItems = isTxt
    ? readSearchTerms(inputFile).map((isbn) => ({ searched_isbn: isbn }))
    : readJsonLines(inputFile);

  const startIndex = getResumeIndex(finalOutputPath, inputItems);

  let { context, page } = await initBrowser(isHeadless, "anybook_profile", [
    "image",
    "media",
    "font",
  ]).catch((err) => {
    if (String(err.message || "").includes("Executable doesn't exist")) {
      return initBrowser(
        isHeadless,
        "anybook_profile",
        ["image", "media", "font"],
        { channel: "chrome" },
      );
    }
    throw err;
  });

  console.log("==========================================");
  console.log(
    `🚀 Starting AnyBook Scraper | Total ISBNs: ${inputItems.length}`,
  );
  console.log(`📂 Input:  ${inputFile}`);
  console.log(`📁 Output: ${finalOutputPath}`);
  console.log("==========================================\n");

  try {
    for (let i = startIndex; i < inputItems.length; i++) {
      const item = inputItems[i];
      const targetIsbn = item.searched_isbn || item.search_isbn || item.isbn;
      const directUrl = item.buy_url || item.url;

      if (!targetIsbn && !directUrl) {
        stopSpinner("Skipping item with no ISBN or URL.", "warn");
        continue;
      }

      // Periodically flush browser memory every 400 items
      if (i > startIndex && i % 400 === 0) {
        stopSpinner(`🧹 Flushing browser memory after ${i} items...`, "info");
        await page.close().catch(() => {});
        page = await context.newPage();
      }

      startSpinner(
        `[${i + 1}/${inputItems.length}] Searching AnyBook for ISBN: ${targetIsbn || directUrl}...`,
      );

      try {
        const result = await scrapeAnyBook(page, {
          directUrl,
          isbn: targetIsbn,
        });

        const finalRecord = {
          ...item,
          ...result,
          input_index: i,
          scraped_at: new Date().toISOString(),
        };

        appendResult(finalOutputPath, finalRecord);

        if (result.found) {
          const priceDisplay =
            result.price_text && result.price_text !== "N/A"
              ? result.price_text
              : result.price !== null
                ? `£${result.price}`
                : "N/A";
          stopSpinner(
            `[${i + 1}/${inputItems.length}] ${targetIsbn} | Price: ${priceDisplay} | Found ISBN: ${result.found_isbn} | Match: ${result.isbn_matched ? "YES" : "NO"} | ${result.condition || "In Stock"}`,
            result.isbn_matched ? "success" : "warn",
          );
        } else {
          stopSpinner(
            `[${i + 1}/${inputItems.length}] No books found for ${targetIsbn}.`,
            "warn",
          );
        }

        if (i + 1 < inputItems.length) {
          await page.waitForTimeout(getRandomDelay(500, 1500));
        }
      } catch (err) {
        stopSpinner(
          `[${i + 1}/${inputItems.length}] Error processing ${targetIsbn}: ${err.message}`,
          "error",
        );

        appendResult(finalOutputPath, {
          ...item,
          store: "AnyBook",
          searched_isbn: targetIsbn || null,
          search_isbn: targetIsbn || null,
          found: false,
          price: "Error",
          price_text: "Error",
          found_isbn: "Error",
          isbn_matched: false,
          isbn_match: false,
          stock_status: err.code === "blocked" ? "Blocked" : "Error",
          error: err.message,
          input_index: i,
          scraped_at: new Date().toISOString(),
        });

        if (err.code === "blocked") {
          console.log(
            "   🛑 AnyBook rate limit / block detected. Cooling down for 30s...",
          );
          await page.waitForTimeout(30000);
        } else {
          await page.waitForTimeout(getRandomDelay(500, 1500));
        }
      }
    }
  } finally {
    await context.close();
  }

  console.log(
    `\n🎉 Finished scraping AnyBook batch! Results saved to ${finalOutputPath}`,
  );
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`AnyBook scraper failed: ${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { scrapeAnyBook, main };
