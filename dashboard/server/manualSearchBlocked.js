import fs from "node:fs/promises";
import path from "node:path";

const URL_FILTER_REL = path.join("scrapers", "google-links", "urlFilter.js");
const BEGIN_MARKER = "// BEGIN_BLOCKED_DOMAINS";
const END_MARKER = "// END_BLOCKED_DOMAINS";

export function normalizeDomainInput(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Support prefix patterns already used in BLOCKED_DOMAINS like "annas-archive."
  if (/^[a-z0-9-]+\.$/.test(trimmed.toLowerCase())) {
    return trimmed.toLowerCase();
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || !host.includes(".") || /[^a-z0-9.-]/.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

export function extractDomainArrayFromSource(source, constName) {
  const regex = new RegExp(`const\\s+${constName}\\s*=\\s*\\[([\\s\\S]*?)\\];`);
  const match = source.match(regex);
  if (!match) return [];
  const items = [];
  for (const m of match[1].matchAll(/["']([^"']+)["']/g)) {
    items.push(m[1]);
  }
  return items;
}

export function replaceBlockedDomainsInSource(source, domains) {
  const startIdx = source.indexOf(BEGIN_MARKER);
  const endIdx = source.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw Object.assign(
      new Error("Could not locate BLOCKED_DOMAINS block in urlFilter.js."),
      { status: 500 },
    );
  }

  const uniqueSorted = [...new Set(domains)].sort((a, b) => a.localeCompare(b));
  const formattedLines = uniqueSorted
    .map((d) => `  ${JSON.stringify(d)},`)
    .join("\n");
  const replacement = `${BEGIN_MARKER}\nconst BLOCKED_DOMAINS = [\n${formattedLines}\n];\n${END_MARKER}`;

  return (
    source.slice(0, startIdx) +
    replacement +
    source.slice(endIdx + END_MARKER.length)
  );
}

async function readJsonBody(req, maxBytes = 64 * 1024) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maxBytes) {
      throw Object.assign(new Error("Request body too large."), {
        status: 413,
      });
    }
  }
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Invalid JSON payload."), { status: 400 });
  }
}

export function manualSearchBlockedMiddleware(root) {
  const filterFilePath = path.join(root, URL_FILTER_REL);
  let writeChain = Promise.resolve();

  async function readState() {
    const source = await fs.readFile(filterFilePath, "utf8");
    return {
      source,
      blockedDomains: extractDomainArrayFromSource(source, "BLOCKED_DOMAINS"),
      systemDomains: extractDomainArrayFromSource(
        source,
        "SYSTEM_IGNORED_DOMAINS",
      ),
    };
  }

  async function mutate(fn) {
    const run = writeChain.then(async () => {
      const state = await readState();
      const result = fn(state.blockedDomains);
      const updatedSource = replaceBlockedDomainsInSource(
        state.source,
        result.nextDomains,
      );
      const tempPath = `${filterFilePath}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tempPath, updatedSource, "utf8");
      await fs.rename(tempPath, filterFilePath);
      return {
        ...result.meta,
        blockedDomains: [...new Set(result.nextDomains)].sort((a, b) =>
          a.localeCompare(b),
        ),
        systemDomains: state.systemDomains,
      };
    });
    writeChain = run.catch(() => {});
    return run;
  }

  return async (req, res, next) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname !== "/api/manual-search/blocked") return next();

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    try {
      const host = req.headers.host || "";
      if (
        !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host) ||
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin && req.headers.origin !== `http://${host}`)
      ) {
        throw Object.assign(
          new Error(
            "Blocked domain management is available only from this local dashboard.",
          ),
          { status: 403 },
        );
      }

      if (req.method === "GET") {
        const { blockedDomains, systemDomains } = await readState();
        return res.end(JSON.stringify({ blockedDomains, systemDomains }));
      }

      if (req.method === "POST") {
        const body = await readJsonBody(req);
        const action = String(body.action || "").toLowerCase();

        if (action === "add") {
          if (Array.isArray(body.domains)) {
            const normalizedList = [
              ...new Set(
                body.domains.map(normalizeDomainInput).filter(Boolean),
              ),
            ];
            if (normalizedList.length === 0) {
              throw Object.assign(
                new Error(
                  "Provide at least one valid URL or domain name to block.",
                ),
                { status: 400 },
              );
            }
            const payload = await mutate((current) => {
              const currentSet = new Set(current);
              const added = [];
              const alreadyBlocked = [];
              for (const d of normalizedList) {
                if (currentSet.has(d)) alreadyBlocked.push(d);
                else {
                  currentSet.add(d);
                  added.push(d);
                }
              }
              return {
                nextDomains: [...currentSet],
                meta: { ok: true, added, alreadyBlocked },
              };
            });
            return res.end(JSON.stringify(payload));
          }

          const domain = normalizeDomainInput(
            body.urlOrDomain ?? body.domain ?? body.url,
          );
          if (!domain) {
            throw Object.assign(
              new Error("Provide a valid URL or domain name to block."),
              { status: 400 },
            );
          }
          const payload = await mutate((current) => {
            const exists = current.includes(domain);
            const nextDomains = exists ? current : [...current, domain];
            return {
              nextDomains,
              meta: { ok: true, domain, alreadyBlocked: exists },
            };
          });
          return res.end(JSON.stringify(payload));
        }

        if (action === "remove") {
          if (Array.isArray(body.domains)) {
            const targets = new Set();
            for (const item of body.domains) {
              const raw = String(item || "")
                .trim()
                .toLowerCase();
              const normalized = normalizeDomainInput(raw) || raw;
              if (raw) targets.add(raw);
              if (normalized) targets.add(normalized);
            }
            if (targets.size === 0) {
              throw Object.assign(
                new Error("Provide at least one domain name to unblock."),
                { status: 400 },
              );
            }
            const payload = await mutate((current) => {
              const removed = current.filter((d) => targets.has(d));
              const nextDomains = current.filter((d) => !targets.has(d));
              return { nextDomains, meta: { ok: true, removed } };
            });
            return res.end(JSON.stringify(payload));
          }

          const rawDomain = String(body.domain ?? body.urlOrDomain ?? "")
            .trim()
            .toLowerCase();
          const normalized = normalizeDomainInput(rawDomain) || rawDomain;
          if (!normalized) {
            throw Object.assign(
              new Error("Provide a domain name to unblock."),
              { status: 400 },
            );
          }
          const payload = await mutate((current) => {
            const nextDomains = current.filter(
              (d) => d !== normalized && d !== rawDomain,
            );
            const removed = nextDomains.length !== current.length;
            return {
              nextDomains,
              meta: { ok: true, domain: normalized, removed },
            };
          });
          return res.end(JSON.stringify(payload));
        }

        throw Object.assign(
          new Error('Unsupported action. Use "add" or "remove".'),
          { status: 400 },
        );
      }

      throw Object.assign(new Error("Method not allowed."), { status: 405 });
    } catch (error) {
      res.statusCode = error.status || 500;
      res.end(
        JSON.stringify({
          error: error.message || "Blocked domain request failed.",
        }),
      );
    }
  };
}

export function manualSearchBlockedPlugin(root) {
  const middleware = manualSearchBlockedMiddleware(root);
  return {
    name: "manual-search-blocked",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
