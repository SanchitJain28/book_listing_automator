const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildGoogleHomeUrl,
  buildGoogleSearchUrl,
  performGoogleSearch,
  generateBezierPath,
  generateScrollSteps,
  pickRandomHoverIndices,
  smoothScrollBy,
  moveMouseNaturally,
  clickLocatorNaturally,
  browseResultsNaturally,
  getGoogleContextOptions,
  getGoogleLaunchArgs,
  isGoogleBlocked,
  extractMetaRefresh,
  DEFAULT_GOOGLE_DELAY_MIN_MS,
  DEFAULT_GOOGLE_DELAY_MAX_MS,
} = require("../utils/googleBrowser");
const {
  resolveGoogleUrl,
  normalizeUrl,
  searchGoogleLinksForIsbn,
  parseCliFlags,
  resolveOutputPath,
  resolveStartIndex,
} = require("../scrapers/google-links/google-links-isbn");
const {
  isBlockedUrl,
  isBlockedCite,
  isAcademicOrGovHost,
} = require("../scrapers/google-links/urlFilter");
const {
  computeDefaultOutputPath,
  buildScraperArgs,
} = require("../scripts/google-links-runner");
const fs = require("node:fs");
const path = require("node:path");

test("buildGoogleSearchUrl pins hl=en and gl=in by default", () => {
  assert.equal(
    buildGoogleSearchUrl("9780143127741"),
    "https://www.google.com/search?q=9780143127741&hl=en&gl=in",
  );
  assert.equal(
    buildGoogleSearchUrl("9780143127741", { hl: "en", gl: "us", pws: 0 }),
    "https://www.google.com/search?q=9780143127741&hl=en&gl=us&pws=0",
  );
});

test("getGoogleContextOptions matches India Chrome Incognito defaults", () => {
  const opts = getGoogleContextOptions();
  assert.equal(opts.locale, "en-IN");
  assert.equal(opts.timezoneId, "Asia/Kolkata");
  assert.deepEqual(opts.viewport, { width: 1366, height: 768 });
  assert.equal(DEFAULT_GOOGLE_DELAY_MIN_MS, 6000);
  assert.equal(DEFAULT_GOOGLE_DELAY_MAX_MS, 11000);
  assert.equal(buildGoogleHomeUrl(), "https://www.google.com/?hl=en&gl=in");
  const args = getGoogleLaunchArgs();
  assert.ok(args.includes("--disable-blink-features=AutomationControlled"));
  assert.ok(args.includes("--no-sandbox"));
  assert.ok(args.includes("--disable-setuid-sandbox"));
  assert.ok(args.includes("--disable-dev-shm-usage"));
});

test("performGoogleSearch opens Google homepage first, types query, and presses Enter", async () => {
  const events = [];
  let currentUrl = "about:blank";
  const page = {
    url: () => currentUrl,
    goto: async (url) => {
      events.push(["goto", url]);
      currentUrl = url;
      return { status: () => 200 };
    },
    waitForTimeout: async () => {},
    waitForNavigation: async () => {
      currentUrl = "https://www.google.com/search?q=9780143127741&hl=en&gl=in";
      return { status: () => 200 };
    },
    waitForURL: async () => {},
    locator: (selector) => ({
      first: () => ({
        isVisible: async () => false,
        waitFor: async () => {
          assert.match(selector, /name="q"/);
        },
        click: async () => events.push(["click", selector]),
        pressSequentially: async (text) => events.push(["type", text]),
      }),
    }),
    keyboard: {
      press: async (key) => events.push(["press", key]),
    },
  };

  await performGoogleSearch(page, "9780143127741");
  assert.deepEqual(events[0], ["goto", "https://www.google.com/?hl=en&gl=in"]);
  assert.ok(events.some(([op, val]) => op === "type" && val === "9780143127741"));
  assert.ok(events.some(([op, val]) => op === "press" && val === "Enter"));
});

