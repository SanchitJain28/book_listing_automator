import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { WebSocketServer } from "ws";
import { MSG, sanitizeServerId } from "../../vps-protocol/messages.js";
import { HubDatabase } from "./db.js";
import {
  HubAuth,
  clearSessionCookie,
  formatSessionCookie,
  generateToken,
  hashToken,
} from "./auth.js";
import { AgentRegistry } from "./agentRegistry.js";
import { ClientBroker } from "./clientBroker.js";
import { FleetCommandManager } from "./fleetCommands.js";
import { FileTransferBroker } from "./fileTransfer.js";
import { renderInstallScript } from "./installScript.js";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

async function readJsonBody(req, maxBytes = 256 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw Object.assign(new Error("Request body too large."), {
        status: 413,
      });
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Invalid JSON payload."), { status: 400 });
  }
}

async function readRawBody(req, maxBytes = 100 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw Object.assign(new Error("Upload exceeds maximum size (100 MB)."), {
        status: 413,
      });
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function sendJson(res, status, data, extraHeaders = {}) {
  if (res.headersSent) return;
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function resolveHubOrigin(req, configuredPublicUrl) {
  if (configuredPublicUrl) return configuredPublicUrl.replace(/\/$/, "");
  const proto =
    req.headers["x-forwarded-proto"] ||
    (req.socket?.encrypted ? "https" : "http");
  const host =
    req.headers["x-forwarded-host"] || req.headers.host || "127.0.0.1";
  return `${proto}://${host}`;
}

export function createHubServer({
  dbPath = ":memory:",
  host = "127.0.0.1",
  port = 8787,
  publicUrl = "",
  adminPassword = null,
  adminToken = null,
  allowNoAuth = false,
  staticDir = null,
  heartbeatMs = 15_000,
  staleMs = 45_000,
} = {}) {
  const db = new HubDatabase(dbPath);
  db.markAllOffline();
  const auth = new HubAuth(db, { adminPassword, adminToken, allowNoAuth });
  const registry = new AgentRegistry(db, auth, { heartbeatMs, staleMs });
  const broker = new ClientBroker(db, registry);
  const commands = new FleetCommandManager(db, registry, broker);
  const transfers = new FileTransferBroker(registry);

  const agentWss = new WebSocketServer({
    noServer: true,
    maxPayload: 8 * 1024 * 1024,
  });
  const clientWss = new WebSocketServer({
    noServer: true,
    maxPayload: 2 * 1024 * 1024,
  });

  agentWss.on("connection", (ws, req) => registry.handleConnection(ws, req));
  clientWss.on("connection", (ws) => broker.handleConnection(ws));

  const server = http.createServer(async (req, res) => {
    // Allow CORS for local Vite dev / cross-origin dashboard with credentials
    const origin = req.headers.origin;
    if (
      origin &&
      (/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(
        origin,
      ) ||
        (publicUrl && origin === publicUrl.replace(/\/$/, "")))
    ) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Hub-Token",
      );
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PATCH, PUT, DELETE, OPTIONS",
      );
      res.setHeader("Vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url, "http://localhost");
    const pathname = url.pathname;
    const isSecure =
      (req.headers["x-forwarded-proto"] || "").includes("https") ||
      Boolean(req.socket?.encrypted);

    try {
      // --- Public / Agent endpoints ---
      if (req.method === "GET" && pathname === "/health") {
        return sendJson(res, 200, {
          ok: true,
          status: "healthy",
          onlineAgents: registry.agents.size,
          totalServers: db.listServers().length,
          connectedClients: broker.clients.size,
          uptimeSec: Math.round(process.uptime()),
        });
      }

      if (req.method === "GET" && pathname === "/install.sh") {
        const script = renderInstallScript(resolveHubOrigin(req, publicUrl));
        res.writeHead(200, {
          "Content-Type": "text/x-shellscript; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(script);
        return;
      }

      // Agent out-of-band file transfer relay (authenticated by one-time transfer secret)
      const transferMatch = pathname.match(
        /^\/api\/transfers\/([a-zA-Z0-9_-]+)$/,
      );
      if (transferMatch) {
        const transferId = transferMatch[1];
        if (req.method === "PUT")
          return transfers.handleAgentUpload(transferId, req, res);
        if (req.method === "GET")
          return transfers.handleAgentDownload(transferId, req, res);
      }

      // Agent enrollment (authenticated by one-time enrollment token)
      if (req.method === "POST" && pathname === "/api/enroll") {
        const body = await readJsonBody(req);
        const rawToken = String(body.token || "").trim();
        if (!rawToken)
          throw Object.assign(new Error("Enrollment token is required."), {
            status: 400,
          });
        const consumed = db.consumeEnrollmentToken(hashToken(rawToken));
        if (!consumed)
          throw Object.assign(
            new Error("Invalid, used, or expired enrollment token."),
            { status: 401 },
          );

        const requestedId = sanitizeServerId(
          consumed.serverId || body.serverId || body.name || body.hostname,
        );
        const serverId = requestedId || `vps-${generateToken(4).toLowerCase()}`;
        const serverName = String(consumed.name || body.name || serverId)
          .trim()
          .slice(0, 80);
        const agentToken = generateToken(32);

        const created = db.upsertServer({
          id: serverId,
          name: serverName,
          tags: consumed.tags || [],
          tokenHash: hashToken(agentToken),
          hostname: String(body.hostname || "").slice(0, 120),
          osInfo: String(body.osInfo || "").slice(0, 120),
        });
        const activity = db.recordActivity({
          serverId,
          event: "server_enrolled",
          level: "info",
          message: `Enrolled server ${serverName} (${serverId})`,
        });
        broker.broadcast(MSG.SERVER_UPDATE, { server: created });
        broker.broadcast(MSG.ACTIVITY_EVENT, { activity });

        return sendJson(res, 201, {
          ok: true,
          serverId,
          name: serverName,
          agentToken,
        });
      }

      // --- Auth endpoints ---
      if (req.method === "GET" && pathname === "/api/auth/me") {
        const authResult = auth.authenticateRequest(req);
        return sendJson(res, 200, {
          authEnabled: auth.isAuthEnabled(),
          authenticated: authResult.authenticated,
          username: authResult.username || null,
        });
      }

      if (req.method === "POST" && pathname === "/api/auth/login") {
        const body = await readJsonBody(req);
        const result = auth.login(body.password || body.token || "");
        if (!result.ok) {
          return sendJson(res, 401, { error: result.error });
        }
        return sendJson(
          res,
          200,
          { ok: true, username: result.username, token: result.token },
          {
            "Set-Cookie": formatSessionCookie(result.token, {
              secure: isSecure,
            }),
          },
        );
      }

      if (req.method === "POST" && pathname === "/api/auth/logout") {
        auth.logout(req);
        return sendJson(
          res,
          200,
          { ok: true },
          { "Set-Cookie": clearSessionCookie({ secure: isSecure }) },
        );
      }

      // --- Protected API endpoints ---
      if (pathname.startsWith("/api/")) {
        const authResult = auth.authenticateRequest(req);
        if (!authResult.authenticated) {
          return sendJson(res, 401, { error: "Authentication required." });
        }

        // List servers
        if (req.method === "GET" && pathname === "/api/servers") {
          return sendJson(res, 200, { servers: db.listServers() });
        }

        // Create one-time enrollment token
        if (req.method === "POST" && pathname === "/api/servers/enroll-token") {
          const body = await readJsonBody(req);
          const rawToken = generateToken(24);
          const serverId = body.serverId
            ? sanitizeServerId(body.serverId)
            : null;
          const name = body.name ? String(body.name).trim().slice(0, 80) : null;
          const tags = Array.isArray(body.tags)
            ? body.tags.map((t) => String(t).trim()).filter(Boolean)
            : [];
          const ttlMs = Math.min(
            Math.max(Number(body.ttlMinutes || 30) * 60_000, 60_000),
            24 * 3600_000,
          );
          const { expiresAt } = db.createEnrollmentToken(hashToken(rawToken), {
            serverId,
            name,
            tags,
            ttlMs,
          });
          const hubOrigin = resolveHubOrigin(req, publicUrl);
          const flagParts = [`--token ${rawToken}`];
          if (name) flagParts.push(`--name ${JSON.stringify(name)}`);
          if (serverId) flagParts.push(`--id ${serverId}`);
          const installCommand = `curl -fsSL ${hubOrigin}/install.sh | sudo bash -s -- ${flagParts.join(" ")}`;
          return sendJson(res, 201, {
            ok: true,
            token: rawToken,
            expiresAt,
            installCommand,
          });
        }

        // Direct server registration (for automated SSH bootstrap or testing)
        if (req.method === "POST" && pathname === "/api/servers/register") {
          const body = await readJsonBody(req);
          const serverId = sanitizeServerId(body.id || body.name);
          if (!serverId)
            throw Object.assign(
              new Error("Valid server id or name required."),
              { status: 400 },
            );
          const agentToken = generateToken(32);
          const serverObj = db.upsertServer({
            id: serverId,
            name: String(body.name || serverId)
              .trim()
              .slice(0, 80),
            tags: Array.isArray(body.tags) ? body.tags : [],
            tokenHash: hashToken(agentToken),
          });
          broker.broadcast(MSG.SERVER_UPDATE, { server: serverObj });
          return sendJson(res, 201, {
            ok: true,
            server: serverObj,
            agentToken,
          });
        }

        // Update or delete a server
        const serverMatch = pathname.match(
          /^\/api\/servers\/([a-zA-Z0-9_-]+)$/,
        );
        if (serverMatch) {
          const serverId = serverMatch[1];
          if (req.method === "GET") {
            const s = db.getServer(serverId);
            if (!s)
              throw Object.assign(new Error("Server not found."), {
                status: 404,
              });
            return sendJson(res, 200, { server: s });
          }
          if (req.method === "PATCH") {
            const body = await readJsonBody(req);
            const updated = db.updateServerMeta(serverId, {
              name: body.name,
              tags: body.tags,
            });
            if (!updated)
              throw Object.assign(new Error("Server not found."), {
                status: 404,
              });
            broker.broadcast(MSG.SERVER_UPDATE, { server: updated });
            return sendJson(res, 200, { ok: true, server: updated });
          }
          if (req.method === "DELETE") {
            registry.disconnectAgent(serverId, "Server deleted");
            const deleted = db.deleteServer(serverId);
            if (!deleted)
              throw Object.assign(new Error("Server not found."), {
                status: 404,
              });
            broker.broadcast(MSG.FLEET_SNAPSHOT, {
              servers: db.listServers(),
              hubTime: Date.now(),
            });
            return sendJson(res, 200, { ok: true });
          }
        }

        // Rotate agent token
        const rotateMatch = pathname.match(
          /^\/api\/servers\/([a-zA-Z0-9_-]+)\/rotate-token$/,
        );
        if (rotateMatch && req.method === "POST") {
          const serverId = rotateMatch[1];
          const newToken = generateToken(32);
          if (!db.rotateServerToken(serverId, hashToken(newToken))) {
            throw Object.assign(new Error("Server not found."), {
              status: 404,
            });
          }
          registry.disconnectAgent(serverId, "Token rotated");
          return sendJson(res, 200, {
            ok: true,
            serverId,
            agentToken: newToken,
          });
        }

        // List available log sources on a VPS
        const logSourcesMatch = pathname.match(
          /^\/api\/servers\/([a-zA-Z0-9_-]+)\/logs\/sources$/,
        );
        if (logSourcesMatch && req.method === "GET") {
          const serverId = logSourcesMatch[1];
          const result = await registry.request(
            serverId,
            MSG.LOGS_SOURCES_LIST,
            {},
            { timeoutMs: 12_000 },
          );
          return sendJson(res, 200, { ok: true, serverId, ...result });
        }

        // File browser: list directory
        const filesMatch = pathname.match(
          /^\/api\/servers\/([a-zA-Z0-9_-]+)\/files$/,
        );
        if (filesMatch && req.method === "GET") {
          const serverId = filesMatch[1];
          const dir = url.searchParams.get("path") || "";
          const result = await registry.request(
            serverId,
            MSG.FS_LIST,
            { path: dir },
            { timeoutMs: 15_000 },
          );
          return sendJson(res, 200, { ok: true, serverId, ...result });
        }

        // File download (out-of-band HTTP stream)
        const fileDownloadMatch = pathname.match(
          /^\/api\/servers\/([a-zA-Z0-9_-]+)\/files\/download$/,
        );
        if (fileDownloadMatch && req.method === "GET") {
          const serverId = fileDownloadMatch[1];
          const remotePath = url.searchParams.get("path") || "";
          if (!remotePath)
            throw Object.assign(
              new Error('Query parameter "path" is required.'),
              { status: 400 },
            );
          await transfers.streamDownloadFromAgent({
            serverId,
            remotePath,
            hubBaseUrl: resolveHubOrigin(req, publicUrl),
            res,
          });
          return;
        }

        // File upload to 1 or multiple VPSes
        const fileUploadMatch = pathname.match(
          /^\/api\/servers\/([a-zA-Z0-9_-]+)\/files\/upload$/,
        );
        if (fileUploadMatch && req.method === "POST") {
          const serverId = fileUploadMatch[1];
          const remotePath = url.searchParams.get("path") || "";
          if (!remotePath)
            throw Object.assign(
              new Error('Query parameter "path" is required.'),
              { status: 400 },
            );
          const bodyBuffer = await readRawBody(req);
          const result = await transfers.streamUploadToAgent({
            serverId,
            remotePath,
            hubBaseUrl: resolveHubOrigin(req, publicUrl),
            bodyBuffer,
          });
          const activity = db.recordActivity({
            serverId,
            event: "file_upload",
            level: "info",
            message: `Uploaded ${remotePath} (${result.bytes} bytes)`,
          });
          broker.broadcast(MSG.ACTIVITY_EVENT, { activity });
          return sendJson(res, 200, result);
        }

        // Trigger safe agent self-update
        const updateMatch = pathname.match(
          /^\/api\/servers\/([a-zA-Z0-9_-]+)\/update-agent$/,
        );
        if (updateMatch && req.method === "POST") {
          const serverId = updateMatch[1];
          const body = await readJsonBody(req);
          if (!registry.isOnline(serverId)) {
            throw Object.assign(new Error(`Server ${serverId} is offline.`), {
              status: 503,
            });
          }
          registry.send(serverId, MSG.AGENT_UPDATE, {
            branch: body.branch || "main",
          });
          return sendJson(res, 202, {
            ok: true,
            serverId,
            message: "Update command sent to agent.",
          });
        }

        // Command execution & history
        if (req.method === "GET" && pathname === "/api/commands") {
          const limit = Number(url.searchParams.get("limit") || 50);
          return sendJson(res, 200, { runs: db.listCommandRuns(limit) });
        }

        if (req.method === "POST" && pathname === "/api/commands/exec") {
          const body = await readJsonBody(req);
          const run = commands.execute({
            command: body.command,
            serverIds: body.serverIds || (body.serverId ? [body.serverId] : []),
            cwd: body.cwd || "",
            preset: body.preset || "",
            timeoutMs: body.timeoutMs,
            confirmDangerous: Boolean(body.confirmDangerous),
            initiatedBy: authResult.username || "admin",
          });
          return sendJson(res, 202, { ok: true, run });
        }

        const cmdRunMatch = pathname.match(
          /^\/api\/commands\/([a-zA-Z0-9_-]+)$/,
        );
        if (cmdRunMatch && req.method === "GET") {
          const run = db.getCommandRun(cmdRunMatch[1]);
          if (!run)
            throw Object.assign(new Error("Command run not found."), {
              status: 404,
            });
          return sendJson(res, 200, { run });
        }

        const cmdCancelMatch = pathname.match(
          /^\/api\/commands\/([a-zA-Z0-9_-]+)\/cancel$/,
        );
        if (cmdCancelMatch && req.method === "POST") {
          const body = await readJsonBody(req);
          const result = commands.cancel(cmdCancelMatch[1], {
            serverId: body.serverId || null,
          });
          return sendJson(res, 200, { ok: true, ...result });
        }

        // Saved command templates
        if (req.method === "GET" && pathname === "/api/saved-commands") {
          return sendJson(res, 200, { commands: db.listSavedCommands() });
        }

        if (req.method === "POST" && pathname === "/api/saved-commands") {
          const body = await readJsonBody(req);
          if (!body.name || !body.command) {
            throw Object.assign(
              new Error("Both name and command are required."),
              { status: 400 },
            );
          }
          const created = db.createSavedCommand(body);
          return sendJson(res, 201, { ok: true, command: created });
        }

        const savedDelMatch = pathname.match(
          /^\/api\/saved-commands\/([a-zA-Z0-9_-]+)$/,
        );
        if (savedDelMatch && req.method === "DELETE") {
          const deleted = db.deleteSavedCommand(savedDelMatch[1]);
          if (!deleted)
            throw Object.assign(new Error("Saved command not found."), {
              status: 404,
            });
          return sendJson(res, 200, { ok: true });
        }

        // Activity log
        if (req.method === "GET" && pathname === "/api/activity") {
          const serverId = url.searchParams.get("serverId") || null;
          const limit = Number(url.searchParams.get("limit") || 100);
          return sendJson(res, 200, {
            entries: db.listActivity({ serverId, limit }),
          });
        }

        return sendJson(res, 404, {
          error: `Unknown API route: ${req.method} ${pathname}`,
        });
      }

      // --- Optional static dashboard serving ---
      if (staticDir && req.method === "GET") {
        const cleanRel =
          pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        const resolvedRoot = path.resolve(staticDir);
        const target = path.resolve(resolvedRoot, cleanRel);
        if (target.startsWith(resolvedRoot)) {
          try {
            const stat = await fs.stat(target);
            if (stat.isFile()) {
              const ext = path.extname(target).toLowerCase();
              const buf = await fs.readFile(target);
              res.writeHead(200, {
                "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
              });
              res.end(buf);
              return;
            }
          } catch {
            // Fall through to SPA index.html
          }
          try {
            const indexHtml = await fs.readFile(
              path.join(resolvedRoot, "index.html"),
            );
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(indexHtml);
            return;
          } catch {
            // Fall through to 404
          }
        }
      }

      return sendJson(res, 404, { error: "Not found." });
    } catch (error) {
      return sendJson(res, error.status || 500, {
        error: error.message || "Internal hub error.",
        code: error.code || undefined,
        reasons: error.reasons || undefined,
      });
    }
  });

  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/ws/agent") {
      agentWss.handleUpgrade(req, socket, head, (ws) => {
        agentWss.emit("connection", ws, req);
      });
      return;
    }

    if (url.pathname === "/ws/client") {
      const authResult = auth.authenticateRequest(req);
      if (!authResult.authenticated) {
        socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }
      clientWss.handleUpgrade(req, socket, head, (ws) => {
        clientWss.emit("connection", ws, req);
      });
      return;
    }

    socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    socket.destroy();
  });

  async function start() {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, host, () => {
        server.off("error", reject);
        resolve();
      });
    });
    const addr = server.address();
    return {
      host: addr.address,
      port: addr.port,
      httpUrl: `http://${addr.address === "0.0.0.0" ? "127.0.0.1" : addr.address}:${addr.port}`,
      wsAgentUrl: `ws://${addr.address === "0.0.0.0" ? "127.0.0.1" : addr.address}:${addr.port}/ws/agent`,
      wsClientUrl: `ws://${addr.address === "0.0.0.0" ? "127.0.0.1" : addr.address}:${addr.port}/ws/client`,
    };
  }

  async function close() {
    transfers.close();
    broker.close();
    registry.close();
    agentWss.close();
    clientWss.close();
    await new Promise((resolve) => server.close(() => resolve()));
    db.close();
  }

  return {
    server,
    db,
    auth,
    registry,
    broker,
    commands,
    transfers,
    start,
    close,
  };
}
