import crypto from "node:crypto";

export const SESSION_COOKIE = "vps_hub_session";

export function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashPassword(
  password,
  salt = crypto.randomBytes(16).toString("hex"),
) {
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, stored) {
  if (!password || !stored) return false;
  if (stored.startsWith("scrypt$")) {
    const [, salt, hex] = stored.split("$");
    if (!salt || !hex) return false;
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hex, "hex");
    return (
      derived.length === expected.length &&
      crypto.timingSafeEqual(derived, expected)
    );
  }
  const a = Buffer.from(String(password));
  const b = Buffer.from(String(stored));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return map;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        map[key] = decodeURIComponent(val);
      } catch {
        map[key] = val;
      }
    }
  }
  return map;
}

export function formatSessionCookie(
  token,
  { secure = false, maxAgeSeconds = 7 * 24 * 60 * 60 } = {},
) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie({ secure = false } = {}) {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export class HubAuth {
  constructor(
    db,
    { adminPassword = null, adminToken = null, allowNoAuth = false } = {},
  ) {
    this.db = db;
    this.allowNoAuth = Boolean(allowNoAuth);
    this.adminPasswordHash = adminPassword
      ? adminPassword.startsWith("scrypt$")
        ? adminPassword
        : hashPassword(adminPassword)
      : null;
    this.adminTokenHash = adminToken ? hashToken(adminToken) : null;
  }

  isAuthEnabled() {
    return (
      !this.allowNoAuth &&
      Boolean(this.adminPasswordHash || this.adminTokenHash)
    );
  }

  login(password) {
    if (!this.isAuthEnabled()) {
      const token = generateToken(32);
      this.db.createSession(hashToken(token), "admin");
      return { ok: true, token, username: "admin" };
    }
    const okPassword =
      this.adminPasswordHash &&
      verifyPassword(password, this.adminPasswordHash);
    const okToken =
      this.adminTokenHash && hashToken(password) === this.adminTokenHash;
    if (!okPassword && !okToken) {
      return { ok: false, error: "Invalid password or admin token." };
    }
    const token = generateToken(32);
    this.db.createSession(hashToken(token), "admin");
    return { ok: true, token, username: "admin" };
  }

  logout(req) {
    const cookies = parseCookies(req.headers.cookie);
    const sessionToken = cookies[SESSION_COOKIE];
    if (sessionToken) {
      this.db.deleteSession(hashToken(sessionToken));
    }
  }

  authenticateRequest(req) {
    if (!this.isAuthEnabled()) {
      return { authenticated: true, username: "admin", method: "local-open" };
    }

    // 1. Bearer / X-Hub-Token header (API / Vite proxy / CLI)
    const authHeader = req.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const headerToken =
      bearer ||
      (req.headers["x-hub-token"]
        ? String(req.headers["x-hub-token"]).trim()
        : "");
    if (headerToken) {
      const h = hashToken(headerToken);
      if (this.adminTokenHash && h === this.adminTokenHash) {
        return {
          authenticated: true,
          username: "admin",
          method: "admin-token",
        };
      }
      const sess = this.db.getSession(h);
      if (sess) {
        return {
          authenticated: true,
          username: sess.username,
          method: "bearer-session",
        };
      }
    }

    // 2. Query param token for WebSocket upgrade fallback if cookies unavailable
    try {
      const url = new URL(req.url, "http://localhost");
      const queryToken = url.searchParams.get("token");
      if (queryToken) {
        const h = hashToken(queryToken);
        if (this.adminTokenHash && h === this.adminTokenHash) {
          return {
            authenticated: true,
            username: "admin",
            method: "query-admin-token",
          };
        }
        const sess = this.db.getSession(h);
        if (sess) {
          return {
            authenticated: true,
            username: sess.username,
            method: "query-session",
          };
        }
      }
    } catch {
      // ignore invalid URL
    }

    // 3. Session cookie
    const cookies = parseCookies(req.headers.cookie);
    const sessionToken = cookies[SESSION_COOKIE];
    if (sessionToken) {
      const sess = this.db.getSession(hashToken(sessionToken));
      if (sess) {
        return {
          authenticated: true,
          username: sess.username,
          method: "cookie",
        };
      }
    }

    return { authenticated: false };
  }

  verifyAgentToken(serverId, token) {
    if (!serverId || !token) return null;
    const row = this.db.getServerRaw(serverId);
    if (!row) return null;
    const actual = Buffer.from(hashToken(token), "hex");
    const expected = Buffer.from(row.token_hash, "hex");
    if (
      actual.length !== expected.length ||
      !crypto.timingSafeEqual(actual, expected)
    ) {
      return null;
    }
    return row;
  }
}
