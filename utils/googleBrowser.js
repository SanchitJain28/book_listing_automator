const { chromium } = require("playwright");
const readline = require("readline");

const DEFAULT_GOOGLE_LOCALE = "en-IN";
const DEFAULT_GOOGLE_TIMEZONE = "Asia/Kolkata";
const DEFAULT_GOOGLE_VIEWPORT = { width: 1366, height: 768 };
const DEFAULT_GOOGLE_HL = "en";
const DEFAULT_GOOGLE_GL = "in";
const DEFAULT_GOOGLE_DELAY_MIN_MS = 15000;
const DEFAULT_GOOGLE_DELAY_MAX_MS = 25000;
const DEFAULT_GOOGLE_BREAK_EVERY = 35;
const DEFAULT_GOOGLE_BREAK_MIN_MS = 60000;
const DEFAULT_GOOGLE_BREAK_MAX_MS = 120000;

const AMAZON_ENGLISH_COOKIES = [
  { name: "lc-main", value: "en_US", domain: ".amazon.com", path: "/" },
  { name: "lc-main", value: "en_IN", domain: ".amazon.in", path: "/" },
  { name: "lc-main", value: "en_GB", domain: ".amazon.co.uk", path: "/" },
  { name: "lc-acbca", value: "en_CA", domain: ".amazon.ca", path: "/" },
  { name: "lc-acbde", value: "en_GB", domain: ".amazon.de", path: "/" },
  { name: "lc-acbjp", value: "en_US", domain: ".amazon.co.jp", path: "/" },
];

async function applyEnglishSiteCookies(context) {
  if (!context || typeof context.addCookies !== "function") return;
  await context.addCookies(AMAZON_ENGLISH_COOKIES).catch(() => {});
}

function buildGoogleHomeUrl({
  hl = DEFAULT_GOOGLE_HL,
  gl = DEFAULT_GOOGLE_GL,
} = {}) {
  const params = new URLSearchParams();
  if (hl) params.set("hl", hl);
  if (gl) params.set("gl", gl);
  const qs = params.toString();
  return qs ? `https://www.google.com/?${qs}` : "https://www.google.com/";
}

function buildGoogleSearchUrl(
  query,
  { hl = DEFAULT_GOOGLE_HL, gl = DEFAULT_GOOGLE_GL, pws = null } = {},
) {
  const params = new URLSearchParams();
  params.set("q", String(query));
  if (hl) params.set("hl", hl);
  if (gl) params.set("gl", gl);
  if (pws !== null && pws !== undefined) params.set("pws", String(pws));
  return `https://www.google.com/search?${params.toString()}`;
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
  return min + Math.random() * (max - min);
}

const cursorPositions = new WeakMap();

