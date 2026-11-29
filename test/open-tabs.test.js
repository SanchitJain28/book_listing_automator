const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isAutomatedChromeCommand,
  parsePersonalChromePids,
  selectTargetWindow,
  buildOpenTabJxa,
} = require("../utils/chromeTabs");

test("isAutomatedChromeCommand detects Playwright/scraper Chrome instances", () => {
  assert.equal(
    isAutomatedChromeCommand("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
    false,
  );
  assert.equal(
    isAutomatedChromeCommand(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --disable-blink-features=AutomationControlled --user-data-dir=/Users/sanchitjain/vscode_files/book_listing_automator/profiles/google-unused --remote-debugging-pipe about:blank",
    ),
    true,
  );
  assert.equal(
    isAutomatedChromeCommand(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless --user-data-dir=/var/folders/7q/abc/T/playwright_chromiumdev_profile-z6t2EH",
    ),
    true,
  );
  assert.equal(
    isAutomatedChromeCommand(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --enable-automation --remote-debugging-port=9222",
    ),
    true,
  );
});

test("parsePersonalChromePids excludes helpers and automated Chrome PIDs", () => {
  const samplePs = [
    "83221 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "83225 /Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Helpers/Google Chrome Helper.app/Contents/MacOS/Google Chrome Helper",
    "94708 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome --remote-debugging-pipe --user-data-dir=/Users/sanchitjain/vscode_files/book_listing_automator/profiles/google-unused about:blank",
    "99001 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome --profile-directory=Default",
  ].join("\n");

  assert.deepEqual(parsePersonalChromePids(samplePs), [83221, 99001]);
});

test("selectTargetWindow picks rightmost visible window and breaks ties by lowest index", () => {
  const windows = [
    { id: "1", index: 1, visible: true, minimized: false, bounds: { x: 0, y: 38, width: 496, height: 825 } },
    { id: "2", index: 5, visible: true, minimized: false, bounds: { x: 496, y: 38, width: 974, height: 825 } },
    { id: "3", index: 2, visible: true, minimized: false, bounds: { x: 496, y: 38, width: 974, height: 825 } },
    { id: "4", index: 1, visible: true, minimized: true, bounds: { x: 900, y: 38, width: 500, height: 825 } },
  ];

  assert.equal(selectTargetWindow(windows, "right").id, "3");
  assert.equal(selectTargetWindow(windows, "left").id, "1");
});

const {
  parseCliArgs,
  prepareQueries,
  shouldResumeProgress,
} = require("../scripts/open-tabs");

test("buildOpenTabJxa targets exact Chrome PID instead of application name", () => {
  const jxa = buildOpenTabJxa(83221, "https://www.google.com/search?q=9780194602082", "right");
  assert.match(jxa, /Application\(83221\)/);
  assert.doesNotMatch(jxa, /Application\("Google Chrome"\)/);
});

test("parseCliArgs and prepareQueries support --reverse order", () => {
  const parsed = parseCliArgs([
    "manual-search-queries/input-11.txt",
    "--batch=50",
    "--reverse",
  ]);
  assert.equal(parsed.isReverse, true);
  assert.equal(parsed.batchSize, 50);

  const raw = "1\n2\n3\n4\n5\n";
  assert.deepEqual(prepareQueries(raw, false), ["1", "2", "3", "4", "5"]);
  assert.deepEqual(prepareQueries(raw, true), ["5", "4", "3", "2", "1"]);
});

test("shouldResumeProgress only resumes matching file and direction", () => {
  const file = "/tmp/input-11.txt";
  assert.equal(shouldResumeProgress({ inputFile: file, isReverse: true, currentIndex: 50 }, file, true), true);
  assert.equal(shouldResumeProgress({ inputFile: file, isReverse: false, currentIndex: 50 }, file, true), false);
  assert.equal(shouldResumeProgress({ inputFile: file, currentIndex: 50 }, file, true), false);
  assert.equal(shouldResumeProgress({ inputFile: file, currentIndex: 50 }, file, false), true);
});