test("generateBezierPath, clickLocatorNaturally, and browseResultsNaturally produce smooth curved mouse actions", async () => {
  const pathPoints = generateBezierPath({ x: 100, y: 120 }, { x: 640, y: 420 });
  assert.ok(pathPoints.length >= 14, `Expected >=14 curved points, got ${pathPoints.length}`);
  const last = pathPoints[pathPoints.length - 1];
  assert.ok(Math.abs(last.x - 640) <= 2 && Math.abs(last.y - 420) <= 2);

  const moves = [];
  const wheels = [];
  let downCount = 0;
  let upCount = 0;
  const page = {
    waitForTimeout: async () => {},
    mouse: {
      move: async (x, y) => moves.push({ x, y }),
      down: async () => { downCount++; },
      up: async () => { upCount++; },
      wheel: async (dx, dy) => wheels.push({ dx, dy }),
    },
  };

  await moveMouseNaturally(page, 400, 300);
  assert.ok(moves.length >= 10);

  const locator = {
    boundingBox: async () => ({ x: 200, y: 200, width: 300, height: 44 }),
  };
  await clickLocatorNaturally(page, locator);
  assert.equal(downCount, 1);
  assert.equal(upCount, 1);
  const clickPt = moves[moves.length - 1];
  assert.ok(clickPt.x >= 200 && clickPt.x <= 500, `Click X ${clickPt.x} out of box`);
  assert.ok(clickPt.y >= 200 && clickPt.y <= 244, `Click Y ${clickPt.y} out of box`);

  const scrollSteps = generateScrollSteps(320);
  assert.ok(scrollSteps.length >= 10, `Expected >=10 smooth scroll ticks, got ${scrollSteps.length}`);
  assert.equal(scrollSteps.reduce((acc, s) => acc + s.dy, 0), 320);
  assert.ok(scrollSteps.every((s) => s.dy > 0 && s.dy < 80));

  const moved = await smoothScrollBy(page, -180);
  assert.equal(moved, -180);

  wheels.length = 0;
  await browseResultsNaturally(page);
  assert.ok(wheels.length >= 20, `Expected smooth multi-tick scrolling, got ${wheels.length}`);
  assert.ok(wheels.some((w) => w.dy > 0) && wheels.some((w) => w.dy < 0));

  // Random hover indices pick distinct valid link indices
  assert.deepEqual(pickRandomHoverIndices(0), []);
  assert.deepEqual(pickRandomHoverIndices(1), [0]);
  const sample = pickRandomHoverIndices(6);
  assert.ok(sample.length >= 1 && sample.length <= 3);
  assert.equal(new Set(sample).size, sample.length);
  assert.ok(sample.every((idx) => idx >= 0 && idx < 6));

  // Should skip scrolling when there is no scrollable overflow
  wheels.length = 0;
  page.evaluate = async (fn, arg) => {
    if (typeof arg === "number") return null;
    return { maxScroll: 0, linkCount: 0, scrollY: 0 };
  };
  await browseResultsNaturally(page);
  assert.equal(wheels.length, 0);

  // Should hover randomly selected links and scroll off-screen links smoothly into view
  moves.length = 0;
  wheels.length = 0;
  let fakeScrollY = 0;
  page.mouse.wheel = async (dx, dy) => {
    wheels.push({ dx, dy });
    fakeScrollY = Math.max(0, fakeScrollY + dy);
  };
  page.evaluate = async (fn, arg) => {
    if (typeof arg === "number") {
      // Simulate 5 links spaced vertically down the page
      const docY = 220 + arg * 240;
      return {
        x: 180,
        y: docY - fakeScrollY,
        width: 420,
        height: 28,
        innerHeight: 768,
        innerWidth: 1366,
        scrollY: fakeScrollY,
      };
    }
    const text = String(fn);
    if (text.includes("scrollHeight")) {
      return { maxScroll: 900, linkCount: 5, scrollY: fakeScrollY };
    }
    return fakeScrollY;
  };
  await browseResultsNaturally(page);
  assert.ok(moves.length >= 14, `Expected curved hover moves onto links, got ${moves.length}`);
  assert.ok(wheels.length >= 10, `Expected smooth scrolling, got ${wheels.length}`);
});