function getCursorPosition(page) {
  let pos = cursorPositions.get(page);
  if (!pos) {
    pos = { x: randomBetween(180, 520), y: randomBetween(140, 340) };
    cursorPositions.set(page, pos);
  }
  return pos;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Generates a curved cubic Bézier mouse trajectory with natural ease-in/ease-out
 * pacing, subtle mid-flight jitter, and optional slight overshoot on long moves.
 */
function generateBezierPath(from, to, { steps = null, overshoot = true } = {}) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 2) {
    return [{ x: Math.round(to.x), y: Math.round(to.y), delayMs: randomBetween(8, 16) }];
  }

  const totalSteps =
    steps ?? Math.max(14, Math.min(38, Math.round(dist / 22) + randomBetween(2, 6)));

  // Perpendicular normal for organic wrist-arc curvature
  const nx = -dy / dist;
  const ny = dx / dist;
  const arcSign = Math.random() < 0.5 ? -1 : 1;
  const spread = Math.min(dist * randomFloat(0.12, 0.28), 140) * arcSign;

  const cp1 = {
    x: from.x + dx * randomFloat(0.22, 0.38) + nx * spread * randomFloat(0.6, 1.1),
    y: from.y + dy * randomFloat(0.22, 0.38) + ny * spread * randomFloat(0.6, 1.1),
  };
  const cp2 = {
    x: from.x + dx * randomFloat(0.62, 0.82) + nx * spread * randomFloat(0.3, 0.8),
    y: from.y + dy * randomFloat(0.62, 0.82) + ny * spread * randomFloat(0.3, 0.8),
  };

  const endTarget =
    overshoot && dist > 220 && Math.random() < 0.45
      ? {
          x: to.x + (dx / dist) * randomFloat(4, 12) + randomFloat(-3, 3),
          y: to.y + (dy / dist) * randomFloat(4, 12) + randomFloat(-3, 3),
        }
      : to;

  const points = [];
  for (let i = 1; i <= totalSteps; i++) {
    const rawT = i / totalSteps;
    const t = easeInOutCubic(rawT);
    const inv = 1 - t;

    const bx =
      inv * inv * inv * from.x +
      3 * inv * inv * t * cp1.x +
      3 * inv * t * t * cp2.x +
      t * t * t * endTarget.x;
    const by =
      inv * inv * inv * from.y +
      3 * inv * inv * t * cp1.y +
      3 * inv * t * t * cp2.y +
      t * t * t * endTarget.y;

    // Micro-jitter strongest mid-path, zero at endpoint
    const jitterAmp = Math.sin(rawT * Math.PI) * 1.4;
    const x = Math.round(bx + randomFloat(-jitterAmp, jitterAmp));
    const y = Math.round(by + randomFloat(-jitterAmp, jitterAmp));
    const delayMs = randomBetween(6, 16);
    points.push({ x, y, delayMs });
  }

  // Smooth correction back to exact target if we overshot
  if (endTarget !== to) {
    const corrSteps = randomBetween(3, 5);
    const startCorr = points[points.length - 1];
    for (let j = 1; j <= corrSteps; j++) {
      const t = easeInOutCubic(j / corrSteps);
      points.push({
        x: Math.round(startCorr.x + (to.x - startCorr.x) * t),
        y: Math.round(startCorr.y + (to.y - startCorr.y) * t),
        delayMs: randomBetween(10, 20),
      });
    }
  }

  return points;
}

async function moveMouseNaturally(page, targetX, targetY) {
  if (!page?.mouse || typeof page.mouse.move !== "function") return;
  const from = getCursorPosition(page);
  const points = generateBezierPath(from, { x: targetX, y: targetY });
  for (const pt of points) {
    await page.mouse.move(pt.x, pt.y);
    if (typeof page.waitForTimeout === "function") {
      await page.waitForTimeout(pt.delayMs);
    }
  }
  cursorPositions.set(page, { x: targetX, y: targetY });
}

async function clickLocatorNaturally(page, locator, { timeout = 5000 } = {}) {
  if (
    !page?.mouse ||
    typeof page.mouse.move !== "function" ||
    typeof page.mouse.down !== "function" ||
    typeof locator?.boundingBox !== "function"
  ) {
    await locator.click({ timeout });
    return;
  }

  const box = await locator.boundingBox({ timeout }).catch(() => null);
  if (!box || box.width <= 0 || box.height <= 0) {
    await locator.click({ timeout });
    return;
  }

  // Click a randomized point inside the element (avoiding exact geometric center)
  const targetX = box.x + box.width * randomFloat(0.22, 0.78);
  const targetY = box.y + box.height * randomFloat(0.28, 0.72);

  await moveMouseNaturally(page, targetX, targetY);
  if (typeof page.waitForTimeout === "function") {
    await page.waitForTimeout(randomBetween(60, 150));
  }
  await page.mouse.down();
  if (typeof page.waitForTimeout === "function") {
    await page.waitForTimeout(randomBetween(40, 105));
  }
  await page.mouse.up();
}

