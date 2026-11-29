const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { openTabInPersonalChromeWindow } = require("../utils/chromeTabs");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Helper for user input in terminal
function askQuestion(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) =>
    rl.question(query, (ans) => {
      rl.close();
      resolve(ans.trim());
    }),
  );
}

// Sequentially open tabs with a configurable delay (default 1 second)
async function openBatchSequentially(
  urls,
  queries,
  delayMs = 1000,
  targetSide = "right",
) {
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const query = queries[i];
    process.stdout.write(
      `  [${i + 1}/${urls.length}] 🌐 Opening tab in ${targetSide === "left" ? "Left" : "Right"} Window: ${query}`,
    );

    openTabInPersonalChromeWindow(url, targetSide);

    if (i < urls.length - 1) {
      process.stdout.write(` (waiting ${delayMs / 1000}s)...\n`);
      await sleep(delayMs);
    } else {
      process.stdout.write(` ✅ Done!\n`);
    }
  }
}

function parseCliArgs(argv) {
  const inputArg = argv.find((a) => !a.startsWith("--"));
  const batchArg = argv.find((a) => a.startsWith("--batch="));
  const delayArg = argv.find((a) => a.startsWith("--delay="));
  const sideArg = argv.find((a) => a.startsWith("--window="));

  let batchSize = 50;
  if (batchArg) {
    batchSize = parseInt(batchArg.split("=")[1], 10) || 50;
  }

  let delayMs = 1000; // 1 second per tab
  if (delayArg) {
    const parsedDelay = parseFloat(delayArg.split("=")[1]);
    delayMs = parsedDelay < 50 ? parsedDelay * 1000 : parsedDelay;
  }

  let targetSide = "right"; // Targets right window by default
  if (sideArg) {
    targetSide =
      sideArg.split("=")[1].toLowerCase() === "left" ? "left" : "right";
  }

  return {
    inputArg,
    batchSize,
    delayMs,
    targetSide,
    isReset: argv.includes("--reset"),
    isReverse: argv.includes("--reverse"),
  };
}

function prepareQueries(rawContent, isReverse = false) {
  const queries = rawContent
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  return isReverse ? queries.reverse() : queries;
}

function shouldResumeProgress(state, inputFile, isReverse) {
  return Boolean(
    state &&
      state.inputFile === inputFile &&
      Boolean(state.isReverse) === Boolean(isReverse) &&
      typeof state.currentIndex === "number",
  );
}

