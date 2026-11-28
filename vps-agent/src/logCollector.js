import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { MSG } from '../../vps-protocol/messages.js';
import { redactText } from '../../vps-protocol/redact.js';

const execFileAsync = promisify(execFile);
const FLUSH_INTERVAL_MS = 60;
const MAX_BATCH_BYTES = 32 * 1024;
const INITIAL_TAIL_BYTES = 128 * 1024;

export class LogCollector {
  constructor({ projectRoot, stateDir, allowedLogRoots = null, getSecrets = () => [], emit }) {
    this.projectRoot = path.resolve(projectRoot || process.cwd());
    this.stateDir = stateDir ? path.resolve(stateDir) : null;
    this.allowedLogRoots = (allowedLogRoots || [this.projectRoot, '/var/log']).map(r => path.resolve(r));
    this.getSecrets = getSecrets;
    this.emit = emit;
    this.streams = new Map(); // streamId -> controller
    this.offsets = new Map(); // absPath -> { dev, ino, offset }
    this.offsetSaveTimer = null;
    this.loadOffsetsSync();
  }

  offsetsFile() {
    return this.stateDir ? path.join(this.stateDir, 'offsets.json') : null;
  }

  loadOffsetsSync() {
    const file = this.offsetsFile();
    if (!file) return;
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [k, v] of Object.entries(raw || {})) {
        if (v && typeof v.offset === 'number') this.offsets.set(k, v);
      }
    } catch {
      // Ignore missing offsets file
    }
  }

  scheduleSaveOffsets() {
    const file = this.offsetsFile();
    if (!file || this.offsetSaveTimer) return;
    this.offsetSaveTimer = setTimeout(async () => {
      this.offsetSaveTimer = null;
      try {
        await fsp.mkdir(path.dirname(file), { recursive: true });
        const obj = Object.fromEntries(this.offsets);
        const tmp = `${file}.tmp`;
        await fsp.writeFile(tmp, JSON.stringify(obj), { mode: 0o600 });
        await fsp.rename(tmp, file);
      } catch {
        // Non-fatal
      }
    }, 1000);
    this.offsetSaveTimer.unref?.();
  }

  async resolveAllowedLogPath(target) {
    if (!target || typeof target !== 'string' || target.includes('\0')) {
      throw new Error('Invalid log file path.');
    }
    const candidate = path.isAbsolute(target) ? path.resolve(target) : path.resolve(this.projectRoot, target);
    let real;
    try {
      real = await fsp.realpath(candidate);
    } catch {
      throw new Error(`Log file not found: ${target}`);
    }
    const allowedReal = await Promise.all(
      this.allowedLogRoots.map(async root => {
        try {
          return await fsp.realpath(root);
        } catch {
          return root;
        }
      }),
    );
    const ok = allowedReal.some(root => real === root || real.startsWith(root + path.sep));
    if (!ok) {
      throw new Error(`Access denied outside allowed log directories: ${target}`);
    }
    return real;
  }

  async listSources() {
    const files = [];
    const scanDirs = [
      { dir: path.join(this.projectRoot, 'logs'), prefix: 'logs' },
      { dir: path.join(this.projectRoot, 'output', 'google-links'), prefix: 'output/google-links' },
    ];
    for (const { dir, prefix } of scanDirs) {
      try {
        const entries = await fsp.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          if (!/\.(?:log|txt|jsonl|ndjson|out)$/i.test(entry.name)) continue;
          const full = path.join(dir, entry.name);
          try {
            const st = await fsp.stat(full);
            files.push({
              sourceType: 'file',
              target: `${prefix}/${entry.name}`,
              label: `${prefix}/${entry.name}`,
              size: st.size,
              mtimeMs: Math.round(st.mtimeMs),
            });
          } catch {}
        }
      } catch {}
    }
    files.sort((a, b) => b.mtimeMs - a.mtimeMs);

    const tmux = [];
    try {
      const { stdout } = await execFileAsync('tmux', ['list-sessions', '-F', '#{session_name}'], { timeout: 2000 });
      for (const name of stdout.split('\n').map(s => s.trim()).filter(Boolean)) {
        tmux.push({ sourceType: 'tmux', target: name, label: `tmux:${name}` });
      }
    } catch {}

    const docker = [];
    try {
      const { stdout } = await execFileAsync('docker', ['ps', '--format', '{{.Names}}|{{.Status}}'], { timeout: 2500 });
      for (const line of stdout.split('\n').map(s => s.trim()).filter(Boolean)) {
        const [name, status] = line.split('|');
        if (name) docker.push({ sourceType: 'docker', target: name, label: `docker:${name}`, status });
      }
    } catch {}

    return {
      files: files.slice(0, 60),
      tmux,
      docker,
      systemdHint: 'Pass any systemd unit name (e.g. vps-agent, nginx) with sourceType="systemd".',
    };
  }

  async subscribe({ streamId, sourceType, target, lines = 200 }) {
    this.unsubscribe(streamId);

    try {
      if (sourceType === 'file') {
        await this.startFileStream(streamId, target, lines);
      } else if (sourceType === 'tmux') {
        this.startTmuxStream(streamId, target, lines);
      } else if (sourceType === 'systemd') {
        this.startChildLogStream(streamId, 'systemd', target, 'journalctl', [
          '-u',
          validateUnitName(target),
          '-n',
          String(Math.min(Math.max(Number(lines) || 200, 10), 1000)),
          '-f',
          '--no-pager',
        ]);
      } else if (sourceType === 'docker') {
        this.startChildLogStream(streamId, 'docker', target, 'docker', [
          'logs',
          '--tail',
          String(Math.min(Math.max(Number(lines) || 200, 10), 1000)),
          '-f',
          '--timestamps',
          validateUnitName(target),
        ]);
      } else {
        throw new Error(`Unsupported log sourceType: ${sourceType}`);
      }
    } catch (error) {
      this.emit(MSG.LOGS_ERROR, {
        streamId,
        sourceType,
        target,
        error: error.message || 'Failed to subscribe to logs.',
      });
    }
  }

  createBatcher(streamId, sourceType, target) {
    let buffer = [];
    let bufferBytes = 0;
    let timer = null;
    let seq = 0;

    const flush = () => {
      clearTimeout(timer);
      timer = null;
      if (!buffer.length) return;
      const batch = buffer;
      buffer = [];
      bufferBytes = 0;
      seq += 1;
      this.emit(MSG.LOGS_CHUNK, {
        streamId,
        sourceType,
        target,
        seq,
        agentTs: Date.now(),
        lines: batch,
      });
    };

    const pushLines = rawLines => {
      const secrets = this.getSecrets();
      for (const raw of rawLines) {
        const cleaned = redactText(raw, secrets);
        const level = inferLogLevel(cleaned);
        const entry = {
          ts: Date.now(),
          level,
          text: cleaned,
        };
        buffer.push(entry);
        bufferBytes += cleaned.length + 32;
        if (bufferBytes >= MAX_BATCH_BYTES) {
          flush();
        }
      }
      if (buffer.length && !timer) {
        timer = setTimeout(flush, FLUSH_INTERVAL_MS);
        timer.unref?.();
      }
    };

    return {
      pushLines,
      flush,
      dispose: () => {
        clearTimeout(timer);
        timer = null;
        buffer = [];
      },
    };
  }

  async startFileStream(streamId, target, initialLines = 200) {
    const absPath = await this.resolveAllowedLogPath(target);
    const batcher = this.createBatcher(streamId, 'file', target);
    let closed = false;
    let reading = false;
    let remainder = '';

    const st0 = await fsp.stat(absPath);
    let dev = st0.dev;
    let ino = st0.ino;
    let offset = Math.max(0, st0.size - INITIAL_TAIL_BYTES);

    // Emit initial bounded tail
    if (st0.size > 0) {
      const fh = await fsp.open(absPath, 'r');
      try {
        const readLen = st0.size - offset;
        const buf = Buffer.alloc(readLen);
        await fh.read(buf, 0, readLen, offset);
        offset = st0.size;
        const rawText = buf.toString('utf8');
        const allLines = rawText.split(/\r?\n/);
        if (!rawText.endsWith('\n')) {
          remainder = allLines.pop() || '';
        } else {
          allLines.pop(); // trailing empty element after final \n
        }
        const tail = allLines.slice(-Math.min(Math.max(Number(initialLines) || 200, 10), 1000));
        if (tail.length) {
          batcher.pushLines(tail);
          batcher.flush();
        }
      } finally {
        await fh.close();
      }
    }

    this.offsets.set(absPath, { dev, ino, offset });
    this.scheduleSaveOffsets();

    const readDelta = async () => {
      if (closed || reading) return;
      reading = true;
      try {
        let st;
        try {
          st = await fsp.stat(absPath);
        } catch {
          return; // File temporarily missing during rotation
        }

        // Detect rotation (inode changed) or truncation (file shrunk)
        if (st.ino !== ino || st.dev !== dev || st.size < offset) {
          dev = st.dev;
          ino = st.ino;
          offset = 0;
          remainder = '';
          this.emit(MSG.LOGS_ROTATED, { streamId, sourceType: 'file', target, agentTs: Date.now() });
        }

        if (st.size === offset) return;

        const fh = await fsp.open(absPath, 'r');
        try {
          const toRead = Math.min(st.size - offset, 256 * 1024);
          const buf = Buffer.alloc(toRead);
          const { bytesRead } = await fh.read(buf, 0, toRead, offset);
          if (bytesRead > 0) {
            offset += bytesRead;
            const text = remainder + buf.subarray(0, bytesRead).toString('utf8');
            const parts = text.split(/\r?\n/);
            remainder = parts.pop() || '';
            if (parts.length) batcher.pushLines(parts);
            this.offsets.set(absPath, { dev, ino, offset });
            this.scheduleSaveOffsets();
          }
        } finally {
          await fh.close();
        }
      } finally {
        reading = false;
      }
    };

    let watcher = null;
    try {
      watcher = fs.watch(path.dirname(absPath), (_, filename) => {
        if (!filename || filename === path.basename(absPath)) {
          void readDelta();
        }
      });
      watcher.on('error', () => {});
    } catch {
      // Fallback poll timer below still keeps it live
    }

    const pollTimer = setInterval(() => void readDelta(), 150);
    pollTimer.unref?.();

    this.streams.set(streamId, {
      stop: () => {
        closed = true;
        clearInterval(pollTimer);
        try {
          watcher?.close();
        } catch {}
        batcher.dispose();
      },
    });
  }

  startTmuxStream(streamId, sessionName, initialLines = 200) {
    const safeSession = validateUnitName(sessionName);
    const batcher = this.createBatcher(streamId, 'tmux', safeSession);
    let closed = false;
    let prevLines = [];
    let polling = false;

    const poll = async () => {
      if (closed || polling) return;
      polling = true;
      try {
        const { stdout } = await execFileAsync(
          'tmux',
          ['capture-pane', '-p', '-t', safeSession, '-S', `-${Math.min(Math.max(Number(initialLines) || 200, 20), 1000)}`],
          { timeout: 2500 },
        );
        const curLines = stdout.replace(/\s+$/, '').split('\n');
        if (!prevLines.length) {
          prevLines = curLines;
          if (curLines.length) {
            batcher.pushLines(curLines);
            batcher.flush();
          }
          return;
        }
        // Find overlap suffix of prevLines in curLines
        const delta = computeAppendedLines(prevLines, curLines);
        prevLines = curLines;
        if (delta.length) {
          batcher.pushLines(delta);
        }
      } catch (err) {
        this.emit(MSG.LOGS_ERROR, {
          streamId,
          sourceType: 'tmux',
          target: safeSession,
          error: `Tmux session "${safeSession}" unavailable: ${err.message}`,
        });
        this.unsubscribe(streamId);
      } finally {
        polling = false;
      }
    };

    void poll();
    const timer = setInterval(() => void poll(), 400);
    timer.unref?.();

    this.streams.set(streamId, {
      stop: () => {
        closed = true;
        clearInterval(timer);
        batcher.dispose();
      },
    });
  }

  startChildLogStream(streamId, sourceType, target, bin, args) {
    const batcher = this.createBatcher(streamId, sourceType, target);
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let remOut = '';
    let remErr = '';

    const handleChunk = (chunk, isErr) => {
      const text = (isErr ? remErr : remOut) + chunk.toString('utf8');
      const parts = text.split(/\r?\n/);
      const rem = parts.pop() || '';
      if (isErr) remErr = rem;
      else remOut = rem;
      if (parts.length) batcher.pushLines(parts);
    };

    child.stdout.on('data', d => handleChunk(d, false));
    child.stderr.on('data', d => handleChunk(d, true));
    child.on('error', err => {
      this.emit(MSG.LOGS_ERROR, { streamId, sourceType, target, error: err.message });
      this.unsubscribe(streamId);
    });
    child.on('close', code => {
      if (remOut) batcher.pushLines([remOut]);
      if (remErr) batcher.pushLines([remErr]);
      batcher.flush();
      if (this.streams.has(streamId) && code !== 0 && code !== null) {
        this.emit(MSG.LOGS_ERROR, { streamId, sourceType, target, error: `${bin} exited with code ${code}` });
      }
      this.streams.delete(streamId);
      batcher.dispose();
    });

    this.streams.set(streamId, {
      stop: () => {
        try {
          child.kill('SIGTERM');
        } catch {}
        batcher.dispose();
      },
    });
  }

  unsubscribe(streamId) {
    const ctrl = this.streams.get(streamId);
    if (!ctrl) return;
    this.streams.delete(streamId);
    ctrl.stop();
  }

  close() {
    clearTimeout(this.offsetSaveTimer);
    for (const id of [...this.streams.keys()]) {
      this.unsubscribe(id);
    }
  }
}