async function typeNaturally(page, locator, text) {
  const chars = Array.from(String(text));
  if (page?.keyboard && typeof page.keyboard.type === "function") {
    for (let i = 0; i < chars.length; i++) {
      await page.keyboard.type(chars[i], { delay: randomBetween(35, 95) });
      // Occasional slight reading pause every 4–6 characters (like chunking an ISBN)
      if (i > 0 && i < chars.length - 1 && i % randomBetween(4, 6) === 0) {
        await page.waitForTimeout(randomBetween(95, 210));
      } else {
        await page.waitForTimeout(randomBetween(15, 55));
      }
    }
    return;
  }

  if (typeof locator?.pressSequentially === "function") {
    await locator.pressSequentially(String(text), {
      delay: randomBetween(45, 95),
    });
  }
}

/**
 * Splits a scroll distance into realistic inertial wheel ticks (fast ramp-up,
 * smooth mid-flick peak, and gentle coast-down like a trackpad / smooth wheel).
 */
function generateScrollSteps(totalDeltaY) {
  const target = Math.round(Number(totalDeltaY) || 0);
  if (Math.abs(target) < 4) return [];

  const sign = target >= 0 ? 1 : -1;
  const absTotal = Math.abs(target);
  const stepCount = Math.max(
    10,
    Math.min(24, Math.round(absTotal / 24) + randomBetween(2, 5)),
  );

  // Bell-shaped momentum curve: smooth acceleration + longer deceleration tail
  const weights = [];
  let weightSum = 0;
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    const skewed = Math.pow(t, 0.8);
    const weight =
      Math.pow(Math.sin(Math.PI * skewed), 1.35) * randomFloat(0.85, 1.15);
    weights.push(weight);
    weightSum += weight;
  }

  const steps = [];
  let accumulated = 0;
  for (let i = 0; i < stepCount; i++) {
    const isLast = i === stepCount - 1;
    let mag = isLast
      ? absTotal - accumulated
      : Math.max(1, Math.round((weights[i] / weightSum) * absTotal));
    if (!isLast && accumulated + mag > absTotal) {
      mag = Math.max(0, absTotal - accumulated);
    }
    accumulated += mag;
    if (mag === 0) continue;

    // Slight slowdown near the end of the coast
    const t = i / stepCount;
    const delayMs = Math.round(
      randomBetween(14, 24) + (t > 0.7 ? randomBetween(8, 18) : 0),
    );
    steps.push({ dx: 0, dy: sign * mag, delayMs });
  }

  return steps;
}

async function smoothScrollBy(page, totalDeltaY) {
  if (!page?.mouse || typeof page.mouse.wheel !== "function") return 0;
  const steps = generateScrollSteps(totalDeltaY);
  let totalMoved = 0;
  for (const step of steps) {
    await page.mouse.wheel(step.dx, step.dy);
    totalMoved += step.dy;
    if (typeof page.waitForTimeout === "function") {
      await page.waitForTimeout(step.delayMs);
    }
  }
  return totalMoved;
}

/**
 * Picks a randomized subset of distinct result-link indices to hover over
 * (e.g. [0, 1] on one ISBN, [1, 3] on the next, [0, 2, 4] on another).
 */
function pickRandomHoverIndices(linkCount, { maxPool = 8, maxHovers = 3 } = {}) {
  const poolSize = Math.min(Math.max(0, Number(linkCount) || 0), maxPool);
  if (poolSize === 0) return [];
  if (poolSize === 1) return [0];

  const targetCount = Math.min(
    poolSize,
    Math.random() < 0.2 ? 1 : randomBetween(2, Math.min(maxHovers, poolSize)),
  );

  const pool = Array.from({ length: poolSize }, (_, i) => i);
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = randomBetween(0, i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = pool.slice(0, targetCount);
  // Usually scan top-to-bottom, with occasional natural glance back up
  chosen.sort((a, b) => a - b);
  if (chosen.length >= 2 && Math.random() < 0.15) {
    const last = chosen.length - 1;
    [chosen[last - 1], chosen[last]] = [chosen[last], chosen[last - 1]];
  }
  return chosen;
}

async function getResultLinkRect(page, index) {
  if (typeof page.evaluate !== "function") return null;
  return page
    .evaluate((idx) => {
      const nodes = document.querySelectorAll(
        "#search a h3, #rso a h3, a[href] h3",
      );
      const el = nodes[idx];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left,
        y: r.top,
        width: r.width,
        height: r.height,
        innerHeight: window.innerHeight || 768,
        innerWidth: window.innerWidth || 1366,
        scrollY: window.scrollY || 0,
      };
    }, index)
    .catch(() => null);
}

