#!/usr/bin/env node
"use strict";

/**
 * Reusable chunk combiner & stats generator.
 * Replaces dated combine-and-stats-YYYY-MM-DD*.js scripts.
 *
 * Usage:
 *   node scripts/combine-and-stats.js --date 2026-11-07 --platform amazon-isbn-enchanced
 *   node scripts/combine-and-stats.js --date 2026-11-06 --platform amazon-india
 */

const fs = require("node:fs");
const path = require("node:path");
const {
  isRecordError,
  parseCliArgs,
  readIsbnLines,
  resolveBatchPaths,
} = require("./lib/vpsInfo");

function main() {
  const args = parseCliArgs();
  const date = args.date || args._[0];
  const platform = args.platform || "amazon-india";

  if (!date) {
    console.error(
      "Usage: node scripts/combine-and-stats.js --date YYYY-MM-DD [--platform amazon-india|amazon-isbn-enchanced]",
    );
    process.exit(1);
  }

  const batch = resolveBatchPaths({ platform, date });
  const chunksDir =
    batch.nestedOutputChunksDir && fs.existsSync(batch.nestedOutputChunksDir)
      ? batch.nestedOutputChunksDir
      : batch.outputChunksDir;
  const combinedOutputFile =
    batch.nestedOutputFile && chunksDir === batch.nestedOutputChunksDir
      ? batch.nestedOutputFile
      : batch.outputFile;
  const mirrorOutputFile =
    combinedOutputFile !== batch.outputFile ? batch.outputFile : null;

  console.log("================================================================================");
  console.log(`📦 Combining Scraper Results for ${platform} (${date})`);
  console.log("================================================================================\n");

  if (!fs.existsSync(batch.inputFile)) {
    console.error(`❌ Target input file not found: ${batch.inputFile}`);
    process.exit(1);
  }
  if (!fs.existsSync(chunksDir)) {
    console.error(`❌ Chunks directory not found: ${chunksDir}`);
    process.exit(1);
  }

  const originalIsbns = readIsbnLines(batch.inputFile);
  console.log(`📋 Total Target Input ISBNs: ${originalIsbns.length.toLocaleString()}`);

  const chunkFiles = fs
    .readdirSync(chunksDir)
    .filter((f) => f.endsWith(".json"))
    .sort((a, b) => {
      const numA = parseInt((a.match(/\d+/) || [0])[0], 10);
      const numB = parseInt((b.match(/\d+/) || [0])[0], 10);
      return numA - numB;
    });

  const dataMap = new Map();
  let totalLinesRead = 0;

  console.log(`\n📂 Reading chunks from ${chunksDir} (${chunkFiles.length} files)...`);
  for (const file of chunkFiles) {
    const lines = fs
      .readFileSync(path.join(chunksDir, file), "utf8")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    totalLinesRead += lines.length;

    let chunkErrors = 0;
    let chunkInStock = 0;
    let chunkOos = 0;
    let chunkNotFound = 0;

    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        const isbn = String(obj.searched_isbn || obj.isbn || obj.search_term || "").trim();
        if (!isbn) continue;
        if (isRecordError(obj)) {
          chunkErrors++;
          if (!dataMap.has(isbn)) dataMap.set(isbn, obj);
        } else {
          if (obj.in_stock === true || obj.stock_status === "In Stock") chunkInStock++;
          else if (obj.found === false || obj.stock_status === "Not Found") chunkNotFound++;
          else chunkOos++;
          dataMap.set(isbn, obj);
        }
      } catch {}
    }

    const vpsId = (file.match(/\d+/) || [""])[0];
    const chunkInputFile = path.join(batch.inputChunksDir, `chunk-vps${vpsId}.txt`);
    const targetCount = fs.existsSync(chunkInputFile)
      ? readIsbnLines(chunkInputFile).length
      : lines.length;

    console.log(
      `   • ${file.padEnd(18)} | Target: ${String(targetCount).padStart(5)} | Done: ${String(lines.length).padStart(5)} | Rem: ${String(targetCount - lines.length).padStart(5)} | In Stock: ${String(chunkInStock).padStart(4)} | OOS: ${String(chunkOos).padStart(4)} | Not Found: ${String(chunkNotFound).padStart(5)} | Err: ${chunkErrors}`,
    );
  }

  console.log(`\n  Total Lines Read Across All Chunks: ${totalLinesRead.toLocaleString()}`);
  console.log(`  Unique Scraped ISBNs Found:         ${dataMap.size.toLocaleString()}`);

  let inStockCount = 0;
  let outOfStockCount = 0;
  let notFoundCount = 0;
  let totalErrorCount = 0;
  let missingFromChunks = 0;
  let matchedIsbnCount = 0;
  let inStockMatchedCount = 0;
  let usedAvailableCount = 0;
  const validPrices = [];
  const errorIsbns = [];
  const outputLines = [];

  for (const isbn of originalIsbns) {
    let record = dataMap.get(isbn);
    if (!record) {
      missingFromChunks++;
      record = {
        searched_isbn: isbn,
        title: "Error",
        found_isbn: "Error",
        isbn_matched: false,
        price: "Error",
        mrp: "Error",
        delivery: "Error",
        seller: "Error",
        used_available: "Error",
        reviews_count: "Error",
        publisher: "Error",
        publication_date: "Error",
        status: "unprocessed",
      };
    }

    outputLines.push(JSON.stringify(record));

    if (isRecordError(record)) {
      totalErrorCount++;
      errorIsbns.push(isbn);
    } else if (record.found === false || record.stock_status === "Not Found") {
      notFoundCount++;
    } else if (record.in_stock === true || record.stock_status === "In Stock") {
      inStockCount++;
      if (record.isbn_matched) {
        matchedIsbnCount++;
        inStockMatchedCount++;
      }
      if (
        record.used_available &&
        !["N/A", "No Used Options", "Error"].includes(record.used_available)
      ) {
        usedAvailableCount++;
      }
      const priceNum = parseFloat(String(record.price || "").replace(/[^0-9.]/g, ""));
      if (!Number.isNaN(priceNum) && priceNum > 0) validPrices.push(priceNum);
    } else {
      outOfStockCount++;
      if (record.isbn_matched) matchedIsbnCount++;
      if (
        record.used_available &&
        !["N/A", "No Used Options", "Error"].includes(record.used_available)
      ) {
        usedAvailableCount++;
      }
    }
  }

  fs.mkdirSync(path.dirname(combinedOutputFile), { recursive: true });
  fs.writeFileSync(combinedOutputFile, outputLines.join("\n") + "\n", "utf8");
  if (mirrorOutputFile) {
    fs.mkdirSync(path.dirname(mirrorOutputFile), { recursive: true });
    fs.writeFileSync(mirrorOutputFile, outputLines.join("\n") + "\n", "utf8");
  }

  if (errorIsbns.length > 0) {
    fs.writeFileSync(path.join(batch.inputDir, "error_isbns.txt"), errorIsbns.join("\n") + "\n", "utf8");
  }

  validPrices.sort((a, b) => a - b);
  const minPrice = validPrices.length ? validPrices[0] : 0;
  const maxPrice = validPrices.length ? validPrices[validPrices.length - 1] : 0;
  const avgPrice = validPrices.length
    ? (validPrices.reduce((a, b) => a + b, 0) / validPrices.length).toFixed(2)
    : 0;
  const medianPrice = validPrices.length ? validPrices[Math.floor(validPrices.length / 2)] : 0;

  const totalClean = inStockCount + outOfStockCount + notFoundCount;
  const foundOnAmazon = inStockCount + outOfStockCount;
  const successRate = originalIsbns.length ? ((totalClean / originalIsbns.length) * 100).toFixed(2) : "0.00";
  const inStockRateOfAll = originalIsbns.length ? ((inStockCount / originalIsbns.length) * 100).toFixed(2) : "0.00";
  const inStockRateOfFound = ((inStockCount / (foundOnAmazon || 1)) * 100).toFixed(2);

  console.log("\n================================================================================");
  console.log(`📊 FINAL STATS SUMMARY FOR ${platform} (${date})`);
  console.log("================================================================================");
  console.log(`🎯 Total Target Input ISBNs:       ${originalIsbns.length.toLocaleString()}`);
  console.log(`📄 Combined Output Records:        ${outputLines.length.toLocaleString()}`);
  console.log(`🟢 Successfully Scraped (Clean):   ${totalClean.toLocaleString()} (${successRate}%)`);
  console.log(`   ├── 🛒 In Stock:                ${inStockCount.toLocaleString()} (${inStockRateOfAll}% of total | ${inStockRateOfFound}% of found)`);
  console.log(`   ├── 📦 Out of Stock:            ${outOfStockCount.toLocaleString()}`);
  console.log(`   └── 🔍 Not Found on Amazon:     ${notFoundCount.toLocaleString()}`);
  console.log(`⏳ Remaining (Unscraped):          ${missingFromChunks.toLocaleString()}`);
  console.log(`❌ Scraper Errors:                 ${(totalErrorCount - missingFromChunks).toLocaleString()}`);
  console.log(`💰 Pricing (In-Stock):             min ₹${minPrice} | avg ₹${avgPrice} | median ₹${medianPrice} | max ₹${maxPrice}`);
  console.log(`🎯 Direct ISBN Matches:            ${matchedIsbnCount.toLocaleString()} (In-Stock: ${inStockMatchedCount.toLocaleString()})`);
  console.log(`♻️  Used Options Available:         ${usedAvailableCount.toLocaleString()}`);
  console.log(`📁 Saved Combined File to:         ${combinedOutputFile}`);
  console.log("================================================================================\n");
}

if (require.main === module) {
  main();
}