test("isGoogleBlocked detects /sorry/ URLs, title, unusual traffic, and HTTP 403", () => {
  assert.equal(
    isGoogleBlocked("https://www.google.com/sorry/index?continue=x", "", ""),
    true,
  );
  assert.equal(
    isGoogleBlocked("https://www.google.com/search?q=123", "Sorry...", ""),
    true,
  );
  assert.equal(
    isGoogleBlocked(
      "https://www.google.com/search?q=123",
      "123 - Google Search",
      "<p>Our systems have detected unusual traffic from your computer network</p>",
    ),
    true,
  );
  assert.equal(
    isGoogleBlocked(
      "https://www.google.com/search?q=9780748770052",
      "Error 403 (Forbidden)!!1",
      "<p><b>403.</b> <ins>That’s an error.</ins></p><p>Your client does not have permission to get URL <code>/search?q=9780748770052</code> from this server.</p>",
      200,
    ),
    true,
  );
  assert.equal(
    isGoogleBlocked(
      "https://www.google.com/search?q=9780748770052",
      "",
      "",
      403,
    ),
    true,
  );
  assert.equal(
    isGoogleBlocked(
      "https://www.google.com/search?q=9780143127741&hl=en&gl=in",
      "9780143127741 - Google Search",
      "<div id='search'><a href='https://www.amazon.in/dp/0143127748'><h3>Book</h3></a></div>",
      200,
    ),
    false,
  );
});

test("resolveGoogleUrl decodes /url?q= locally without HTTP call and resolves opaque /goto?", async () => {
  let networkCalls = 0;
  const requestContext = {
    get: async (url) => {
      networkCalls++;
      assert.match(url, /\/goto\?url=opaque/);
      return {
        headers: () => ({
          location: "https://www.bookswagon.com/book/test/9780143127741?utm_source=google",
        }),
      };
    },
  };

  const direct = await resolveGoogleUrl(
    requestContext,
    "https://www.google.com/url?q=https%3A%2F%2Fwww.amazon.in%2Fdp%2F0143127748%3Fsrsltid%3Dabc&sa=U",
  );
  assert.equal(direct, "https://www.amazon.in/dp/0143127748?language=en_IN");
  assert.equal(networkCalls, 0);

  const redirected = await resolveGoogleUrl(requestContext, "/goto?url=opaque");
  assert.equal(redirected, "https://www.bookswagon.com/book/test/9780143127741");
  assert.equal(networkCalls, 1);

  let refreshCalls = 0;
  let sleptMs = 0;
  const refreshRequestContext = {
    get: async (url) => {
      refreshCalls++;
      if (refreshCalls === 1) {
        return {
          status: () => 200,
          headers: () => ({}),
          text: async () =>
            '<head><meta content="4;url=/goto?url=refreshedToken" http-equiv="refresh"></head>',
        };
      }
      assert.equal(url, "https://www.google.com/goto?url=refreshedToken");
      return {
        status: () => 302,
        headers: () => ({
          location: "https://www.sapnaonline.com/books/test-9780143127741",
        }),
      };
    },
  };
  const refreshed = await resolveGoogleUrl(
    refreshRequestContext,
    "https://www.google.com/goto?url=throttledToken",
    { sleep: async (ms) => { sleptMs = ms; } },
  );
  assert.equal(refreshed, "https://www.sapnaonline.com/books/test-9780143127741");
  assert.equal(refreshCalls, 2);
  assert.equal(sleptMs, 4250);

  const parsedRefresh = extractMetaRefresh(
    '<meta content="4;url=/goto?url=abc&amp;gsessionid=xyz" http-equiv="refresh">',
  );
  assert.deepEqual(parsedRefresh, {
    delaySec: 4,
    nextUrl: "/goto?url=abc&gsessionid=xyz",
  });
});