function validateUnitName(name) {
  const cleaned = String(name || '').trim();
  if (!/^[a-zA-Z0-9@_.:-]{1,128}$/.test(cleaned)) {
    throw new Error(`Invalid target name: ${name}`);
  }
  return cleaned;
}

function inferLogLevel(line) {
  if (/\b(?:ERROR|FATAL|CRITICAL|EXCEPTION|TRACEBACK|✖|❌)\b/i.test(line)) return 'error';
  if (/\b(?:WARN|WARNING|BLOCKED|CAPTCHA|RETRY|⚠)\b/i.test(line)) return 'warn';
  return 'info';
}

function computeAppendedLines(prev, cur) {
  if (!cur.length) return [];
  if (prev.length === cur.length && prev.every((l, i) => l === cur[i])) return [];
  // Match longest suffix of prev against prefix of cur
  const maxOverlap = Math.min(prev.length, cur.length);
  for (let overlap = maxOverlap; overlap >= 1; overlap--) {
    let matches = true;
    const prevStart = prev.length - overlap;
    for (let i = 0; i < overlap; i++) {
      if (prev[prevStart + i] !== cur[i]) {
        matches = false;
        break;
      }
    }
    if (matches) return cur.slice(overlap);
  }
  return cur.slice(-Math.min(cur.length, 30));
}
