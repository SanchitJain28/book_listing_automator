#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { spawn, execSync } = require("child_process");
const {
  DEFAULT_GOOGLE_HL,
  DEFAULT_GOOGLE_GL,
  DEFAULT_GOOGLE_DELAY_MIN_MS,
  DEFAULT_GOOGLE_DELAY_MAX_MS,
} = require("../utils/googleBrowser");

const WORKSPACE_ROOT = path.resolve(__dirname, "..");
const SCRAPER_REL = "scrapers/google-links/google-links-isbn.js";
const WATCHER_REL = "utils/watcher.js";

function formatDateLabel(name) {
  const match = name.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return name;
  const year = match[1];
  const monthIdx = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const month = months[monthIdx];
  if (!month) return name;
  let suffix = "th";
  if (day % 10 === 1 && day !== 11) suffix = "st";
  else if (day % 10 === 2 && day !== 12) suffix = "nd";
  else if (day % 10 === 3 && day !== 13) suffix = "rd";
  return `${day}${suffix} ${month} ${year}`;
}

function computeDefaultOutputPath(inputRelOrAbs, workspaceRoot = WORKSPACE_ROOT) {
  const absoluteInput = path.resolve(workspaceRoot, inputRelOrAbs);
  const inputDataRoot = path.join(workspaceRoot, "input-data");
  const relToInputData = path.relative(inputDataRoot, absoluteInput);

  if (!relToInputData.startsWith("..") && !path.isAbsolute(relToInputData)) {
    const parsed = path.parse(relToInputData);
    return path.join("output", parsed.dir, `${parsed.name}.json`);
  }

  const parsed = path.parse(absoluteInput);
  return path.join("output", "google-links", `${parsed.name}.json`);
}

function countInputItems(filePath) {
  try {
    const lines = fs
      .readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.filter(
      (l) => l.toLowerCase() !== "isbn" && l.toLowerCase() !== "search_term",
    ).length;
  } catch {
    return 0;
  }
}

function countSavedOutputLines(filePath) {
  try {
    if (!fs.existsSync(filePath)) return 0;
    return fs
      .readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .filter((l) => l.trim()).length;
  } catch {
    return 0;
  }
}

function discoverGoogleProfiles(workspaceRoot = WORKSPACE_ROOT) {
  const profilesRoot = path.join(workspaceRoot, "profiles");
  if (!fs.existsSync(profilesRoot)) return [];
  const entries = fs
    .readdirSync(profilesRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => ({
      name: d.name,
      relPath: path.join("profiles", d.name),
      isGoogleNamed: /google/i.test(d.name),
    }))
    .filter((p) => p.isGoogleNamed);

  entries.sort((a, b) => {
    if (a.name === "google-unused") return -1;
    if (b.name === "google-unused") return 1;
    return a.name.localeCompare(b.name);
  });
  return entries;
}

function buildScraperArgs({
  inputPath,
  outputPath = null,
  profilePath = null,
  loginFirst = false,
  debug = false,
  headless = false,
  useChromium = false,
  freshContext = false,
  startLine = 1,
  noResume = false,
  delayMin = DEFAULT_GOOGLE_DELAY_MIN_MS,
  delayMax = DEFAULT_GOOGLE_DELAY_MAX_MS,
  hl = DEFAULT_GOOGLE_HL,
  gl = DEFAULT_GOOGLE_GL,
  screenshotDir = null,
}) {
  const args = [SCRAPER_REL, inputPath];
  if (outputPath) args.push("--output", outputPath);
  if (profilePath) args.push("--profile", profilePath);
  if (loginFirst && profilePath) args.push("--login");
  if (debug) args.push("--debug");
  else if (headless) args.push("--headless");
  if (useChromium) args.push("--chromium");
  if (freshContext && !profilePath) args.push("--fresh-context");
  if (Number.isInteger(startLine) && startLine > 1) {
    args.push("--start-line", String(startLine));
  }
  if (noResume) args.push("--no-resume");
  if (delayMin !== DEFAULT_GOOGLE_DELAY_MIN_MS) {
    args.push("--delay-min", String(delayMin));
  }
  if (delayMax !== DEFAULT_GOOGLE_DELAY_MAX_MS) {
    args.push("--delay-max", String(delayMax));
  }
  if (hl && hl !== DEFAULT_GOOGLE_HL) args.push("--hl", hl);
  if (gl && gl !== DEFAULT_GOOGLE_GL) args.push("--gl", gl);
  if (screenshotDir) args.push("--screenshot-dir", screenshotDir);
  return args;
}