async function hoverResultLinkNaturally(page, index) {
  let rect = await getResultLinkRect(page, index);
  if (!rect || rect.width <= 0 || rect.height <= 0) return false;

  const topSafe = 120;
  const bottomSafe = rect.innerHeight - 110;

  // Smoothly scroll the link into a comfortable eye-level band if off-screen
  if (rect.y < topSafe || rect.y + rect.height > bottomSafe) {
    const desiredY = Math.round(rect.innerHeight * randomFloat(0.28, 0.52));
    const deltaY = Math.round(rect.y - desiredY);
    if (Math.abs(deltaY) >= 20) {
      await smoothScrollBy(page, deltaY);
      await page.waitForTimeout(randomBetween(180, 360));
      rect = await getResultLinkRect(page, index);
      if (!rect || rect.width <= 0 || rect.height <= 0) return false;
    }
  }

  // Clamp coordinates strictly inside the viewport
  if (
    rect.y + rect.height < 20 ||
    rect.y > rect.innerHeight - 20 ||
    rect.x + rect.width < 20
  ) {
    return false;
  }

  const targetX = Math.max(
    10,
    Math.min(
      rect.innerWidth - 10,
      rect.x + rect.width * randomFloat(0.15, 0.78),
    ),
  );
  const targetY = Math.max(
    10,
    Math.min(
      rect.innerHeight - 10,
      rect.y + rect.height * randomFloat(0.25, 0.75),
    ),
  );

  await moveMouseNaturally(page, targetX, targetY);
  // Natural reading/hover pause over the link title
  await page.waitForTimeout(randomBetween(280, 620));
  return true;
}

async function browseResultsNaturally(page) {
  if (!page?.mouse || typeof page.mouse.wheel !== "function") return;
  try {
    // Check whether the page actually has scrollable results and visible links
    let metrics = { maxScroll: 600, linkCount: 0, scrollY: 0 };
    if (typeof page.evaluate === "function") {
      metrics = await page
        .evaluate(() => {
          const doc = document.documentElement;
          const scrollHeight = Math.max(
            doc?.scrollHeight || 0,
            document.body?.scrollHeight || 0,
          );
          const innerHeight = window.innerHeight || 768;
          const linkCount = document.querySelectorAll(
            "#search a h3, #rso a h3, a[href] h3",
          ).length;
          return {
            maxScroll: Math.max(0, scrollHeight - innerHeight),
            linkCount,
            scrollY: window.scrollY || 0,
          };
        })
        .catch(() => ({ maxScroll: 600, linkCount: 0, scrollY: 0 }));
    }

    // Hover over a random subset of rendered result links (e.g. 1st & 2nd, or 2nd & 4th, etc.)
    let hoveredAny = false;
    if (metrics.linkCount > 0 && typeof page.evaluate === "function") {
      const hoverIndices = pickRandomHoverIndices(metrics.linkCount);
      for (const idx of hoverIndices) {
        const ok = await hoverResultLinkNaturally(page, idx);
        if (ok) hoveredAny = true;
      }
    }

    // If no live link rects were hovered (e.g. mock or 0 links), drift cursor naturally
    if (!hoveredAny) {
      await moveMouseNaturally(
        page,
        randomBetween(320, 680),
        randomBetween(260, 440),
      );
      await page.waitForTimeout(randomBetween(160, 340));
    }

    // Only do extra smooth scrolling when there is real scrollable overflow
    if (metrics.maxScroll < 80 || (typeof page.evaluate === "function" && metrics.linkCount === 0)) {
      return;
    }

    // Optional gentle downward scan if we haven't scrolled much yet
    let currentScrollY = 0;
    if (typeof page.evaluate === "function") {
      currentScrollY = await page
        .evaluate(() => window.scrollY || 0)
        .catch(() => 0);
    }

    const desiredDown = Math.min(
      metrics.maxScroll,
      Math.round(metrics.maxScroll * randomFloat(0.4, 0.72)),
      900,
    );

    if (desiredDown - currentScrollY > 120) {
      const remainingToScan = desiredDown - currentScrollY;
      const flickCount = remainingToScan > 380 ? 2 : 1;
      let scanned = 0;
      for (let i = 0; i < flickCount; i++) {
        const left = remainingToScan - scanned;
        if (left < 40) break;
        const chunk =
          i === flickCount - 1
            ? left
            : Math.round(left * randomFloat(0.45, 0.62));
        scanned += await smoothScrollBy(page, chunk);
        await page.waitForTimeout(randomBetween(240, 460));
      }
      currentScrollY += scanned;
    }

    // Smoothly scroll back to top so the search bar is ready for the next ISBN
    const backDelta =
      typeof page.evaluate === "function"
        ? await page.evaluate(() => window.scrollY || 0).catch(() => currentScrollY)
        : currentScrollY;

    if (backDelta > 20) {
      await page.waitForTimeout(randomBetween(180, 360));
      await smoothScrollBy(page, -backDelta);
      await page.waitForTimeout(randomBetween(140, 260));
    }
  } catch {}
}

