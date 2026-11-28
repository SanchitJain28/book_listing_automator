import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { makeId } from '../../vps-protocol/messages.js';

const DEFAULT_SAVED_COMMANDS = [
  {
    id: 'preset_git_pull',
    name: 'Git Pull (main)',
    command: 'git pull --ff-only origin main && git rev-parse --short HEAD',
    description: 'Pull latest repo changes cleanly and print current commit',
    cwd: '',
    requires_confirm: 0,
  },
  {
    id: 'preset_tmux_ls',
    name: 'List Tmux Sessions',
    command: 'tmux ls 2>/dev/null || echo "No active tmux sessions"',
    description: 'Show all running tmux sessions on the VPS',
    cwd: '',
    requires_confirm: 0,
  },
  {
    id: 'preset_disk_mem',
    name: 'Disk & Memory Summary',
    command: 'df -h / && echo "---" && free -h && echo "---" && uptime',
    description: 'Quick disk, RAM, and load average snapshot',
    cwd: '',
    requires_confirm: 0,
  },
  {
    id: 'preset_node_procs',
    name: 'List Scraper / Node Processes',
    command: 'ps -eo pid,ppid,%cpu,%mem,etime,args --sort=-%mem | grep -E "node|chrom|python" | grep -v grep | head -n 30',
    description: 'Inspect active Node.js, Chromium, and Python scraper processes',
    cwd: '',
    requires_confirm: 0,
  },
  {
    id: 'preset_npm_install',
    name: 'NPM Install Dependencies',
    command: 'npm install --no-audit --no-fund',
    description: 'Sync Node.js packages in project directory',
    cwd: '',
    requires_confirm: 0,
  },
];

export class HubDatabase {
  constructor(dbPath = ':memory:') {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.dbPath = dbPath;
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.migrate();
  }

  migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS servers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        token_hash TEXT NOT NULL,
        hostname TEXT DEFAULT '',
        ip TEXT DEFAULT '',
        os_info TEXT DEFAULT '',
        agent_version TEXT DEFAULT '',
        git_commit TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'offline',
        rtt_ms INTEGER,
        last_seen_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS enrollment_tokens (
        token_hash TEXT PRIMARY KEY,
        server_id TEXT,
        name TEXT,
        tags_json TEXT NOT NULL DEFAULT '[]',
        expires_at INTEGER NOT NULL,
        used_at INTEGER,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS telemetry_latest (
        server_id TEXT PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
        payload_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS command_runs (
        id TEXT PRIMARY KEY,
        command TEXT NOT NULL,
        preset TEXT DEFAULT '',
        cwd TEXT DEFAULT '',
        initiated_by TEXT DEFAULT 'admin',
        target_count INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'running',
        created_at INTEGER NOT NULL,
        completed_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS command_targets (
        run_id TEXT NOT NULL REFERENCES command_runs(id) ON DELETE CASCADE,
        server_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        exit_code INTEGER,
        signal TEXT,
        duration_ms INTEGER,
        output_tail TEXT NOT NULL DEFAULT '',
        started_at INTEGER,
        finished_at INTEGER,
        PRIMARY KEY (run_id, server_id)
      );

      CREATE TABLE IF NOT EXISTS saved_commands (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        command TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        cwd TEXT NOT NULL DEFAULT '',
        requires_confirm INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS activity_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id TEXT,
        event TEXT NOT NULL,
        level TEXT NOT NULL DEFAULT 'info',
        message TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_events(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_activity_server ON activity_events(server_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cmd_runs_created ON command_runs(created_at DESC);
    `);

    const now = Date.now();
    const insertPreset = this.db.prepare(`
      INSERT OR IGNORE INTO saved_commands (id, name, command, description, cwd, requires_confirm, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const preset of DEFAULT_SAVED_COMMANDS) {
      insertPreset.run(
        preset.id,
        preset.name,
        preset.command,
        preset.description,
        preset.cwd,
        preset.requires_confirm,
        now,
      );
    }
  }

  close() {
    this.db.close();
  }

  // --- Sessions ---
  createSession(tokenHash, username, ttlMs = 7 * 24 * 60 * 60 * 1000) {
    const now = Date.now();
    this.db
      .prepare('INSERT INTO sessions (token_hash, username, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .run(tokenHash, username, now + ttlMs, now);
    this.db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  }

  getSession(tokenHash) {
    const row = this.db
      .prepare('SELECT token_hash, username, expires_at, created_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash);
    if (!row) return null;
    if (row.expires_at < Date.now()) {
      this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }
    return row;
  }

  deleteSession(tokenHash) {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  // --- Enrollment Tokens ---
  createEnrollmentToken(tokenHash, { serverId = null, name = null, tags = [], ttlMs = 15 * 60 * 1000 } = {}) {
    const now = Date.now();
    this.db
      .prepare(
        'INSERT INTO enrollment_tokens (token_hash, server_id, name, tags_json, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)',
      )
      .run(tokenHash, serverId, name, JSON.stringify(tags), now + ttlMs, now);
    this.db.prepare('DELETE FROM enrollment_tokens WHERE expires_at < ? AND used_at IS NULL').run(now - 3600_000);
    return { expiresAt: now + ttlMs };
  }

  consumeEnrollmentToken(tokenHash) {
    const now = Date.now();
    const row = this.db
      .prepare('SELECT * FROM enrollment_tokens WHERE token_hash = ?')
      .get(tokenHash);
    if (!row || row.used_at !== null || row.expires_at < now) return null;
    const res = this.db
      .prepare('UPDATE enrollment_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL')
      .run(now, tokenHash);
    if (!res.changes) return null;
    return {
      serverId: row.server_id,
      name: row.name,
      tags: safeParseJson(row.tags_json, []),
    };
  }

  // --- Servers ---
  upsertServer({ id, name, tags = [], tokenHash, hostname = '', ip = '', osInfo = '', agentVersion = '', gitCommit = '' }) {
    const now = Date.now();
    const existing = this.getServerRaw(id);
    if (existing) {
      this.db
        .prepare(
          `UPDATE servers SET name = ?, tags_json = ?, token_hash = ?, hostname = COALESCE(NULLIF(?, ''), hostname),
           ip = COALESCE(NULLIF(?, ''), ip), os_info = COALESCE(NULLIF(?, ''), os_info),
           agent_version = COALESCE(NULLIF(?, ''), agent_version), git_commit = COALESCE(NULLIF(?, ''), git_commit),
           updated_at = ? WHERE id = ?`,
        )
        .run(name || existing.name, JSON.stringify(tags), tokenHash, hostname, ip, osInfo, agentVersion, gitCommit, now, id);
    } else {
      this.db
        .prepare(
          `INSERT INTO servers (id, name, tags_json, token_hash, hostname, ip, os_info, agent_version, git_commit, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'offline', ?, ?)`,
        )
        .run(id, name || id, JSON.stringify(tags), tokenHash, hostname, ip, osInfo, agentVersion, gitCommit, now, now);
    }
    return this.getServer(id);
  }

  getServerRaw(id) {
    return this.db.prepare('SELECT * FROM servers WHERE id = ?').get(id) || null;
  }

  getServer(id) {
    const row = this.getServerRaw(id);
    if (!row) return null;
    const tel = this.db.prepare('SELECT payload_json, updated_at FROM telemetry_latest WHERE server_id = ?').get(id);
    return formatServerRow(row, tel);
  }

  listServers() {
    const rows = this.db
      .prepare(
        `SELECT s.*, t.payload_json AS telemetry_json, t.updated_at AS telemetry_updated_at
         FROM servers s
         LEFT JOIN telemetry_latest t ON t.server_id = s.id
         ORDER BY s.name ASC, s.id ASC`,
      )
      .all();
    return rows.map(row =>
      formatServerRow(
        row,
        row.telemetry_json ? { payload_json: row.telemetry_json, updated_at: row.telemetry_updated_at } : null,
      ),
    );
  }

  updateServerMeta(id, { name, tags }) {
    const existing = this.getServerRaw(id);
    if (!existing) return null;
    const nextName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : existing.name;
    const nextTags = Array.isArray(tags)
      ? [...new Set(tags.map(t => String(t).trim().slice(0, 32)).filter(Boolean))].slice(0, 12)
      : safeParseJson(existing.tags_json, []);
    this.db
      .prepare('UPDATE servers SET name = ?, tags_json = ?, updated_at = ? WHERE id = ?')
      .run(nextName, JSON.stringify(nextTags), Date.now(), id);
    return this.getServer(id);
  }

  rotateServerToken(id, newTokenHash) {
    const res = this.db
      .prepare('UPDATE servers SET token_hash = ?, updated_at = ? WHERE id = ?')
      .run(newTokenHash, Date.now(), id);
    return res.changes > 0;
  }

  deleteServer(id) {
    const res = this.db.prepare('DELETE FROM servers WHERE id = ?').run(id);
    return res.changes > 0;
  }

  markServerConnected(id, { hostname, ip, osInfo, agentVersion, gitCommit }) {
    const now = Date.now();
    this.db
      .prepare(
        `UPDATE servers
         SET status = 'online',
             hostname = COALESCE(NULLIF(?, ''), hostname),
             ip = COALESCE(NULLIF(?, ''), ip),
             os_info = COALESCE(NULLIF(?, ''), os_info),
             agent_version = COALESCE(NULLIF(?, ''), agent_version),
             git_commit = COALESCE(NULLIF(?, ''), git_commit),
             last_seen_at = ?,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(hostname || '', ip || '', osInfo || '', agentVersion || '', gitCommit || '', now, now, id);
    return this.getServer(id);
  }

  markServerHeartbeat(id, rttMs) {
    const now = Date.now();
    this.db
      .prepare('UPDATE servers SET status = ?, rtt_ms = ?, last_seen_at = ?, updated_at = ? WHERE id = ?')
      .run('online', typeof rttMs === 'number' ? Math.round(rttMs) : null, now, now, id);
  }

  markServerOffline(id) {
    const now = Date.now();
    this.db
      .prepare('UPDATE servers SET status = ?, updated_at = ? WHERE id = ?')
      .run('offline', now, id);
    return this.getServer(id);
  }

  markAllOffline() {
    this.db.prepare("UPDATE servers SET status = 'offline'").run();
  }

  // --- Telemetry ---
  saveTelemetry(serverId, payload) {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO telemetry_latest (server_id, payload_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(server_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`,
      )
      .run(serverId, JSON.stringify(payload), now);
    if (payload?.gitCommit) {
      this.db
        .prepare('UPDATE servers SET git_commit = ?, last_seen_at = ?, updated_at = ? WHERE id = ?')
        .run(String(payload.gitCommit).slice(0, 64), now, now, serverId);
    } else {
      this.db.prepare('UPDATE servers SET last_seen_at = ? WHERE id = ?').run(now, serverId);
    }
  }

  // --- Command Runs & Audit ---
  createCommandRun({ id, command, preset = '', cwd = '', initiatedBy = 'admin', serverIds = [] }) {
    const runId = id || makeId('run');
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO command_runs (id, command, preset, cwd, initiated_by, target_count, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'running', ?)`,
      )
      .run(runId, command, preset, cwd, initiatedBy, serverIds.length, now);
    const insTarget = this.db.prepare(
      `INSERT INTO command_targets (run_id, server_id, status, started_at) VALUES (?, ?, 'pending', ?)`,
    );
    for (const serverId of serverIds) {
      insTarget.run(runId, serverId, now);
    }
    this.pruneCommands();
    return this.getCommandRun(runId);
  }

  updateCommandTarget(runId, serverId, { status, exitCode, signal, durationMs, outputAppend }) {
    const existing = this.db
      .prepare('SELECT * FROM command_targets WHERE run_id = ? AND server_id = ?')
      .get(runId, serverId);
    if (!existing) return null;
    const nextStatus = status || existing.status;
    let nextOutput = existing.output_tail || '';
    if (outputAppend) {
      nextOutput = (nextOutput + outputAppend).slice(-64 * 1024);
    }
    const isTerminal = ['completed', 'failed', 'cancelled', 'offline', 'timeout'].includes(nextStatus);
    const finishedAt = isTerminal ? Date.now() : existing.finished_at;
    this.db
      .prepare(
        `UPDATE command_targets
         SET status = ?, exit_code = ?, signal = ?, duration_ms = ?, output_tail = ?, finished_at = ?
         WHERE run_id = ? AND server_id = ?`,
      )
      .run(
        nextStatus,
        exitCode !== undefined ? exitCode : existing.exit_code,
        signal !== undefined ? signal : existing.signal,
        durationMs !== undefined ? durationMs : existing.duration_ms,
        nextOutput,
        finishedAt,
        runId,
        serverId,
      );

    // Recompute parent run status if all targets are terminal
    const targets = this.db.prepare('SELECT status FROM command_targets WHERE run_id = ?').all(runId);
    const allDone = targets.length > 0 && targets.every(t => ['completed', 'failed', 'cancelled', 'offline', 'timeout'].includes(t.status));
    if (allDone) {
      const anyFailed = targets.some(t => t.status !== 'completed');
      const runStatus = anyFailed ? (targets.every(t => t.status === 'cancelled') ? 'cancelled' : 'completed_with_errors') : 'completed';
      this.db
        .prepare('UPDATE command_runs SET status = ?, completed_at = ? WHERE id = ?')
        .run(runStatus, Date.now(), runId);
    }
    return this.getCommandRun(runId);
  }

  getCommandRun(runId) {
    const run = this.db.prepare('SELECT * FROM command_runs WHERE id = ?').get(runId);
    if (!run) return null;
    const targets = this.db
      .prepare('SELECT * FROM command_targets WHERE run_id = ? ORDER BY server_id ASC')
      .all(runId);
    return {
      id: run.id,
      command: run.command,
      preset: run.preset,
      cwd: run.cwd,
      initiatedBy: run.initiated_by,
      targetCount: run.target_count,
      status: run.status,
      createdAt: run.created_at,
      completedAt: run.completed_at,
      targets: targets.map(t => ({
        serverId: t.server_id,
        status: t.status,
        exitCode: t.exit_code,
        signal: t.signal,
        durationMs: t.duration_ms,
        outputTail: t.output_tail,
        startedAt: t.started_at,
        finishedAt: t.finished_at,
      })),
    };
  }

  listCommandRuns(limit = 50) {
    const runs = this.db
      .prepare('SELECT id FROM command_runs ORDER BY created_at DESC LIMIT ?')
      .all(Math.min(Math.max(Number(limit) || 50, 1), 200));
    return runs.map(r => this.getCommandRun(r.id));
  }

  pruneCommands() {
    this.db.exec(`
      DELETE FROM command_runs
      WHERE id NOT IN (SELECT id FROM command_runs ORDER BY created_at DESC LIMIT 500)
    `);
  }

  // --- Saved Commands ---
  listSavedCommands() {
    return this.db
      .prepare('SELECT id, name, command, description, cwd, requires_confirm, created_at FROM saved_commands ORDER BY created_at ASC')
      .all()
      .map(r => ({
        id: r.id,
        name: r.name,
        command: r.command,
        description: r.description,
        cwd: r.cwd,
        requiresConfirm: Boolean(r.requires_confirm),
        createdAt: r.created_at,
      }));
  }

  createSavedCommand({ name, command, description = '', cwd = '', requiresConfirm = false }) {
    const id = makeId('preset');
    const now = Date.now();
    this.db
      .prepare(
        'INSERT INTO saved_commands (id, name, command, description, cwd, requires_confirm, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(id, name.trim().slice(0, 80), command.trim(), description.trim().slice(0, 240), cwd.trim().slice(0, 240), requiresConfirm ? 1 : 0, now);
    return { id, name: name.trim(), command: command.trim(), description: description.trim(), cwd: cwd.trim(), requiresConfirm: Boolean(requiresConfirm), createdAt: now };
  }

  deleteSavedCommand(id) {
    const res = this.db.prepare('DELETE FROM saved_commands WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // --- Activity ---
  recordActivity({ serverId = null, event, level = 'info', message }) {
    const now = Date.now();
    const res = this.db
      .prepare('INSERT INTO activity_events (server_id, event, level, message, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(serverId, event, level, String(message || '').slice(0, 2000), now);
    // Occasional lightweight prune
    if (Number(res.lastInsertRowid) % 100 === 0) {
      this.db.exec(
        'DELETE FROM activity_events WHERE id NOT IN (SELECT id FROM activity_events ORDER BY id DESC LIMIT 5000)',
      );
    }
    return {
      id: Number(res.lastInsertRowid),
      serverId,
      event,
      level,
      message: String(message || '').slice(0, 2000),
      createdAt: now,
    };
  }

  listActivity({ serverId = null, limit = 100 } = {}) {
    const cap = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const rows = serverId
      ? this.db
          .prepare('SELECT * FROM activity_events WHERE server_id = ? ORDER BY id DESC LIMIT ?')
          .all(serverId, cap)
      : this.db.prepare('SELECT * FROM activity_events ORDER BY id DESC LIMIT ?').all(cap);
    return rows.map(r => ({
      id: r.id,
      serverId: r.server_id,
      event: r.event,
      level: r.level,
      message: r.message,
      createdAt: r.created_at,
    }));
  }
}

function safeParseJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

function formatServerRow(row, tel) {
  return {
    id: row.id,
    name: row.name,
    tags: safeParseJson(row.tags_json, []),
    hostname: row.hostname || '',
    ip: row.ip || '',
    osInfo: row.os_info || '',
    agentVersion: row.agent_version || '',
    gitCommit: row.git_commit || '',
    status: row.status || 'offline',
    rttMs: row.rtt_ms ?? null,
    lastSeenAt: row.last_seen_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    telemetry: tel ? safeParseJson(tel.payload_json, null) : null,
    telemetryUpdatedAt: tel?.updated_at ?? null,
  };
}