async function main() {
  console.clear();
  console.log(
    "╔════════════════════════════════════════════════════════════════╗",
  );
  console.log(
    "║   🚀 Chrome Split-Screen Tab Opener (Targets Right Window)     ║",
  );
  console.log(
    "╚════════════════════════════════════════════════════════════════╝\n",
  );

  // Parse CLI args
  const {
    inputArg,
    batchSize,
    delayMs,
    targetSide,
    isReset,
    isReverse,
  } = parseCliArgs(process.argv.slice(2));

  // Default input file if none given
  let inputFile;
  if (!inputArg) {
    inputFile = path.join(process.cwd(), "input-data", "queries.txt");
  } else if (!path.isAbsolute(inputArg)) {
    inputFile = path.join(process.cwd(), inputArg);
  } else {
    inputFile = inputArg;
  }

  if (!fs.existsSync(inputFile)) {
    console.log(`ℹ️ File "${inputFile}" not found.`);
    const sample = `Harry Potter\nAtomic Habits\n9780143455585\n`;
    fs.writeFileSync(inputFile, sample, "utf8");
    console.log(`Created sample input file at: ${inputFile}`);
    console.log(
      `👉 Please paste your search queries (one per line) into "${inputFile}" and re-run.\n`,
    );
    return;
  }

  // Read queries
  const queries = prepareQueries(fs.readFileSync(inputFile, "utf8"), isReverse);

  if (queries.length === 0) {
    console.log(
      `❌ No queries found in "${inputFile}". Please add search terms and try again.`,
    );
    return;
  }

  console.log(`📁 Input File: ${inputFile}`);
  console.log(`📊 Total Queries: ${queries.length.toLocaleString()}`);
  console.log(`📦 Batch Size: ${batchSize} tabs`);
  console.log(`🔁 Order: ${isReverse ? "REVERSED (last to first)" : "NORMAL (first to last)"}`);
  console.log(`🖥️ Target Window: ${targetSide.toUpperCase()}-HAND Personal Chrome Window`);
  console.log(`⏱️ Speed: ${delayMs / 1000}s per tab\n`);

  // Progress state file
  const progressFile = path.join(__dirname, ".open-tabs-progress.json");
  let currentIndex = 0;

  if (fs.existsSync(progressFile) && !isReset) {
    try {
      const state = JSON.parse(fs.readFileSync(progressFile, "utf8"));
      if (shouldResumeProgress(state, inputFile, isReverse)) {
        currentIndex = state.currentIndex;
        if (currentIndex > 0 && currentIndex < queries.length) {
          console.log(
            `🔄 Resuming from query #${currentIndex + 1} (${currentIndex} already viewed).`,
          );
        }
      }
    } catch (e) {}
  }

  function saveProgress(idx) {
    fs.writeFileSync(
      progressFile,
      JSON.stringify(
        {
          inputFile,
          isReverse,
          currentIndex: idx,
          lastUpdated: new Date().toISOString(),
        },
        null,
        2,
      ),
      "utf8",
    );
  }

  while (currentIndex < queries.length) {
    const end = Math.min(currentIndex + batchSize, queries.length);
    const currentBatch = queries.slice(currentIndex, end);
    const batchNumber = Math.floor(currentIndex / batchSize) + 1;
    const totalBatches = Math.ceil(queries.length / batchSize);
    const rangeLabel = isReverse
      ? `#${queries.length - currentIndex} down to #${queries.length - end + 1}`
      : `#${currentIndex + 1} to #${end}`;

    const urls = currentBatch.map((q) => {
      if (q.startsWith("http://") || q.startsWith("https://")) {
        return q;
      }
      return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    });

    console.log(
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    );
    console.log(
      `🚀 [Batch ${batchNumber}/${totalBatches}] Opening ${currentBatch.length} tabs (${rangeLabel}) in the ${targetSide.toUpperCase()} Chrome window...`,
    );
    console.log(
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    );

    await openBatchSequentially(urls, currentBatch, delayMs, targetSide);

    console.log(
      `\n✅ ${currentBatch.length} tabs opened in your ${targetSide.toUpperCase()} Chrome window.`,
    );
    console.log(`\nOptions:`);
    console.log(
      `  👉 Press [ENTER]       : Open NEXT ${batchSize} tabs in ${targetSide} window`,
    );
    console.log(`  👉 Type 'r' + [ENTER] : Re-open current batch`);
    console.log(`  👉 Type 'p' + [ENTER] : Go BACK to previous batch`);
    console.log(`  👉 Type 'q' + [ENTER] : Save progress & Quit\n`);

    const answer = await askQuestion("Your choice: ");

    if (answer.toLowerCase() === "q") {
      saveProgress(currentIndex);
      console.log(
        `\n💾 Progress saved at query #${currentIndex + 1}. You can resume anytime! Goodbye.`,
      );
      break;
    } else if (answer.toLowerCase() === "r") {
      continue;
    } else if (answer.toLowerCase() === "p") {
      currentIndex = Math.max(0, currentIndex - batchSize);
      saveProgress(currentIndex);
      continue;
    } else {
      // Default: Enter pressed -> proceed to next batch in right window
      currentIndex = end;
      saveProgress(currentIndex);
    }
  }

  if (currentIndex >= queries.length) {
    console.log(
      "\n🎉 ALL QUERIES COMPLETED! You have reviewed all search terms.",
    );
    if (fs.existsSync(progressFile)) {
      fs.unlinkSync(progressFile);
    }
  }
}

if (require.main === module) {
  main().catch((err) => console.error("Error:", err));
}

module.exports = {
  parseCliArgs,
  prepareQueries,
  shouldResumeProgress,
};