/**
 * Optional visual cursor ring for --debug mode only (never injected in normal runs).
 */
async function installDebugCursor(page) {
  if (!page || typeof page.addInitScript !== "function") return;
  const script = () => {
    const mount = () => {
      if (document.getElementById("__pw-debug-cursor")) return;
      const dot = document.createElement("div");
      dot.id = "__pw-debug-cursor";
      Object.assign(dot.style, {
        position: "fixed",
        top: "0px",
        left: "0px",
        width: "16px",
        height: "16px",
        borderRadius: "50%",
        border: "2px solid rgba(56, 189, 248, 0.95)",
        background: "rgba(56, 189, 248, 0.25)",
        pointerEvents: "none",
        zIndex: "2147483647",
        transform: "translate(-50%, -50%)",
        transition: "transform 0.04s linear",
      });
      document.documentElement.appendChild(dot);
      window.addEventListener(
        "mousemove",
        (e) => {
          dot.style.left = `${e.clientX}px`;
          dot.style.top = `${e.clientY}px`;
        },
        { passive: true },
      );
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    } else {
      mount();
    }
  };
  await page.addInitScript(script).catch(() => {});
  await page.evaluate(script).catch(() => {});
}

function urlMatchesQuery(currentUrl, query) {
  try {
    const parsed = new URL(currentUrl);
    if (!/\/search$/i.test(parsed.pathname)) return false;
    const q = (parsed.searchParams.get("q") || "").trim();
    return q.toLowerCase() === String(query).trim().toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Navigates to the Google homepage (or uses the existing Google search bar),
 * types the query like a real user, and submits with Enter.
 * Falls back to direct search URL navigation for mock pages or if the search box is unavailable.
 */
async function performGoogleSearch(page, query, options = {}) {
  const result = await performGoogleSearchOnce(page, query, options);
  if (!page || typeof page.content !== "function") return result;
  if (!/^https:\/\/(?:www\.)?google\.[a-z.]+\//i.test(page.url())) {
    return result;
  }

  // Load lazily because the existing challenge parser also uses this module.
  const { googleChallenge } = require("../scrapers/abebooks-google/core/google");
  const { solveGoogleChallenge } = require("../scrapers/abebooks-google/core/capsolver");
  const html = await page.content();
  if (!googleChallenge(html, page.url())) return result;

  let clientKey = process.env.CAP_SOLVER;
  if (clientKey === undefined) {
    const fs = require("node:fs");
    const path = require("node:path");
    try {
      clientKey = require("dotenv").parse(
        fs.readFileSync(path.join(__dirname, "..", ".env")),
      ).CAP_SOLVER;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  if (!clientKey?.trim()) return result;

  const progress = (message) => console.log(`[Google CapSolver] ${message}`);
  const challenge = await solveGoogleChallenge(
    page,
    html,
    clientKey.trim(),
    progress,
  );
  if (!challenge.solved) {
    progress(challenge.reason || "Google challenge could not be cleared.");
    return result;
  }
  if (googleChallenge(await page.content(), page.url())) {
    progress("Google still shows a challenge after token submission.");
    return result;
  }

  // A cleared challenge may return to the homepage instead of the search.
  if (!urlMatchesQuery(page.url(), String(query).trim())) {
    return performGoogleSearchOnce(page, query, options);
  }
  // The original response belongs to the challenge and may carry HTTP 429.
  return { ...result, response: null };
}

async function performGoogleSearchOnce(
  page,
  query,
  {
    hl = DEFAULT_GOOGLE_HL,
    gl = DEFAULT_GOOGLE_GL,
    pws = null,
    timeout = 35000,
  } = {},
) {
  const searchUrl = buildGoogleSearchUrl(query, { hl, gl, pws });
  const homeUrl = buildGoogleHomeUrl({ hl, gl });
  const text = String(query).trim();

  // Lightweight mock pages in unit tests don't expose locator/keyboard APIs
  if (
    !page ||
    typeof page.locator !== "function" ||
    !page.keyboard ||
    typeof page.keyboard.press !== "function"
  ) {
    const response = await page.goto(searchUrl, {
      timeout,
      waitUntil: "domcontentloaded",
    });
    await acceptGoogleConsentIfPresent(page);
    return { response, searchUrl };
  }

  const currentUrl = typeof page.url === "function" ? page.url() : "";
  const isOnGoogle =
    /^https:\/\/(?:www\.)?google\.[a-z.]+\//i.test(currentUrl) &&
    !/\/sorry(?:\/|\?|$)/i.test(currentUrl) &&
    !/consent\.google\./i.test(currentUrl);

  const searchBoxSelector =
    'textarea[name="q"]:visible, input[name="q"]:visible';
  let searchBox = page.locator(searchBoxSelector).first();
  let boxVisible =
    isOnGoogle &&
    (await searchBox.isVisible({ timeout: 1200 }).catch(() => false));

  if (!boxVisible) {
    await page.goto(homeUrl, {
      timeout,
      waitUntil: "domcontentloaded",
    });
    await acceptGoogleConsentIfPresent(page);
    if (isGoogleBlocked(page.url())) {
      return { response: null, searchUrl };
    }
    searchBox = page.locator(searchBoxSelector).first();
    boxVisible = await searchBox
      .waitFor({ state: "visible", timeout: 8000 })
      .then(() => true)
      .catch(() => false);
  }

  if (!boxVisible) {
    const response = await page.goto(searchUrl, {
      timeout,
      waitUntil: "domcontentloaded",
    });
    await acceptGoogleConsentIfPresent(page);
    return { response, searchUrl };
  }

  // Human-like curved cursor move, focus, clear any prior query cleanly, type the ISBN, and press Enter
  await page.waitForTimeout(randomBetween(250, 600));
  await clickLocatorNaturally(page, searchBox, { timeout: 5000 });
  await page.waitForTimeout(randomBetween(120, 280));

  if (typeof searchBox.fill === "function") {
    await searchBox.fill("");
  } else {
    const selectAllKey = process.platform === "darwin" ? "Meta+A" : "Control+A";
    await page.keyboard.press(selectAllKey);
    await page.keyboard.press("Backspace");
  }
  await page.waitForTimeout(randomBetween(120, 260));

  // Type character by character with natural variable cadence
  await typeNaturally(page, searchBox, text);

  await page.waitForTimeout(randomBetween(200, 450));

  let response = null;
  const navPromise = page
    .waitForNavigation({ waitUntil: "domcontentloaded", timeout })
    .catch(() => null);
  await page.keyboard.press("Enter");
  response = await navPromise;

  // Wait briefly for SPA/URL update if Google updated via JS pushState
  if (!urlMatchesQuery(page.url(), text) && !isGoogleBlocked(page.url())) {
    await page
      .waitForURL(
        (u) => urlMatchesQuery(u.toString(), text) || isGoogleBlocked(u.toString()),
        { timeout: 6000 },
      )
      .catch(() => {});
  }

  // Safety fallback if Enter was swallowed by an autocomplete popup
  if (!urlMatchesQuery(page.url(), text) && !isGoogleBlocked(page.url())) {
    const secondNav = page
      .waitForNavigation({ waitUntil: "domcontentloaded", timeout: 10000 })
      .catch(() => null);
    await page.keyboard.press("Enter").catch(() => {});
    response = (await secondNav) || response;
  }

  // Last-resort fallback only if the search form completely failed to navigate
  if (!urlMatchesQuery(page.url(), text) && !isGoogleBlocked(page.url())) {
    response = await page.goto(searchUrl, {
      timeout,
      waitUntil: "domcontentloaded",
    });
  }

  await acceptGoogleConsentIfPresent(page);
  return { response, searchUrl };
}

function getGoogleContextOptions(overrides = {}) {
  return {
    locale: DEFAULT_GOOGLE_LOCALE,
    timezoneId: DEFAULT_GOOGLE_TIMEZONE,
    viewport: DEFAULT_GOOGLE_VIEWPORT,
    ...overrides,
  };
}

function isGoogleBlocked(url = "", title = "", html = "", status = 200) {
  if ([403, 429, 503].includes(Number(status))) return true;
  if (/\/sorry(?:\/|\?|$)/i.test(String(url))) return true;
  if (/sorry\.\.\.|\b(?:error\s*403|403\s*\(forbidden\)|403\s*forbidden)\b/i.test(String(title))) {
    return true;
  }
  if (
    /our systems have detected unusual traffic|unusual traffic from your computer network|403\.\s*that['’]s an error|your client does not have permission to get url/i.test(
      String(html),
    )
  ) {
    return true;
  }
  return false;
}

function getGoogleLaunchArgs(extraArgs = []) {
  return [
    "--disable-blink-features=AutomationControlled",
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    ...extraArgs,
  ];
}

async function launchGoogleBrowser({
  headless = false,
  channel = "chrome",
  extraArgs = [],
  fallbackToChromium = true,
} = {}) {
  const args = getGoogleLaunchArgs(extraArgs);
  const launchOptions = {
    headless,
    args,
    ignoreDefaultArgs: ["--enable-automation"],
    ...(channel ? { channel } : {}),
  };

  try {
    const browser = await chromium.launch(launchOptions);
    return { browser, channelUsed: channel || "chromium" };
  } catch (err) {
    const msg = String(err?.message || "");
    if (
      channel &&
      fallbackToChromium &&
      /executable doesn't exist|not found|failed to launch|distribution/i.test(
        msg,
      )
    ) {
      console.warn(
        `⚠️  Could not launch browser channel "${channel}" (${msg.split("\n")[0]}). Falling back to Playwright Chromium.`,
      );
      const browser = await chromium.launch({
        headless,
        args,
        ignoreDefaultArgs: ["--enable-automation"],
      });
      return { browser, channelUsed: "chromium" };
    }
    throw err;
  }
}

async function createGoogleContext(browser, overrides = {}) {
  const context = await browser.newContext(getGoogleContextOptions(overrides));
  await applyEnglishSiteCookies(context);
  const page = await context.newPage();
  return { context, page };
}

async function launchGooglePersistentContext(
  userDataDir,
  {
    headless = false,
    channel = "chrome",
    extraArgs = [],
    contextOverrides = {},
    fallbackToChromium = true,
  } = {},
) {
  const args = getGoogleLaunchArgs(extraArgs);
  const launchOptions = {
    headless,
    args,
    ignoreDefaultArgs: ["--enable-automation"],
    ...getGoogleContextOptions(contextOverrides),
    ...(channel ? { channel } : {}),
  };

  let context;
  let channelUsed = channel || "chromium";
  try {
    context = await chromium.launchPersistentContext(userDataDir, launchOptions);
  } catch (err) {
    const msg = String(err?.message || "");
    if (
      channel &&
      fallbackToChromium &&
      /executable doesn't exist|not found|failed to launch|distribution/i.test(
        msg,
      )
    ) {
      console.warn(
        `⚠️  Could not launch browser channel "${channel}" (${msg.split("\n")[0]}). Falling back to Playwright Chromium.`,
      );
      delete launchOptions.channel;
      context = await chromium.launchPersistentContext(userDataDir, launchOptions);
      channelUsed = "chromium";
    } else {
      throw err;
    }
  }

  await applyEnglishSiteCookies(context);
  const page = context.pages()[0] || (await context.newPage());
  return { context, page, channelUsed };
}

function waitForEnter(
  promptMessage = "👉 Press [ENTER] to continue (or Ctrl+C to stop)... ",
) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(promptMessage, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function acceptGoogleConsentIfPresent(page) {
  try {
    if (!page || typeof page.locator !== "function") return false;
    const url = typeof page.url === "function" ? page.url() : "";
    const isConsentUrl = /consent\.google\./i.test(url);
    const acceptButton = page
      .locator(
        'button:has-text("Accept all"), button:has-text("I agree"), form[action*="consent"] button[type="submit"]',
      )
      .first();

    const visible = await acceptButton
      .isVisible({ timeout: isConsentUrl ? 3000 : 800 })
      .catch(() => false);

    if (visible) {
      await acceptButton.click({ timeout: 3000 }).catch(() => {});
      await page
        .waitForLoadState("domcontentloaded", { timeout: 10000 })
        .catch(() => {});
      return true;
    }
  } catch {}
  return false;
}

function extractMetaRefresh(html) {
  if (!html || typeof html !== "string") return null;
  const tagMatch = html.match(/<meta\b[^>]*http-equiv=["']?refresh["']?[^>]*>/i);
  if (!tagMatch) return null;
  const contentMatch = tagMatch[0].match(/content=["']([^"']+)["']/i);
  if (!contentMatch) return null;
  const match = contentMatch[1].match(/^\s*(\d+(?:\.\d+)?)\s*;\s*url=(.+)\s*$/i);
  if (!match) return null;
  const delaySec = Number(match[1]);
  const nextUrl = match[2]
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/&amp;/gi, "&");
  return { delaySec: Number.isFinite(delaySec) ? delaySec : 4, nextUrl };
}

module.exports = {
  DEFAULT_GOOGLE_LOCALE,
  DEFAULT_GOOGLE_TIMEZONE,
  DEFAULT_GOOGLE_VIEWPORT,
  DEFAULT_GOOGLE_HL,
  DEFAULT_GOOGLE_GL,
  DEFAULT_GOOGLE_DELAY_MIN_MS,
  DEFAULT_GOOGLE_DELAY_MAX_MS,
  DEFAULT_GOOGLE_BREAK_EVERY,
  DEFAULT_GOOGLE_BREAK_MIN_MS,
  DEFAULT_GOOGLE_BREAK_MAX_MS,
  buildGoogleHomeUrl,
  buildGoogleSearchUrl,
  performGoogleSearch,
  generateBezierPath,
  generateScrollSteps,
  pickRandomHoverIndices,
  smoothScrollBy,
  moveMouseNaturally,
  clickLocatorNaturally,
  hoverResultLinkNaturally,
  typeNaturally,
  browseResultsNaturally,
  installDebugCursor,
  getGoogleContextOptions,
  getGoogleLaunchArgs,
  isGoogleBlocked,
  launchGoogleBrowser,
  launchGooglePersistentContext,
  createGoogleContext,
  acceptGoogleConsentIfPresent,
  extractMetaRefresh,
  waitForEnter,
};
