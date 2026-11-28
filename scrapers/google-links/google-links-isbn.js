const { getResumeIndex } = require("../../utils/resume");
const fs = require("fs");
const path = require("path");
const { getRandomDelay } = require("../../utils/browser");
const {
  DEFAULT_GOOGLE_DELAY_MIN_MS,
  DEFAULT_GOOGLE_DELAY_MAX_MS,
  DEFAULT_GOOGLE_BREAK_EVERY,
  DEFAULT_GOOGLE_BREAK_MIN_MS,
  DEFAULT_GOOGLE_BREAK_MAX_MS,
  DEFAULT_GOOGLE_HL,
  DEFAULT_GOOGLE_GL,
  buildGoogleSearchUrl,
  performGoogleSearch,
  browseResultsNaturally,
  installDebugCursor,
  isGoogleBlocked,
  launchGoogleBrowser,
  launchGooglePersistentContext,
  createGoogleContext,
  acceptGoogleConsentIfPresent,
  extractMetaRefresh,
  waitForEnter,
} = require("../../utils/googleBrowser");
const {
  readJsonLines,
  readSearchTerms,
  appendResult,
} = require("../../utils/file");
const { initScraper } = require("../../utils/scraperInit");
const { startSpinner, stopSpinner } = require("../../utils/spinner");
const {
  isBlockedUrl,
  isBlockedCite,
  isSystemIgnoredUrl,
  isSystemIgnoredCite,
  extractHostFromCite,
  forceEnglishAmazonUrl,
} = require("./urlFilter");

// Helper to normalize and strip tracking & fragments from URLs
function normalizeUrl(urlStr) {
  if (!urlStr || typeof urlStr !== "string") return null;
  try {
    // 1. Strip hash fragments (e.g. #:~:text=...)
    let cleanStr = urlStr.split("#")[0].trim();
    try {
      cleanStr = decodeURI(cleanStr);
    } catch (e) {}

    const parsed = new URL(cleanStr);

    // 2. Remove ONLY tracking marketing query params
    const trackingParams = [
      "srsltid",
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "gclid",
      "fbclid",
      "_gl",
      "ref_",
      "ref",
      "source",
    ];

    const rawSearch = parsed.search.replace(/^\?/, "");
    if (rawSearch) {
      const parts = rawSearch.split("&").filter(Boolean);
      const filteredParts = parts.filter((part) => {
        const key = part.split("=")[0].toLowerCase();
        return !trackingParams.includes(key);
      });
      parsed.search =
        filteredParts.length > 0 ? `?${filteredParts.join("&")}` : "";
    }

    // 3. Normalize Amazon language localization subpaths (e.g. /-/zh/, /-/es/, /-/he/) and force English
    forceEnglishAmazonUrl(parsed);

    // 4. Normalize Flipkart language subpaths (e.g. /hi/, /ta/, etc.) and product-reviews -> product page
    if (parsed.hostname.includes("flipkart.com")) {
      parsed.pathname = parsed.pathname.replace(
        /^\/(hi|ta|te|kn|ml|mr|gu|bn|pa)\//i,
        "/",
      );
      if (parsed.pathname.includes("/product-reviews/")) {
        parsed.pathname = parsed.pathname.replace("/product-reviews/", "/p/");
      }
    }

    // 5. Remove trailing slash from pathname (unless root)
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith("/")) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }

    return parsed.toString();
  } catch (e) {
    return urlStr.split("#")[0].trim();
  }
}