function shellQuote(arg) {
  return /[^a-zA-Z0-9_./:=+-]/.test(arg)
    ? `'${String(arg).replace(/'/g, "'\\''")}'`
    : String(arg);
}

async function runInteractive() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const ask = (query) => new Promise((resolve) => rl.question(query, resolve));

  const folderPrompts = [
    "Select Date or Folder",
    "Select Subfolder or File",
    "Select File",
  ];

  async function navigateAndSelectFile(currentPath, depth = -1) {
    if (!fs.existsSync(currentPath)) return null;

    let options = [];
    if (depth === -1) {
      const shortcuts = [
        {
          label: "input-data/google-links (Recommended)",
          rel: path.join("input-data", "google-links"),
        },
        { label: "input-data", rel: "input-data" },
        { label: "input-data/manual-search-queries", rel: path.join("input-data", "manual-search-queries") },
        { label: "output/google-links", rel: path.join("output", "google-links") },
      ];
      for (const s of shortcuts) {
        const full = path.join(WORKSPACE_ROOT, s.rel);
        if (fs.existsSync(full)) {
          options.push({ name: s.label, path: full, type: "dir" });
        }
      }
    } else {
      const entries = fs
        .readdirSync(currentPath)
        .filter((f) => !f.startsWith(".") && f !== "node_modules" && f !== "export");
      const dirs = [];
      const files = [];
      for (const item of entries) {
        if (item === "config.json" || item === ".DS_Store") continue;
        const fullPath = path.join(currentPath, item);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          dirs.push({ name: item, path: fullPath, type: "dir" });
        } else if ([".txt", ".json", ".jsonl"].includes(path.extname(item).toLowerCase())) {
          files.push({ name: item, path: fullPath, type: "file" });
        }
      }
      dirs.sort((a, b) => b.name.localeCompare(a.name));
      files.sort((a, b) => a.name.localeCompare(b.name));
      options = [...dirs, ...files];
    }

    if (options.length === 0) {
      console.log("⚠️  No matching files or folders here.");
      return depth > -1
        ? navigateAndSelectFile(path.dirname(currentPath), depth - 1)
        : null;
    }

    const promptTitle =
      depth === -1
        ? "Select Input Source"
        : folderPrompts[Math.min(depth, folderPrompts.length - 1)];
    const displayDir =
      depth === -1 ? "root" : path.relative(WORKSPACE_ROOT, currentPath) || "root";

    console.log(`\n📂 ${promptTitle} (in ${displayDir}):`);
    options.forEach((opt, idx) => {
      const icon = opt.type === "dir" ? "📁" : "📄";
      const label = depth === -1 ? opt.name : formatDateLabel(opt.name);
      console.log(`  [${idx + 1}] ${icon} ${label}`);
    });
    if (depth > -1) {
      console.log(`  [0] 🔙 Go Back`);
    }

    while (true) {
      const raw = (await ask("\n👉 Enter your choice (or paste file path): ")).trim();
      if (!raw) continue;
      if (depth > -1 && raw === "0") {
        return navigateAndSelectFile(path.dirname(currentPath), depth - 1);
      }
      const num = parseInt(raw, 10);
      if (!isNaN(num) && String(num) === raw && num >= 1 && num <= options.length) {
        const picked = options[num - 1];
        if (picked.type === "dir") {
          return navigateAndSelectFile(picked.path, depth + 1);
        }
        return picked.path;
      }
      const maybePath = path.resolve(WORKSPACE_ROOT, raw);
      if (fs.existsSync(maybePath) && fs.statSync(maybePath).isFile()) {
        return maybePath;
      }
      console.log("❌ Invalid choice or file path, try again.");
    }
  }

  console.log("\n══════════════════════════════════════════════════════════");
  console.log("🔍 Google Links Scraper Runner");
  console.log("══════════════════════════════════════════════════════════");

  // 1. Input file (CLI arg optional shortcut)
  let selectedFullPath = null;
  const cliInput = process.argv[2];
  if (cliInput && !cliInput.startsWith("--")) {
    const resolved = path.resolve(process.cwd(), cliInput);
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      selectedFullPath = resolved;
      console.log(`\n📄 Using input from CLI: ${path.relative(WORKSPACE_ROOT, resolved)}`);
    } else {
      console.log(`⚠️  CLI input not found (${cliInput}); opening file browser.`);
    }
  }

  if (!selectedFullPath) {
    selectedFullPath = await navigateAndSelectFile(WORKSPACE_ROOT, -1);
  }
  if (!selectedFullPath) {
    console.log("❌ File selection cancelled. Exiting.");
    rl.close();
    process.exit(1);
  }

  const inputRel = path.relative(WORKSPACE_ROOT, selectedFullPath);
  const totalInputs = countInputItems(selectedFullPath);
  console.log(`   ✅ Selected: ${inputRel} (${totalInputs.toLocaleString()} ISBNs)`);

  // 2. Output file path
  const defaultOutRel = computeDefaultOutputPath(selectedFullPath, WORKSPACE_ROOT);
  const outAns = (
    await ask(`\n💾 Output file [default: ${defaultOutRel}]: `)
  ).trim();
  const outputRel = outAns
    ? path.relative(WORKSPACE_ROOT, path.resolve(WORKSPACE_ROOT, outAns))
    : defaultOutRel;
  const outputAbs = path.resolve(WORKSPACE_ROOT, outputRel);
  const existingRows = countSavedOutputLines(outputAbs);

  // 3. Start line & resume
  const startLineAns = (
    await ask(`\n🔢 Start from line number (1-based) [default: 1]: `)
  ).trim();
  const parsedStart = parseInt(startLineAns, 10);
  const startLine = Number.isFinite(parsedStart) && parsedStart >= 1 ? parsedStart : 1;

  let noResume = false;
  if (existingRows > 0) {
    console.log(
      `\n📌 Existing output found: ${outputRel} (${existingRows.toLocaleString()} saved records)`,
    );
    const resumeAns = (
      await ask("   Resume from saved progress? (Y/n — 'n' overwrites with --no-resume): ")
    ).trim().toLowerCase();
    noResume = resumeAns === "n";
  }

  // 4. Profile / browser session mode
  const profiles = discoverGoogleProfiles(WORKSPACE_ROOT);
  console.log("\n👤 Browser Session / Profile:");
  const sessionChoices = [];
  profiles.forEach((p) => {
    sessionChoices.push({
      label: `Use Chrome profile: ${p.relPath}${p.name === "google-unused" ? " ⭐" : ""}`,
      type: "profile",
      profilePath: p.relPath,
    });
  });
  sessionChoices.push({
    label: "Use / create custom profile folder",
    type: "custom-profile",
  });
  sessionChoices.push({
    label: "Clean Incognito Chrome (no login, shared session)",
    type: "incognito",
  });
  sessionChoices.push({
    label: "Clean Incognito Chrome (fresh context per ISBN)",
    type: "fresh-incognito",
  });

  sessionChoices.forEach((opt, idx) => {
    console.log(`  [${idx + 1}] ${opt.label}`);
  });

  let profilePath = null;
  let freshContext = false;
  let loginFirst = false;

  const sessionAns = (
    await ask(`\n👉 Select session mode [default: 1]: `)
  ).trim();
  const sessionIdx = sessionAns === "" ? 0 : parseInt(sessionAns, 10) - 1;
  const pickedSession =
    sessionChoices[sessionIdx >= 0 && sessionIdx < sessionChoices.length ? sessionIdx : 0];

  if (pickedSession.type === "profile") {
    profilePath = pickedSession.profilePath;
  } else if (pickedSession.type === "custom-profile") {
    const customDir = (
      await ask("   Enter profile folder path [default: profiles/google-custom]: ")
    ).trim();
    profilePath = customDir || path.join("profiles", "google-custom");
  } else if (pickedSession.type === "fresh-incognito") {
    freshContext = true;
  }

  if (profilePath) {
    const loginAns = (
      await ask("\n🔐 Open Google sign-in page first (--login)? (y/N): ")
    ).trim().toLowerCase();
    loginFirst = loginAns === "y";
  }

  // 5. Run mode (Debug vs Headed Auto vs Headless Auto)
  console.log("\n🎛️  Run Mode:");
  console.log("  [1] 🐛 Debug mode (--debug) — Headed Chrome, step-by-step on [ENTER]");
  console.log("  [2] 🖥️  Headed automatic — Visible Chrome with random delay between ISBNs");
  console.log("  [3] 👻 Headless automatic (--headless) — Hidden browser");

  const modeAns = (await ask("\n👉 Select run mode [default: 1]: ")).trim();
  const modeNum = modeAns === "" ? 1 : parseInt(modeAns, 10);
  const debug = modeNum === 1;
  const headless = modeNum === 3 && !loginFirst;
  if (modeNum === 3 && loginFirst) {
    console.log("   ℹ️  --login requires headed Chrome; switching to headed mode.");
  }

  // 6. Delay between ISBNs (automatic mode only)
  let delayMin = DEFAULT_GOOGLE_DELAY_MIN_MS;
  let delayMax = DEFAULT_GOOGLE_DELAY_MAX_MS;
  if (!debug) {
    const delayAns = (
      await ask(
        `\n⏱️  Delay between ISBNs in ms (min-max) [default: ${delayMin}-${delayMax}]: `,
      )
    ).trim();
    if (delayAns) {
      const parts = delayAns.split(/[-,\s]+/).map((n) => parseInt(n, 10));
      if (Number.isFinite(parts[0]) && parts[0] >= 0) {
        delayMin = parts[0];
        delayMax =
          Number.isFinite(parts[1]) && parts[1] >= delayMin ? parts[1] : delayMin;
      }
    }
  }

  // 7. Advanced options (optional, single prompt to keep UX fast)
  let hl = DEFAULT_GOOGLE_HL;
  let gl = DEFAULT_GOOGLE_GL;
  let useChromium = false;
  let screenshotDir = null;

  const advAns = (
    await ask(
      "\n⚙️  Configure advanced options (hl/gl, Chromium fallback, screenshots)? (y/N): ",
    )
  ).trim().toLowerCase();

  if (advAns === "y") {
    const hlAns = (await ask(`   Language hl [default: ${hl}]: `)).trim();
    if (hlAns) hl = hlAns;
    const glAns = (await ask(`   Country gl [default: ${gl}]: `)).trim();
    if (glAns) gl = glAns;
    const chromAns = (
      await ask("   Force Playwright Chromium instead of real Chrome (--chromium)? (y/N): ")
    ).trim().toLowerCase();
    useChromium = chromAns === "y";
    const shotAns = (
      await ask("   Save full-page screenshots to folder (blank = off): ")
    ).trim();
    if (shotAns) screenshotDir = shotAns;
  }

  // 8. Watcher & background tmux (only when non-interactive)
  let useWatcher = false;
  let isBackground = false;

  if (!debug && !loginFirst) {
    const watchAns = (
      await ask("\n🛡️  Wrap with Watcher auto-restart supervisor? (y/N): ")
    ).trim().toLowerCase();
    useWatcher = watchAns === "y";

    const bgAns = (
      await ask("\n🖥️  Run in background using tmux? (y/N): ")
    ).trim().toLowerCase();
    isBackground = bgAns === "y";
  }

  const scraperArgs = buildScraperArgs({
    inputPath: inputRel,
    outputPath: outputRel,
    profilePath,
    loginFirst,
    debug,
    headless,
    useChromium,
    freshContext,
    startLine,
    noResume,
    delayMin,
    delayMax,
    hl,
    gl,
    screenshotDir,
  });

  const fullArgs = useWatcher ? [WATCHER_REL, ...scraperArgs] : scraperArgs;
  const displayCmd = `node ${fullArgs.map(shellQuote).join(" ")}`;

  console.log("\n══════════════════════════════════════════════════════════");
  console.log(`🎯 SCRIPT:       ${SCRAPER_REL}`);
  console.log(`📄 INPUT:        ${inputRel} (${totalInputs.toLocaleString()} ISBNs)`);
  console.log(`💾 OUTPUT:       ${outputRel}${noResume ? " (fresh overwrite)" : existingRows ? ` (resume after ${existingRows})` : ""}`);
  console.log(`🔢 START LINE:   ${startLine}`);
  console.log(`👤 SESSION:      ${profilePath ? `Profile (${profilePath})${loginFirst ? " + --login" : ""}` : freshContext ? "Clean Incognito (fresh per ISBN)" : "Clean Incognito"}`);
  console.log(`🌐 ENGINE:       ${useChromium ? "Playwright Chromium" : "Real Chrome (channel: chrome)"} | hl=${hl} gl=${gl}`);
  console.log(`🎛️  MODE:         ${debug ? "Debug (step-by-step on ENTER)" : headless ? "Headless automatic" : "Headed automatic"}`);
  if (!debug) {
    console.log(`⏱️  DELAY:        ${delayMin}–${delayMax} ms between ISBNs`);
  }
  if (screenshotDir) {
    console.log(`📸 SCREENSHOTS:  ${screenshotDir}`);
  }
  console.log(`🛡️  WATCHER:      ${useWatcher ? "Enabled" : "Disabled"}`);
  console.log(`🖥️  EXECUTION:    ${isBackground ? "Background (tmux)" : "Foreground terminal"}`);
  console.log("══════════════════════════════════════════════════════════");
  console.log(`\n📋 Command:\n   \x1b[36m${displayCmd}\x1b[0m\n`);

  const confirmAns = (await ask("▶️  Start now? (Y/n): ")).trim().toLowerCase();
  rl.close();

  if (confirmAns === "n") {
    console.log("Cancelled. You can run the command above anytime.");
    return;
  }

  if (isBackground) {
    const sessionName = `glinks_${Math.floor(Math.random() * 10000)}`;
    const tmuxCmd = `tmux new-session -d -s ${sessionName} ${shellQuote(displayCmd)}`;
    try {
      execSync(tmuxCmd, { cwd: WORKSPACE_ROOT });
      console.log(`✅ Started in background tmux session: ${sessionName}`);
      console.log(`\n👀 Attach live:\n   \x1b[36mtmux attach -t ${sessionName}\x1b[0m\n`);
      console.log("(Detach safely anytime with Ctrl+B then D)");
    } catch (err) {
      console.error("❌ Failed to start tmux session:", err.message);
      process.exit(1);
    }
  } else {
    const child = spawn("node", fullArgs, {
      cwd: WORKSPACE_ROOT,
      stdio: "inherit",
    });
    child.on("close", (code) => {
      console.log(`\n✅ Runner finished with exit code ${code}`);
      process.exit(code ?? 0);
    });
  }
}

if (require.main === module) {
  runInteractive().catch((err) => {
    console.error("❌ Runner error:", err);
    process.exit(1);
  });
}

module.exports = {
  formatDateLabel,
  computeDefaultOutputPath,
  discoverGoogleProfiles,
  buildScraperArgs,
  shellQuote,
};
