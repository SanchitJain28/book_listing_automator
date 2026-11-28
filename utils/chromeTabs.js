const { execFileSync } = require("child_process");

const CHROME_BINARY = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const AUTOMATION_COMMAND_MARKERS = [
  "--headless",
  "--remote-debugging-pipe",
  "--remote-debugging-port",
  "--enable-automation",
  "--disable-blink-features=AutomationControlled",
  "playwright_chromiumdev_profile",
];

/**
 * Returns true if a Google Chrome process command line belongs to an automated
 * browser instance (Playwright/Puppeteer/scraper profile) rather than the user's
 * personal Chrome browser.
 */
function isAutomatedChromeCommand(command) {
  if (!command || typeof command !== "string") return false;
  if (AUTOMATION_COMMAND_MARKERS.some((marker) => command.includes(marker))) {
    return true;
  }
  const userDataMatch = command.match(/--user-data-dir=(?:"([^"]+)"|'([^']+)'|(\S+))/);
  if (userDataMatch) {
    const dir = userDataMatch[1] || userDataMatch[2] || userDataMatch[3] || "";
    if (
      dir.includes("/profiles/") ||
      dir.includes("/var/folders/") ||
      dir.startsWith("/tmp/")
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Parses `ps -axo pid=,command=` output and returns PIDs of non-automated
 * main Google Chrome processes.
 */
function parsePersonalChromePids(psOutput) {
  if (!psOutput || typeof psOutput !== "string") return [];
  const pids = [];
  for (const rawLine of psOutput.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^(\d+)\s+(.+)$/);
    if (!match) continue;
    const pid = parseInt(match[1], 10);
    const command = match[2];
    const isMainChrome =
      command === CHROME_BINARY || command.startsWith(`${CHROME_BINARY} `);
    if (!isMainChrome) continue;
    if (isAutomatedChromeCommand(command)) continue;
    pids.push(pid);
  }
  return pids;
}

/**
 * Picks the target window from a list of `{ index, visible, minimized, bounds }`
 * objects: prefers visible non-minimized windows, picks the rightmost (or leftmost)
 * by `bounds.x`, and breaks ties by lowest `index` (most recently focused).
 */
function selectTargetWindow(windows, targetSide = "right") {
  if (!Array.isArray(windows) || windows.length === 0) return null;
  const visible = windows.filter((w) => w.visible !== false && !w.minimized);
  const candidates = visible.length > 0 ? visible : windows;

  let best = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    const win = candidates[i];
    const winX = win.bounds && typeof win.bounds.x === "number" ? win.bounds.x : 0;
    const bestX = best.bounds && typeof best.bounds.x === "number" ? best.bounds.x : 0;
    const isBetterSide = targetSide === "left" ? winX < bestX : winX > bestX;
    const isMoreRecentTie = winX === bestX && (win.index || 9999) < (best.index || 9999);
    if (isBetterSide || isMoreRecentTie) {
      best = win;
    }
  }
  return best;
}

function getWindowSummariesForPid(pid) {
  const script = `
    var app = Application(${pid});
    JSON.stringify(app.windows().map(function (w) {
      return {
        id: w.id(),
        index: w.index(),
        visible: w.visible(),
        minimized: w.minimized(),
        bounds: w.bounds()
      };
    }));
  `;
  const out = execFileSync("osascript", ["-l", "JavaScript", "-e", script], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
  return JSON.parse(out || "[]");
}

/**
 * Finds the PID of the user's running non-automated Google Chrome process.
 * When multiple personal Chrome processes exist, prefers the one with the most
 * recently active visible window (lowest window index).
 */
function findPersonalChromePid() {
  const psOutput = execFileSync("ps", ["-axo", "pid=,command="], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const pids = parsePersonalChromePids(psOutput);
  if (pids.length === 0) return null;
  if (pids.length === 1) return pids[0];

  let bestPid = pids[pids.length - 1];
  let bestIndex = Infinity;
  for (const pid of pids) {
    try {
      const wins = getWindowSummariesForPid(pid);
      const visible = wins.filter((w) => w.visible !== false && !w.minimized);
      const pool = visible.length > 0 ? visible : wins;
      for (const w of pool) {
        if (typeof w.index === "number" && w.index < bestIndex) {
          bestIndex = w.index;
          bestPid = pid;
        }
      }
    } catch (_) {
      // Ignore transient/unscriptable processes
    }
  }
  return bestPid;
}

/**
 * Builds the JXA script that opens `url` in the target Chrome process `pid`
 * on the requested side (`"right"` or `"left"`), breaking ties by lowest
 * window index (most recent window).
 */
function buildOpenTabJxa(pid, url, targetSide = "right") {
  const side = targetSide === "left" ? "left" : "right";
  return `
    var app = Application(${JSON.stringify(pid)});
    var targetUrl = ${JSON.stringify(url)};
    var targetSide = ${JSON.stringify(side)};
    var wins = app.windows();
    if (wins.length === 0) {
      var win = app.Window().make();
      win.activeTab.url = targetUrl;
    } else {
      var visible = [];
      for (var i = 0; i < wins.length; i++) {
        try {
          if (wins[i].visible() && !wins[i].minimized()) {
            visible.push(wins[i]);
          }
        } catch (e) {}
      }
      var pool = visible.length > 0 ? visible : wins;
      var targetWin = pool[0];
      var bestX = targetWin.bounds().x;
      var bestIdx = targetWin.index();
      for (var j = 1; j < pool.length; j++) {
        var w = pool[j];
        var x = w.bounds().x;
        var idx = w.index();
        var betterSide = targetSide === "left" ? (x < bestX) : (x > bestX);
        var moreRecentTie = (x === bestX && idx < bestIdx);
        if (betterSide || moreRecentTie) {
          targetWin = w;
          bestX = x;
          bestIdx = idx;
        }
      }
      var tab = app.Tab({ url: targetUrl });
      targetWin.tabs.push(tab);
    }
  `;
}

/**
 * Opens `url` as a new tab in the user's personal (non-automated) Google Chrome
 * window on `targetSide` (`"right"` or `"left"`). If no personal Chrome is open,
 * launches a fresh non-automated Google Chrome instance with `url`.
 */
function openTabInPersonalChromeWindow(url, targetSide = "right") {
  try {
    const pid = findPersonalChromePid();
    if (!pid) {
      execFileSync("open", ["-na", "Google Chrome", url], { stdio: "pipe" });
      return;
    }
    const jxa = buildOpenTabJxa(pid, url, targetSide);
    execFileSync("osascript", ["-l", "JavaScript", "-e", jxa], { stdio: "pipe" });
  } catch (err) {
    console.error("⚠️ Chrome tab open error:", err.message);
  }
}

module.exports = {
  isAutomatedChromeCommand,
  parsePersonalChromePids,
  selectTargetWindow,
  findPersonalChromePid,
  buildOpenTabJxa,
  openTabInPersonalChromeWindow,
};
