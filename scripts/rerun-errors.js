#!/usr/bin/env node
"use strict";

/**
 * Reusable Amazon error-record reruner.
 * Replaces dated rerun-errors-YYYY-MM-DD.js scripts.
 *
 * Usage:
 *   node scripts/rerun-errors.js --file output/amazon-india/isbns/2026-11-12/input.json
 *   node scripts/rerun-errors.js --date 2026-11-12 [--platform amazon-india] [--isbns 978...,978...] [--pincode 122101]
 */

const fs = require("node:fs");
const path = require("node:path");
const { initBrowser } = require("../utils/browser");
const { setAmazonLocation } = require("../utils/amazon");
const { scrapeAmazonBook } = require("../scrapers/amazon-isbn/scraper");
const {
  PROJECT_ROOT,
  isRecordError,
  parseCliArgs,
  resolveBatchPaths,
} = require("./lib/vpsInfo");

async function main() {
  const args = parseCliArgs();
  const date = args.date;
  const platform = args.platform || "amazon-india";
  const pincode = String(args.pincode || "122101");

  const outputFile = args.file
    ? path.resolve(PROJECT_ROOT, args.file)
    : date
      ? resolveBatchPaths({ platform, date }).outputFile
      : null;

  if (!outputFile) {
    console.error(
      "Usage: node scripts/rerun-errors.js --file <output.json> [--isbns a,b,c] [--pincode 122101]\n" +
        "   or: node scripts/rerun-errors.js --date YYYY-MM-DD [--platform amazon-india]",
    );
    process.exit(1);
  }

  if (!fs.existsSync(outputFile)) {
    console.error(`❌ Output file not found: ${outputFile}`);
    process.exit(1);
  }

  const records = fs
    .readFileSync(outputFile, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l));

  const targetIsbns = args.isbns
    ? String(args.isbns)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [
        ...new Set(
          records
            .filter(isRecordError)
            .map((r) => String(r.searched_isbn || r.isbn || "").trim())
            .filter(Boolean),
        ),
      ];

  console.log("==================================================");
  console.log(`🚀 Rerunning ${targetIsbns.length} error ISBN(s) for ${path.relative(PROJECT_ROOT, outputFile)}`);
  console.log("==================================================\n");

  if (!targetIsbns.length) {
    console.log("✅ No error records found to rerun.");
    return;
  }

  const { context, page } = await initBrowser(true, "amazon_rerun_errors");
  try {
    console.log(`📍 Setting Amazon location to pincode ${pincode}...`);
    const locRes = await setAmazonLocation(page, pincode);
    console.log(`   Location result: ${locRes.success ? locRes.location || pincode : locRes.error}`);

    const updatedMap = new Map();
    const remainingErrors = [];

    for (let i = 0; i < targetIsbns.length; i++) {
      const isbn = targetIsbns[i];
      console.log(`\n[${i + 1}/${targetIsbns.length}] 🔍 Scraping ISBN: ${isbn}...`);

      let success = false;
      for (let attempt = 1; attempt <= 3 && !success; attempt++) {
        try {
          if (attempt > 1) {
            console.log(`   🔁 Retry attempt ${attempt}/3...`);
            await page.waitForTimeout(3000);
          }
          const result = await scrapeAmazonBook(page, { isbn });
          result.scraped_at = new Date().toISOString();
          console.log(
            `   Status: ${result.stock_status} | Title: "${result.title ? result.title.substring(0, 50) : "N/A"}" | Price: ${result.price} | Match: ${result.isbn_matched}`,
          );
          if (result.title !== "Error" && result.price !== "Error" && result.status !== "error") {
            success = true;
            updatedMap.set(isbn, result);
          }
        } catch (err) {
          console.error(`   ❌ Attempt ${attempt} failed for ${isbn}: ${err.message}`);
        }
      }
      if (!success) remainingErrors.push(isbn);
      if (i < targetIsbns.length - 1) await page.waitForTimeout(2000);
    }

    let replacedCount = 0;
    const finalRecords = records.map((rec) => {
      const isbn = String(rec.searched_isbn || rec.isbn || "").trim();
      if (updatedMap.has(isbn) && isRecordError(rec)) {
        replacedCount++;
        return updatedMap.get(isbn);
      }
      return rec;
    });

    fs.writeFileSync(outputFile, finalRecords.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
    console.log(`\n✅ Replaced ${replacedCount} / ${targetIsbns.length} error records in ${outputFile}`);
    console.log(`❌ Remaining errors: ${remainingErrors.length}`);
  } finally {
    await context.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  });
}