test("searchGoogleLinksForIsbn visits hl=en&gl=in, extracts organic + panel links, and detects /sorry/", async () => {
  let visitedUrl = null;
  const page = {
    goto: async (url) => {
      visitedUrl = url;
    },
    url: () => visitedUrl,
    title: async () => "9780143127741 - Google Search",
    content: async () => "<div id='search'></div>",
    waitForFunction: async () => {},
    evaluate: async () => ({
      orderedHrefs: [
        "https://www.amazon.in/dp/0143127748?srsltid=123",
        "https://www.google.com/url?q=https%3A%2F%2Fwww.flipkart.com%2Fbook%2Fp%2F123",
        "https://www.google.com/search?q=related",
      ],
      organicEntries: [
        {
          title: "Book on Amazon India",
          rawUrl: "https://www.amazon.in/dp/0143127748?srsltid=123",
        },
      ],
    }),
    context: () => ({ request: { get: async () => ({ headers: () => ({}) }) } }),
  };

  const res = await searchGoogleLinksForIsbn(page, "9780143127741");
  assert.equal(
    visitedUrl,
    "https://www.google.com/search?q=9780143127741&hl=en&gl=in",
  );
  assert.deepEqual(res.links, [
    "https://www.amazon.in/dp/0143127748?language=en_IN",
    "https://www.flipkart.com/book/p/123",
  ]);
  assert.deepEqual(res.organicLinks, [
    {
      rank: 1,
      title: "Book on Amazon India",
      url: "https://www.amazon.in/dp/0143127748?language=en_IN",
    },
  ]);
  assert.deepEqual(res.blockedLinks, []);

  const blockedPage = {
    goto: async () => {},
    url: () => "https://www.google.com/sorry/index",
    title: async () => "Sorry...",
    content: async () => "<h1>Unusual traffic</h1>",
  };
  await assert.rejects(
    () => searchGoogleLinksForIsbn(blockedPage, "9780143127741"),
    (err) =>
      /Google CAPTCHA \/ Rate-Limit detected/.test(err.message) &&
      err.code === "GOOGLE_BLOCKED",
  );
});

test("searchGoogleLinksForIsbn detects HTTP 403 Forbidden and marks hardBlock", async () => {
  const forbiddenPage = {
    goto: async () => ({ status: () => 403 }),
    url: () => "https://www.google.com/search?q=9780748770052&hl=en&gl=in",
    title: async () => "Error 403 (Forbidden)!!1",
    content: async () =>
      "<p><b>403.</b> That’s an error. Your client does not have permission to get URL /search from this server.</p>",
  };
  await assert.rejects(
    () => searchGoogleLinksForIsbn(forbiddenPage, "9780748770052"),
    (err) =>
      /Google HTTP 403 Forbidden/.test(err.message) &&
      err.code === "GOOGLE_BLOCKED" &&
      err.hardBlock === true,
  );
});