async function resolveGoogleUrl(
  requestContext,
  rawUrl,
  { maxRefreshRetries = 2, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {},
) {
  if (!rawUrl || typeof rawUrl !== "string") return null;

  const isGoogleRedirect =
    rawUrl.includes("google.com/goto?") ||
    rawUrl.includes("google.com/url?") ||
    rawUrl.includes("google.co.in/goto?") ||
    rawUrl.includes("google.co.in/url?") ||
    rawUrl.startsWith("/goto?") ||
    rawUrl.startsWith("/url?");

  if (!isGoogleRedirect) {
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      return normalizeUrl(rawUrl);
    }
    return null;
  }

  let currentUrl = rawUrl.startsWith("http")
    ? rawUrl
    : `https://www.google.com${rawUrl}`;

  // Prefer extracting the direct destination from query params before making any network call
  try {
    const parsed = new URL(currentUrl);
    const directDest =
      parsed.searchParams.get("q") || parsed.searchParams.get("url");
    if (
      directDest &&
      (directDest.startsWith("http://") || directDest.startsWith("https://"))
    ) {
      return normalizeUrl(directDest);
    }
  } catch (e) {}

  if (!requestContext || typeof requestContext.get !== "function") {
    return null;
  }

  for (let attempt = 0; attempt <= maxRefreshRetries; attempt++) {
    try {
      const res = await requestContext.get(currentUrl, {
        maxRedirects: 0,
        timeout: 15000,
      });
      const location = res.headers()["location"];
      if (
        location &&
        (location.startsWith("http://") || location.startsWith("https://"))
      ) {
        return normalizeUrl(location);
      }

      if (res.status && res.status() === 200 && attempt < maxRefreshRetries) {
        const body = typeof res.text === "function" ? await res.text() : "";
        const refresh = extractMetaRefresh(body);
        if (refresh?.nextUrl) {
          const waitMs = Math.min(Math.max(refresh.delaySec, 1), 10) * 1000 + 250;
          await sleep(waitMs);
          currentUrl = new URL(refresh.nextUrl, currentUrl).toString();
          continue;
        }
      }
    } catch (e) {}
    break;
  }

  return null;
}

/**
 * Searches Google SERP for an ISBN using Incognito-matching India parameters (hl=en&gl=in)
 * and returns detailed results including organic links, all unique canonical links, and final URL.
 * @param {import('playwright').Page} page
 * @param {string} targetIsbn
 * @param {object} [options]
 * @returns {Promise<{links: Array<string>, organicLinks: Array<{title: string, url: string}>, finalUrl: string, searchUrl: string}>}
 */
