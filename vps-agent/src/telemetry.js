import os from 'node:os';
import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function snapshotCpuTimes() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle;
  }
  return { idle, total, cores: cpus.length };
}

export class TelemetryCollector {
  constructor({ projectRoot, onSnapshot, intervalMs = 5000 } = {}) {
    this.projectRoot = projectRoot || process.cwd();
    this.onSnapshot = onSnapshot;
    this.intervalMs = intervalMs;
    this.prevCpu = snapshotCpuTimes();
    this.timer = null;
    this.running = false;
    this.hasSentFirst = false;
    this.cachedGitCommit = '';
    this.lastGitCheckAt = 0;
  }

  start() {
    this.stop();
    this.hasSentFirst = false;
    this.schedule(true);
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
  }

  setIntervalMs(nextMs) {
    const clamped = Math.min(Math.max(Number(nextMs) || 5000, 1000), 60_000);
    if (clamped === this.intervalMs) return;
    this.intervalMs = clamped;
    if (this.timer && this.hasSentFirst) {
      this.stop();
      this.schedule(false);
    }
  }

  schedule(immediate = false) {
    this.timer = setTimeout(async () => {
      if (!this.running) {
        this.running = true;
        try {
          const snap = await this.collect();
          this.hasSentFirst = true;
          this.onSnapshot?.(snap);
        } catch {
          // Non-fatal telemetry error
        } finally {
          this.running = false;
        }
      }
      if (this.timer !== null) {
        this.schedule(false);
      }
    }, immediate ? 200 : this.intervalMs);
    this.timer.unref?.();
  }

  async collect() {
    const curCpu = snapshotCpuTimes();
    const idleDiff = curCpu.idle - this.prevCpu.idle;
    const totalDiff = curCpu.total - this.prevCpu.total;
    const cpuPercent = totalDiff > 0 ? Math.max(0, Math.min(100, Number((((totalDiff - idleDiff) / totalDiff) * 100).toFixed(1)))) : 0;
    this.prevCpu = curCpu;

    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const loadAvg = os.loadavg().map(v => Number(v.toFixed(2)));

    const [disk, processes, tmuxSessions, gitCommit] = await Promise.all([
      this.readDisk(),
      this.readTopProcesses(),
      this.readTmuxSessions(),
      this.readGitCommit(),
    ]);

    return {
      collectedAt: Date.now(),
      uptimeSec: Math.round(os.uptime()),
      cpu: {
        percent: cpuPercent,
        cores: curCpu.cores,
        loadAvg,
      },
      memory: {
        totalBytes: totalMem,
        usedBytes: usedMem,
        freeBytes: freeMem,
        usedPercent: totalMem > 0 ? Number(((usedMem / totalMem) * 100).toFixed(1)) : 0,
      },
      disk,
      processes,
      tmuxSessions,
      gitCommit,
    };
  }

  async readDisk() {
    try {
      const st = await fs.statfs(this.projectRoot);
      const totalBytes = Number(st.blocks) * Number(st.bsize);
      const freeBytes = Number(st.bavail) * Number(st.bsize);
      const usedBytes = Math.max(0, totalBytes - freeBytes);
      return {
        path: this.projectRoot,
        totalBytes,
        usedBytes,
        freeBytes,
        usedPercent: totalBytes > 0 ? Number(((usedBytes / totalBytes) * 100).toFixed(1)) : 0,
      };
    } catch {
      return null;
    }
  }

  async readTopProcesses() {
    try {
      const { stdout } = await execFileAsync('ps', ['-eo', 'pid=,ppid=,rss=,pcpu=,comm='], { timeout: 3000 });
      const rows = [];
      for (const line of stdout.split('\n')) {
        const parts = line.trim().split(/\s+/);
        if (parts.length < 5) continue;
        const pid = Number(parts[0]);
        const ppid = Number(parts[1]);
        const rssBytes = Number(parts[2]) * 1024;
        const cpu = Number(parts[3]);
        const name = parts.slice(4).join(' ');
        if (!Number.isFinite(pid) || !Number.isFinite(rssBytes)) continue;
        rows.push({ pid, ppid, rssBytes, cpu: Number.isFinite(cpu) ? cpu : 0, name });
      }
      rows.sort((a, b) => b.rssBytes - a.rssBytes);
      return rows.slice(0, 15);
    } catch {
      return [];
    }
  }

  async readTmuxSessions() {
    try {
      const { stdout } = await execFileAsync(
        'tmux',
        ['list-sessions', '-F', '#{session_name}|#{session_windows}|#{session_attached}|#{session_created}'],
        { timeout: 2500 },
      );
      return stdout
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
          const [name, windows, attached, created] = line.split('|');
          return {
            name,
            windows: Number(windows) || 1,
            attached: attached === '1',
            createdAt: created ? Number(created) * 1000 : null,
          };
        });
    } catch {
      return [];
    }
  }

  async readGitCommit() {
    if (Date.now() - this.lastGitCheckAt < 30_000 && this.cachedGitCommit) {
      return this.cachedGitCommit;
    }
    this.lastGitCheckAt = Date.now();
    try {
      const { stdout } = await execFileAsync('git', ['rev-parse', '--short', 'HEAD'], {
        cwd: this.projectRoot,
        timeout: 2500,
      });
      this.cachedGitCommit = stdout.trim();
    } catch {
      // Not a git repo or git unavailable
    }
    return this.cachedGitCommit;
  }
}