test("parseCliFlags defaults to Chrome channel, gl=in, hl=en, 6-11s delay, and periodic breaks", () => {
  const defaults = parseCliFlags(["input.txt"]);
  assert.equal(defaults.channel, "chrome");
  assert.equal(defaults.gl, "in");
  assert.equal(defaults.hl, "en");
  assert.equal(defaults.delayMin, 6000);
  assert.equal(defaults.delayMax, 11000);
  assert.equal(defaults.breakEvery, 35);
  assert.equal(defaults.breakMin, 60000);
  assert.equal(defaults.breakMax, 120000);
  assert.equal(defaults.freshContext, false);
  assert.equal(defaults.debug, false);
  assert.equal(defaults.profileDir, null);
  assert.equal(defaults.startLine, 1);
  assert.equal(defaults.hasStartLine, false);
  assert.equal(defaults.limit, null);
  assert.equal(defaults.nonInteractive, false);
  assert.equal(defaults.vpsTag, null);

  const custom = parseCliFlags([
    "input.txt",
    "--chromium",
    "--fresh-context",
    "--debug",
    "--login",
    "--no-resume",
    "--start-line",
    "51",
    "--limit",
    "35",
    "--non-interactive",
    "--profile",
    "profiles/google-test",
    "--vps-tag",
    "VPS-6",
    "--delay-min",
    "7000",
    "--delay-max",
    "12000",
    "--gl=uk",
  ]);
  assert.equal(custom.limit, 35);
  assert.equal(custom.nonInteractive, true);
  assert.equal(custom.vpsTag, "VPS-6");
  assert.equal(
    resolveOutputPath(custom, "/tmp/output/google-links/manual-search-queries-input-10.json"),
    "/tmp/output/google-links/VPS-6-manual-search-queries-input-10.json",
  );
  assert.equal(custom.channel, null);
  assert.equal(custom.freshContext, true);
  assert.equal(custom.debug, true);
  assert.equal(custom.loginFirst, true);
  assert.equal(custom.noResume, true);
  assert.equal(custom.startLine, 51);
  assert.equal(custom.hasStartLine, true);

  // Explicit --start-line 10 must always start at index 9 (line 10), even if output already has saved rows
  const tmpFile = path.join(require("node:os").tmpdir(), `glinks-start-${Date.now()}.json`);
  try {
    fs.writeFileSync(tmpFile, Array.from({ length: 11 }, (_, i) => JSON.stringify({ searched_isbn: `isbn-${i}` })).join("\n") + "\n");
    const items = Array.from({ length: 100 }, (_, i) => ({ searched_isbn: `isbn-${i}` }));
    assert.equal(resolveStartIndex(parseCliFlags(["input.txt", "--start-line", "10"]), tmpFile, items), 9);
    assert.equal(resolveStartIndex(parseCliFlags(["input.txt"]), tmpFile, items), 11);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
  assert.ok(custom.profileDir.endsWith("profiles/google-test"));
  assert.equal(custom.delayMin, 7000);
  assert.equal(custom.delayMax, 12000);
  assert.equal(custom.gl, "uk");
});

test("normalizeUrl strips tracking params and forces English on Amazon URLs", () => {
  assert.equal(
    normalizeUrl(
      "https://www.amazon.in/-/hi/dp/0143127748/?utm_source=x&srsltid=y#top",
    ),
    "https://www.amazon.in/dp/0143127748?language=en_IN",
  );
  assert.equal(
    normalizeUrl(
      "https://www.amazon.com/-/zh/dp/0321898168?language=zh_CN&ref_=abc",
    ),
    "https://www.amazon.com/dp/0321898168?language=en_US",
  );
  assert.equal(
    normalizeUrl("https://www.amazon.co.uk/-/es/dp/0143127748"),
    "https://www.amazon.co.uk/dp/0143127748?language=en_GB",
  );
  assert.equal(
    normalizeUrl("https://www.amazon.ca/-/fr/dp/9389996228"),
    "https://www.amazon.ca/dp/9389996228?language=en_CA",
  );
});

test("every blocked URL in NOTES.md, .edu/.gov, and college/university domains are excluded", () => {
  const notesPath = path.join(__dirname, "../scrapers/google-links/NOTES.md");
  const notes = fs.readFileSync(notesPath, "utf8");
  const blockedSection = notes.split("## Problems")[0];
  const urls = blockedSection.match(/https?:\/\/\S+/g) || [];
  assert.ok(urls.length >= 90, `Expected >=90 blocked URLs in NOTES.md, got ${urls.length}`);
  for (const url of urls) {
    assert.equal(isBlockedUrl(url), true, `Expected NOTES.md URL to be blocked: ${url}`);
  }

  // Subdomain, .edu, .gov & college/university checks
  assert.equal(isBlockedUrl("https://ia601604.us.archive.org/book.pdf"), true);
  assert.equal(isBlockedUrl("https://india.desertcart.com/products/123"), true);
  assert.equal(isBlockedUrl("https://randomcollege.ecampus.com/book/123"), true);
  assert.equal(isBlockedUrl("https://annas-archive.org/md5/12345"), true);
  assert.equal(isBlockedUrl("https://www.coupang.com/vp/products/123"), true);
  assert.equal(isAcademicOrGovHost("searchworks.stanford.edu"), true);
  assert.equal(isAcademicOrGovHost("researchers.une.edu.au"), true);
  assert.equal(isAcademicOrGovHost("library.ox.ac.uk"), true);
  assert.equal(isAcademicOrGovHost("opac.ssus.ac.in"), true);
  assert.equal(isAcademicOrGovHost("efind.ump.edu.my"), true);
  assert.equal(isAcademicOrGovHost("ndl.gov.in"), true);
  assert.equal(isAcademicOrGovHost("loc.gov"), true);
  assert.equal(isAcademicOrGovHost("uwwhitewaterbookstore.com"), true);
  assert.equal(isAcademicOrGovHost("campusstore.torontomu.ca"), true);
  assert.equal(isAcademicOrGovHost("www.universitypressbooks.com"), true);
  assert.equal(isBlockedCite("https://booksrun.com › 9780143127741"), true);
  assert.equal(isBlockedCite("https://campusstore.miamioh.edu › book"), true);
  assert.equal(isBlockedCite("https://www.ndl.gov.in › books"), true);

  // Legitimate bookstores must NOT be blocked
  const allowed = [
    "https://www.amazon.com/dp/0143127748",
    "https://www.amazon.in/dp/0143127748",
    "https://www.amazon.co.uk/dp/0143127748",
    "https://www.flipkart.com/book/p/123",
    "https://www.abebooks.com/9780143127741/plp",
    "https://www.abebooks.co.uk/9780143127741/plp",
    "https://www.bookswagon.com/book/test/9780143127741",
    "https://www.sapnaonline.com/books/test",
    "https://www.bookchor.com/book/9780143127741",
    "https://www.ompublications.in/product/books/OM51675",
    "https://www.ibpbooks.in/test/p/53209",
    "https://www.nphindia.com/book/9789389996364/test",
    "https://www.ebay.com/itm/286994406770",
    "https://www.walmart.com/ip/12345",
    "https://www.worldofbooks.com/en-gb/books/123",
    "https://www.atlanticbooks.com/book/123",
    "https://www.mypustak.com/product/123",
    "https://www.bestbookmart.com/product/123",
    "https://www.vedamsbooks.com/books/123",
  ];
  for (const url of allowed) {
    assert.equal(isBlockedUrl(url), false, `Expected bookstore URL to be allowed: ${url}`);
  }
});

test("searchGoogleLinksForIsbn skips resolving /goto? for visibly blocked citations", async () => {
  let gotoCalls = 0;
  const page = {
    goto: async () => {},
    url: () => "https://www.google.com/search?q=9780143127741&hl=en&gl=in",
    title: async () => "9780143127741 - Google Search",
    content: async () => "<div id='search'></div>",
    waitForFunction: async () => {},
    evaluate: async () => ({
      orderedHrefs: [
        "https://www.google.com/goto?url=blockedToken",
        "https://www.google.com/goto?url=allowedToken",
      ],
      organicEntries: [
        {
          title: "BooksRun Result",
          cite: "https://booksrun.com › 9780143127741",
          rawUrl: "https://www.google.com/goto?url=blockedToken",
        },
        {
          title: "AbeBooks Result",
          cite: "https://www.abebooks.com › 9780143127741",
          rawUrl: "https://www.google.com/goto?url=allowedToken",
        },
      ],
    }),
    context: () => ({
      request: {
        get: async (url) => {
          gotoCalls++;
          assert.match(url, /allowedToken/);
          return {
            status: () => 302,
            headers: () => ({
              location: "https://www.abebooks.com/9780143127741/book/plp",
            }),
          };
        },
      },
    }),
  };

  const res = await searchGoogleLinksForIsbn(page, "9780143127741");
  assert.equal(gotoCalls, 1);
  assert.deepEqual(res.links, ["https://www.abebooks.com/9780143127741/book/plp"]);
  assert.equal(res.unresolvedOrganic.length, 0);
  assert.deepEqual(res.blockedLinks, [
    {
      rank: 1,
      domain: "booksrun.com",
      title: "BooksRun Result",
      url: "https://booksrun.com",
      cite: "https://booksrun.com › 9780143127741",
    },
  ]);
});

test("google-links-runner computes mirrored output paths and builds all CLI flags cleanly", () => {
  assert.equal(
    computeDefaultOutputPath("input-data/google-links/2026-11-24/isbns/input-test1.txt"),
    "output/google-links/2026-11-24/isbns/input-test1.json",
  );
  assert.equal(
    computeDefaultOutputPath("manual-search-queries/input-9.txt"),
    "output/google-links/input-9.json",
  );

  const args = buildScraperArgs({
    inputPath: "input-data/google-links/2026-11-24/isbns/input-test1.txt",
    outputPath: "output/google-links/2026-11-24/isbns/input-test1.json",
    profilePath: "profiles/google-unused",
    debug: true,
    startLine: 51,
    noResume: true,
    loginFirst: true,
    screenshotDir: "debug/shots",
    gl: "uk",
  });
  assert.deepEqual(args, [
    "scrapers/google-links/google-links-isbn.js",
    "input-data/google-links/2026-11-24/isbns/input-test1.txt",
    "--output",
    "output/google-links/2026-11-24/isbns/input-test1.json",
    "--profile",
    "profiles/google-unused",
    "--login",
    "--debug",
    "--start-line",
    "51",
    "--no-resume",
    "--gl",
    "uk",
    "--screenshot-dir",
    "debug/shots",
  ]);
});