async function searchGoogleLinksForIsbn(
  page,
  targetIsbn,
  {
    hl = DEFAULT_GOOGLE_HL,
    gl = DEFAULT_GOOGLE_GL,
    pws = null,
    maxLinks = 25,
    screenshotPath = null,
  } = {},
) {
  const { response, searchUrl } = await performGoogleSearch(page, targetIsbn, {
    hl,
    gl,
    pws,
    timeout: 35000,
  });

  const httpStatus =
    response && typeof response.status === "function" ? response.status() : 200;

  let finalUrl = page.url();
  let pageTitle = await page.title();
  let pageContent = await page.content();

  const isHard403 = (status, title, html) =>
    Number(status) === 403 ||
    /\b(?:error\s*403|403\s*\(forbidden\)|403\s*forbidden)\b/i.test(String(title)) ||
    /403\.\s*that['’]s an error|your client does not have permission to get url/i.test(
      String(html),
    );

  if (isGoogleBlocked(finalUrl, pageTitle, pageContent, httpStatus)) {
    if (screenshotPath) {
      fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
      await page
        .screenshot({ path: screenshotPath, fullPage: true })
        .catch(() => {});
    }
    const hardBlock = isHard403(httpStatus, pageTitle, pageContent);
    throw Object.assign(
      new Error(
        hardBlock
          ? `Google HTTP 403 Forbidden / IP Block detected (${finalUrl})`
          : `Google CAPTCHA / Rate-Limit detected (${finalUrl})`,
      ),
      { code: "GOOGLE_BLOCKED", hardBlock, httpStatus, blockedUrl: finalUrl },
    );
  }

  // Wait for organic results or empty-results notice to finish rendering
  await page
    .waitForFunction(
      () => {
        const text = document.body?.innerText || "";
        return (
          document.querySelectorAll("#search a h3, a[href] h3").length > 0 ||
          /did not match any documents|no results found/i.test(text)
        );
      },
      null,
      { timeout: 10000 },
    )
    .catch(() => {});

  finalUrl = page.url();
  pageTitle = await page.title();
  pageContent = await page.content();

  if (isGoogleBlocked(finalUrl, pageTitle, pageContent, httpStatus)) {
    if (screenshotPath) {
      fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
      await page
        .screenshot({ path: screenshotPath, fullPage: true })
        .catch(() => {});
    }
    const hardBlock = isHard403(httpStatus, pageTitle, pageContent);
    throw Object.assign(
      new Error(
        hardBlock
          ? `Google HTTP 403 Forbidden / IP Block detected (${finalUrl})`
          : `Google CAPTCHA / Rate-Limit detected (${finalUrl})`,
      ),
      { code: "GOOGLE_BLOCKED", hardBlock, httpStatus, blockedUrl: finalUrl },
    );
  }

  if (screenshotPath) {
    fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
    await page
      .screenshot({ path: screenshotPath, fullPage: true })
      .catch(() => {});
  }

  await browseResultsNaturally(page);

  const extracted = await page.evaluate(() => {
    const orderedHrefs = [];
    const seenHrefs = new Set();
    const organicEntries = [];

    const addHref = (href) => {
      if (!href || typeof href !== "string") return;
      if (
        !href.startsWith("http://") &&
        !href.startsWith("https://") &&
        !href.startsWith("/url?") &&
        !href.startsWith("/goto?")
      ) {
        return;
      }
      if (!seenHrefs.has(href)) {
        seenHrefs.add(href);
        orderedHrefs.push(href);
      }
    };

    // 1. Primary organic results (#search a h3, #rso a h3)
    const organicAnchorSet = new Set();
    document.querySelectorAll("#search a h3, #rso a h3").forEach((h3) => {
      const a = h3.closest("a[href]");
      if (a && a.href) {
        organicAnchorSet.add(a);
        addHref(a.href);
        const citeEl = a.querySelector("cite") || a.parentElement?.querySelector("cite");
        organicEntries.push({
          title: (h3.innerText || h3.textContent || "").trim(),
          cite: citeEl ? (citeEl.innerText || citeEl.textContent || "").trim() : null,
          rawUrl: a.href,
        });
      }
    });

    // 2. Knowledge panel (#rhs), shopping / "Where to buy" blocks, and direct external result links.
    // Skip redundant secondary /goto? links like "Read more" inside organic cards so we don't
    // burn Google's /goto? burst budget on duplicates.
    const isRedundantCardGoto = (a) => {
      if (organicAnchorSet.has(a)) return false;
      const href = a.href || "";
      const isOpaqueGoto =
        href.includes("/goto?") && !/[?&](?:q|url)=https?%3A/i.test(href);
      if (!isOpaqueGoto) return false;
      const text = (a.innerText || a.textContent || "").trim().toLowerCase();
      if (text === "read more" || text === "translate this page" || !text) {
        return true;
      }
      return !!a.closest("#rso") && !a.querySelector("h3");
    };

    document
      .querySelectorAll(
        "#rhs a[href], [data-attrid] a[href], #rso .g a[href], #rso div[data-hveid] a[href], #search a[href]",
      )
      .forEach((a) => {
        if (a.href && !isRedundantCardGoto(a)) addHref(a.href);
      });

    // 3. Fallback: direct external anchors anywhere on the page (non-opaque)
    document.querySelectorAll("a[href^='http']").forEach((a) => {
      if (a.href && !a.href.includes("/goto?")) addHref(a.href);
    });

    return { orderedHrefs, organicEntries };
  });

  const requestContext = page.context ? page.context().request : page.request;
  const resolvedMap = new Map();

  // Build map of rawUrl -> displayed <cite> so we can skip resolving opaque /goto?
  // links that are visibly for blocked domains (saves /goto? burst budget).
  const citeByRawUrl = new Map();
  for (const entry of extracted.organicEntries) {
    if (entry.rawUrl && entry.cite && !citeByRawUrl.has(entry.rawUrl)) {
      citeByRawUrl.set(entry.rawUrl, entry.cite);
    }
  }

  // Resolve unique hrefs sequentially (organic #search a h3 first) so opaque /goto?
  // links stay within Google's redirect rate window and handle meta-refresh cleanly.
  const maxToResolve = Math.max(maxLinks * 2, 30);
  const hrefsToResolve = extracted.orderedHrefs.slice(0, maxToResolve);
  let opaqueResolveCount = 0;

  for (const href of hrefsToResolve) {
    if (resolvedMap.has(href)) continue;

    // Skip opaque /goto? calls when the displayed citation is already a blocked domain
    const cite = citeByRawUrl.get(href);
    if (cite && isBlockedCite(cite)) {
      resolvedMap.set(href, null);
      continue;
    }

    const isOpaqueGoto =
      href.includes("/goto?") && !/[?&](?:q|url)=https?%3A/i.test(href);
    if (isOpaqueGoto && opaqueResolveCount > 0) {
      await new Promise((r) => setTimeout(r, 150));
    }
    const resolved = await resolveGoogleUrl(requestContext, href);
    if (isOpaqueGoto) opaqueResolveCount++;
    resolvedMap.set(href, resolved);
  }

  const isAllowedUrl = (normalized) => {
    if (!normalized) return false;
    return !isBlockedUrl(normalized);
  };

  const extractDomainFromUrl = (urlStr) => {
    try {
      return new URL(urlStr).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  };

  const finalLinks = [];
  const seenUrls = new Set();
  const blockedLinks = [];
  const seenBlockedKeys = new Set();

  const addBlockedLink = ({ title = null, url, domain = null, cite = null, rank = null }) => {
    const host = domain || extractDomainFromUrl(url) || extractHostFromCite(cite);
    if (!host) return;
    const cleanUrl = url || `https://${host}`;
    const key = cleanUrl.toLowerCase();
    if (seenBlockedKeys.has(key)) return;
    seenBlockedKeys.add(key);
    blockedLinks.push({
      rank,
      domain: host,
      title: title || null,
      url: cleanUrl,
      ...(cite ? { cite } : {}),
    });
  };

  const organicLinks = [];
  const unresolvedOrganic = [];
  const seenOrganic = new Set();
  const organicRankByUrl = new Map();

  for (let idx = 0; idx < extracted.organicEntries.length; idx++) {
    const entry = extracted.organicEntries[idx];
    const rank = idx + 1;

    if (entry.cite && isBlockedCite(entry.cite)) {
      if (!isSystemIgnoredCite(entry.cite)) {
        const host = extractHostFromCite(entry.cite);
        const directResolved =
          entry.rawUrl &&
          !entry.rawUrl.includes("/goto?") &&
          !entry.rawUrl.includes("/url?")
            ? normalizeUrl(entry.rawUrl)
            : null;
        addBlockedLink({
          rank,
          title: entry.title,
          url: directResolved || (host ? `https://${host}` : null),
          domain: host,
          cite: entry.cite,
        });
      }
      continue;
    }

    let resolved = resolvedMap.get(entry.rawUrl);
    if (resolved === undefined) {
      resolved = await resolveGoogleUrl(requestContext, entry.rawUrl);
      resolvedMap.set(entry.rawUrl, resolved);
    }
    if (!resolved) {
      unresolvedOrganic.push({ title: entry.title, cite: entry.cite || null });
      continue;
    }
    const normalized = normalizeUrl(resolved);
    if (!normalized) continue;

    if (isAllowedUrl(normalized)) {
      if (!seenOrganic.has(normalized)) {
        seenOrganic.add(normalized);
        organicRankByUrl.set(normalized, rank);
        organicLinks.push({ rank, title: entry.title, url: normalized });
      }
    } else if (!isSystemIgnoredUrl(normalized)) {
      addBlockedLink({
        rank,
        title: entry.title,
        url: normalized,
        cite: entry.cite || null,
      });
    }
  }

  let extraRank = extracted.organicEntries.length;
  for (const href of hrefsToResolve) {
    const u = resolvedMap.get(href);
    if (!u) continue;
    const normalized = normalizeUrl(u);
    if (!normalized) continue;
    if (isAllowedUrl(normalized)) {
      if (!seenUrls.has(normalized)) {
        seenUrls.add(normalized);
        finalLinks.push(normalized);
      }
    } else if (!isSystemIgnoredUrl(normalized)) {
      if (!seenBlockedKeys.has(normalized.toLowerCase())) {
        extraRank++;
        addBlockedLink({
          rank: extraRank,
          url: normalized,
        });
      }
    }
  }

  return {
    links: finalLinks.slice(0, maxLinks),
    organicLinks,
    blockedLinks,
    unresolvedOrganic,
    visibleOrganicCount: extracted.organicEntries.length,
    finalUrl,
    searchUrl,
  };
}

/**
 * Searches Google SERP for an ISBN and returns unique, canonical links from Page 1.
 * @param {import('playwright').Page} page
 * @param {string} targetIsbn
 * @param {object} [options]
 * @returns {Promise<Array<string>>}
 */
async function fetchGoogleLinksForIsbn(page, targetIsbn, options = {}) {
  const result = await searchGoogleLinksForIsbn(page, targetIsbn, options);
  return result.links;
}

function parseCliFlags(argv) {
  const getFlagValue = (flag) => {
    const idx = argv.indexOf(flag);
    if (idx !== -1 && argv[idx + 1] && !argv[idx + 1].startsWith("--")) {
      return argv[idx + 1];
    }
    const prefix = `${flag}=`;
    const eq = argv.find((a) => a.startsWith(prefix));
    return eq ? eq.slice(prefix.length) : null;
  };

  const hl = getFlagValue("--hl") || DEFAULT_GOOGLE_HL;
  const gl = getFlagValue("--gl") || DEFAULT_GOOGLE_GL;
  const delayMinRaw = parseInt(getFlagValue("--delay-min"), 10);
  const delayMaxRaw = parseInt(getFlagValue("--delay-max"), 10);
  const delayMin = Number.isFinite(delayMinRaw)
    ? delayMinRaw
    : DEFAULT_GOOGLE_DELAY_MIN_MS;
  const delayMax = Number.isFinite(delayMaxRaw)
    ? delayMaxRaw
    : Math.max(delayMin, DEFAULT_GOOGLE_DELAY_MAX_MS);
  const breakEveryRaw = parseInt(getFlagValue("--break-every"), 10);
  const breakEvery = Number.isFinite(breakEveryRaw)
    ? Math.max(0, breakEveryRaw)
    : DEFAULT_GOOGLE_BREAK_EVERY;
  const breakMinRaw = parseInt(getFlagValue("--break-min"), 10);
  const breakMaxRaw = parseInt(getFlagValue("--break-max"), 10);
  const breakMin = Number.isFinite(breakMinRaw)
    ? Math.max(0, breakMinRaw)
    : DEFAULT_GOOGLE_BREAK_MIN_MS;
  const breakMax = Number.isFinite(breakMaxRaw)
    ? Math.max(breakMin, breakMaxRaw)
    : Math.max(breakMin, DEFAULT_GOOGLE_BREAK_MAX_MS);
  const screenshotDir = getFlagValue("--screenshot-dir");
  const outputOverride = getFlagValue("--output");
  const profileDir = getFlagValue("--profile");
  const vpsTagRaw = getFlagValue("--vps-tag") || process.env.VPS_TAG || null;
  const vpsTag = vpsTagRaw
    ? String(vpsTagRaw)
        .trim()
        .replace(/[^A-Za-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 32) || null
    : null;
  const startLineStr = getFlagValue("--start-line");
  const startLineRaw = parseInt(startLineStr, 10);
  const hasStartLine = startLineStr !== null && Number.isFinite(startLineRaw) && startLineRaw >= 1;
  const startLine = hasStartLine ? startLineRaw : 1;
  const limitStr = getFlagValue("--limit") ?? getFlagValue("--max-items");
  const limitRaw = parseInt(limitStr, 10);
  const limit = limitStr !== null && Number.isFinite(limitRaw) && limitRaw >= 1 ? limitRaw : null;
  const useChromium = argv.includes("--chromium");
  const freshContext = argv.includes("--fresh-context");
  const noResume = argv.includes("--no-resume");
  const loginFirst = argv.includes("--login");
  const noCursor = argv.includes("--no-cursor");
  const nonInteractive = argv.includes("--non-interactive");
  const debug =
    argv.includes("--debug") ||
    argv.includes("-debug") ||
    argv.includes("-d");

  return {
    hl,
    gl,
    delayMin,
    delayMax,
    breakEvery,
    breakMin,
    breakMax,
    startLine,
    hasStartLine,
    limit,
    screenshotDir: screenshotDir ? path.resolve(screenshotDir) : null,
    outputOverride: outputOverride ? path.resolve(outputOverride) : null,
    profileDir: profileDir ? path.resolve(profileDir) : null,
    vpsTag,
    channel: useChromium ? null : "chrome",
    freshContext,
    noResume,
    loginFirst,
    noCursor,
    nonInteractive,
    debug,
  };
}

function resolveOutputPath(flags, defaultOutputPath) {
  if (flags.outputOverride) return flags.outputOverride;
  if (!flags.vpsTag) return defaultOutputPath;
  const dir = path.dirname(defaultOutputPath);
  const base = path.basename(defaultOutputPath);
  const prefix = `${flags.vpsTag}-`;
  if (base.startsWith(prefix)) return defaultOutputPath;
  return path.join(dir, `${prefix}${base}`);
}

function resolveStartIndex(flags, outputFilePath, inputItems) {
  if (flags.hasStartLine) {
    return Math.min(Math.max(0, flags.startLine - 1), inputItems.length);
  }
  if (flags.noResume) return 0;
  return getResumeIndex(outputFilePath, inputItems);
}

// CLI Standalone Runner
if (require.main === module) {
  (async () => {
    const { inputFile, isHeadless, outputFilePath: defaultOutputPath } =
      initScraper("google-links-isbn.js", "google-links", ".json");
    const flags = parseCliFlags(process.argv.slice(2));
    const outputFilePath = resolveOutputPath(flags, defaultOutputPath);
    const effectiveHeadless = flags.debug || flags.loginFirst ? false : isHeadless;

    const isTxt = inputFile.endsWith(".txt");
    let inputItems = [];

    if (isTxt) {
      const isbns = readSearchTerms(inputFile);
      inputItems = isbns
        .filter(
          (isbn) =>
            isbn.toLowerCase() !== "isbn" &&
            isbn.toLowerCase() !== "search_term",
        )
        .map((isbn) => ({ searched_isbn: isbn }));
    } else {
      inputItems = readJsonLines(inputFile);
    }

    if (flags.noResume && fs.existsSync(outputFilePath)) {
      fs.rmSync(outputFilePath, { force: true });
    }
    const startIndex = resolveStartIndex(flags, outputFilePath, inputItems);
    const endIndex = flags.limit
      ? Math.min(inputItems.length, startIndex + flags.limit)
      : inputItems.length;
    if (flags.hasStartLine || flags.limit) {
      console.log(
        `📍 Slice range: line ${startIndex + 1}..${endIndex} of ${inputItems.length}${flags.limit ? ` (--limit ${flags.limit})` : ""}.`,
      );
    }

    let browser = null;
    let sharedContext = null;
    let sharedPage = null;
    let channelUsed = flags.channel || "chromium";

    if (flags.profileDir) {
      ({
        context: sharedContext,
        page: sharedPage,
        channelUsed,
      } = await launchGooglePersistentContext(flags.profileDir, {
        headless: effectiveHeadless,
        channel: flags.channel,
      }));
    } else {
      ({ browser, channelUsed } = await launchGoogleBrowser({
        headless: effectiveHeadless,
        channel: flags.channel,
      }));
    }

    console.log(
      `🌐 Google Links Browser: ${channelUsed} | headed=${!effectiveHeadless} | mode=${flags.profileDir ? `profile(${flags.profileDir})` : "clean-incognito"}${flags.vpsTag ? ` | tag=${flags.vpsTag}` : ""} | locale=en-IN | gl=${flags.gl} | hl=${flags.hl} | delay=${flags.delayMin}-${flags.delayMax}ms${flags.breakEvery > 0 ? ` | break=every ${flags.breakEvery} (${Math.round(flags.breakMin / 1000)}-${Math.round(flags.breakMax / 1000)}s)` : ""}`,
    );
    console.log(`💾 Output file: ${outputFilePath}`);
    if (flags.debug) {
      console.log(
        `🐛 Debug Mode: 🟢 Enabled (step-by-step — press [ENTER] after each ISBN)`,
      );
    }

    try {
      if (!flags.profileDir && !flags.freshContext) {
        ({ context: sharedContext, page: sharedPage } =
          await createGoogleContext(browser));
      }

      const showVisualCursor = !effectiveHeadless && !flags.noCursor;
      if (showVisualCursor && sharedPage) {
        await installDebugCursor(sharedPage);
      }

      if (flags.profileDir && (flags.debug || flags.loginFirst)) {
        const loginUrl = flags.loginFirst
          ? "https://accounts.google.com/"
          : "https://www.google.com/?hl=en&gl=in";
        await sharedPage
          .goto(loginUrl, {
            waitUntil: "domcontentloaded",
          })
          .catch(() => {});
        await waitForEnter(
          `\n👉 Persistent profile opened (${flags.profileDir}). Sign into your secondary Google account in the browser window if not already signed in, then press [ENTER] to start searching... `,
        );
      }

      let processedInSession = 0;
      let stoppedOnBlock = false;
      let blockedAtLine = null;
      let nextBreakAt =
        flags.breakEvery > 0
          ? flags.breakEvery + Math.floor(Math.random() * 11) - 5
          : Infinity;

      for (let i = startIndex; i < endIndex; i++) {
        const item = inputItems[i];
        const targetIsbn = item.searched_isbn;

        console.log(
          `\n\x1b[1m[${i + 1}/${inputItems.length}] Processing ISBN: ${targetIsbn}\x1b[0m`,
        );

        if (!targetIsbn) {
          stopSpinner("Skipping item with no ISBN.", "warn");
          continue;
        }

        startSpinner(`Searching Google for ISBN: ${targetIsbn}...`);

        let iterContext = sharedContext;
        let page = sharedPage;
        const useFreshThisIter = flags.freshContext && !flags.profileDir;

        try {
          if (useFreshThisIter) {
            ({ context: iterContext, page } =
              await createGoogleContext(browser));
            if (showVisualCursor) await installDebugCursor(page);
          }

          const screenshotPath = flags.screenshotDir
            ? path.join(flags.screenshotDir, `${targetIsbn}.png`)
            : null;

          const searchResult = await searchGoogleLinksForIsbn(
            page,
            targetIsbn,
            {
              hl: flags.hl,
              gl: flags.gl,
              screenshotPath,
            },
          );

          const resultData = {
            ...item,
            ...(flags.vpsTag ? { vps_tag: flags.vpsTag } : {}),
            searched_isbn: targetIsbn,
            google_url: searchResult.finalUrl,
            found_links_count: searchResult.links.length,
            links: searchResult.links,
            organic_links: searchResult.organicLinks,
            blocked_links: searchResult.blockedLinks,
            scraped_at: new Date().toISOString(),
          };

          appendResult(outputFilePath, resultData);
          processedInSession++;

          stopSpinner(
            `Found ${searchResult.links.length} link(s) (${searchResult.organicLinks.length} organic${searchResult.blockedLinks.length ? `, ${searchResult.blockedLinks.length} blocked` : ""}) for ${targetIsbn}`,
            searchResult.links.length > 0 ? "success" : "warn",
          );

          if (flags.debug) {
            console.log(
              `\n  ┌─────────────────────────────────────────────────────────────┐`,
            );
            console.log(
              `  │ 🐛 [DEBUG] [${i + 1}/${inputItems.length}] ISBN: ${targetIsbn}`,
            );
            console.log(`  │ 🌐 Final URL: ${searchResult.finalUrl}`);
            console.log(
              `  │ 🔗 Organic Links: ${searchResult.organicLinks.length}/${searchResult.visibleOrganicCount} visible | Total Unique Links: ${searchResult.links.length}`,
            );
            searchResult.links.forEach((url, idx) => {
              const org = searchResult.organicLinks.find((o) => o.url === url);
              const label = org?.title ? ` (${org.title})` : "";
              console.log(`  │    ${idx + 1}. ${url}${label}`);
            });
            if (searchResult.unresolvedOrganic?.length) {
              console.log(
                `  │ ⚠️  Unresolved visible results (${searchResult.unresolvedOrganic.length}):`,
              );
              searchResult.unresolvedOrganic.forEach((u, idx) => {
                console.log(
                  `  │    ! ${idx + 1}. ${u.title}${u.cite ? ` [${u.cite}]` : ""}`,
                );
              });
            }
            console.log(
              `  └─────────────────────────────────────────────────────────────┘`,
            );
            if (i < inputItems.length - 1) {
              await waitForEnter(
                `  👉 Inspect the browser window, then press [ENTER] for next ISBN [${i + 2}/${inputItems.length}] (${inputItems[i + 1].searched_isbn})... `,
              );
            } else {
              await waitForEnter(
                `  👉 Last ISBN completed. Press [ENTER] to close browser & finish... `,
              );
            }
          } else if (i < endIndex - 1) {
            if (flags.breakEvery > 0 && processedInSession >= nextBreakAt) {
              const breakMs = getRandomDelay(flags.breakMin, flags.breakMax);
              console.log(
                `  ☕ Taking a ${Math.round(breakMs / 1000)}s session break after ${processedInSession} ISBNs to keep request rate gentle...`,
              );
              await new Promise((r) => setTimeout(r, breakMs));
              nextBreakAt =
                processedInSession +
                flags.breakEvery +
                Math.floor(Math.random() * 11) -
                5;
            } else {
              await new Promise((r) =>
                setTimeout(r, getRandomDelay(flags.delayMin, flags.delayMax)),
              );
            }
          }
        } catch (err) {
          stopSpinner(`Error searching ${targetIsbn}: ${err.message}`, "error");

          // On Google /sorry/, CAPTCHA, or HTTP 403: do NOT write a bad 0-link error row and
          // do NOT keep firing subsequent ISBNs. Leave this ISBN pending for clean resume.
          if (err?.code === "GOOGLE_BLOCKED") {
            if (
              !err.hardBlock &&
              !flags.nonInteractive &&
              !effectiveHeadless &&
              process.stdin.isTTY
            ) {
              console.log(
                `\n  🛑 Google CAPTCHA / rate limit detected at [${i + 1}/${inputItems.length}] (${targetIsbn}).`,
              );
              console.log(
                `  ℹ️  This ISBN was NOT saved as an error so your output stays clean.`,
              );
              const ans = String(
                (await waitForEnter(
                  `  👉 Complete the challenge manually in the Chrome window and press [ENTER] to retry this ISBN, or type 'q' to stop cleanly: `,
                )) || "",
              )
                .trim()
                .toLowerCase();
              if (ans !== "q" && ans !== "quit" && ans !== "exit") {
                i--; // Retry this exact ISBN after manual user action
                continue;
              }
            }
            stoppedOnBlock = true;
            blockedAtLine = i + 1;
            process.exitCode = 3;
            console.log(
              `\n🛑 Stopping cleanly at line ${i + 1} (${targetIsbn}). Pending ISBN preserved (not written as an error).`,
            );
            console.log(
              `   Resume later from this exact ISBN with: --start-line ${i + 1}`,
            );
            break;
          }

          const errorData = {
            ...item,
            ...(flags.vpsTag ? { vps_tag: flags.vpsTag } : {}),
            searched_isbn: targetIsbn,
            found_links_count: 0,
            links: [],
            organic_links: [],
            error: err.message,
            scraped_at: new Date().toISOString(),
          };
          appendResult(outputFilePath, errorData);

          if (flags.debug) {
            await waitForEnter(
              `  👉 Error occurred on ${targetIsbn}. Inspect the browser, then press [ENTER] to continue... `,
            );
          } else {
            await new Promise((r) =>
              setTimeout(r, getRandomDelay(flags.delayMin, flags.delayMax)),
            );
          }
        } finally {
          if (useFreshThisIter && iterContext) {
            await iterContext.close().catch(() => {});
          }
        }
      }

      if (!stoppedOnBlock) {
        console.log(
          `\n🎉 Google Links Scraper completed. Results saved to: ${outputFilePath}`,
        );
      } else {
        console.log(
          `\n⏸️  Paused on Google rate-limit at line ${blockedAtLine}. Partial results preserved in: ${outputFilePath}`,
        );
      }
    } finally {
      if (sharedContext) await sharedContext.close().catch(() => {});
      if (browser) await browser.close().catch(() => {});
    }
  })();
}

module.exports = {
  fetchGoogleLinksForIsbn,
  searchGoogleLinksForIsbn,
  normalizeUrl,
  resolveGoogleUrl,
  parseCliFlags,
  resolveOutputPath,
  resolveStartIndex,
};
