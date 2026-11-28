import path from 'node:path';
import { spawn } from 'node:child_process';
import { MSG } from '../../vps-protocol/messages.js';
import { redactText } from '../../vps-protocol/redact.js';

const MAX_CONCURRENT_COMMANDS = 8;
const OUTPUT_FLUSH_MS = 40;
const OUTPUT_FLUSH_BYTES = 16 * 1024;

export class CommandRunner {
  constructor({ projectRoot, getSecrets = () => [], emit }) {
    this.projectRoot = path.resolve(projectRoot || process.cwd());
    this.getSecrets = getSecrets;
    this.emit = emit;
    this.running = new Map(); // runId -> { child, cancel, timer }
  }

  exec({ runId, command, cwd = '', timeoutMs = 300_000 }) {
    if (!runId || !command) return;

    if (this.running.size >= MAX_CONCURRENT_COMMANDS) {
      this.emit(MSG.CMD_DONE, {
        runId,
        exitCode: null,
        durationMs: 0,
        error: `Agent concurrency limit reached (${MAX_CONCURRENT_COMMANDS} commands running).`,
      });
      return;
    }

    const resolvedCwd = cwd
      ? (path.isAbsolute(cwd) ? path.resolve(cwd) : path.resolve(this.projectRoot, cwd))
      : this.projectRoot;

    const startedAt = Date.now();
    const shellBin = process.platform === 'win32' ? 'cmd.exe' : '/bin/bash';
    const shellArgs = process.platform === 'win32' ? ['/c', command] : ['-lc', command];

    let child;
    try {
      child = spawn(shellBin, shellArgs, {
        cwd: resolvedCwd,
        detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, TERM: 'dumb', FORCE_COLOR: '0' },
      });
    } catch (error) {
      this.emit(MSG.CMD_DONE, {
        runId,
        exitCode: null,
        durationMs: Date.now() - startedAt,
        error: error.message || 'Failed to spawn command.',
      });
      return;
    }

    let cancelled = false;
    let timedOut = false;
    let settled = false;
    const buffers = { stdout: '', stderr: '' };
    let flushTimer = null;

    const flushOutput = () => {
      clearTimeout(flushTimer);
      flushTimer = null;
      const secrets = this.getSecrets();
      for (const stream of ['stdout', 'stderr']) {
        if (!buffers[stream]) continue;
        const data = redactText(buffers[stream], secrets);
        buffers[stream] = '';
        this.emit(MSG.CMD_OUTPUT, {
          runId,
          stream,
          data,
          agentTs: Date.now(),
        });
      }
    };

    const queueOutput = (stream, chunk) => {
      buffers[stream] += chunk.toString('utf8');
      if (buffers.stdout.length + buffers.stderr.length >= OUTPUT_FLUSH_BYTES) {
        flushOutput();
      } else if (!flushTimer) {
        flushTimer = setTimeout(flushOutput, OUTPUT_FLUSH_MS);
        flushTimer.unref?.();
      }
    };

    const killTree = () => {
      if (!child.pid) return;
      try {
        if (process.platform !== 'win32') {
          process.kill(-child.pid, 'SIGTERM');
        } else {
          child.kill('SIGTERM');
        }
      } catch {}
      const hardKill = setTimeout(() => {
        if (settled) return;
        try {
          if (process.platform !== 'win32') {
            process.kill(-child.pid, 'SIGKILL');
          } else {
            child.kill('SIGKILL');
          }
        } catch {}
      }, 3000);
      hardKill.unref?.();
    };

    const timeoutTimer = setTimeout(() => {
      timedOut = true;
      killTree();
    }, Math.min(Math.max(Number(timeoutMs) || 300_000, 1000), 3_600_000));
    timeoutTimer.unref?.();

    const finish = (exitCode, signal, error = null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutTimer);
      flushOutput();
      this.running.delete(runId);
      this.emit(MSG.CMD_DONE, {
        runId,
        exitCode: exitCode ?? null,
        signal: signal ?? null,
        durationMs: Date.now() - startedAt,
        timedOut,
        cancelled,
        error,
      });
    };

    this.running.set(runId, {
      child,
      cancel: () => {
        cancelled = true;
        killTree();
      },
    });

    child.stdout.on('data', chunk => queueOutput('stdout', chunk));
    child.stderr.on('data', chunk => queueOutput('stderr', chunk));
    child.on('error', err => finish(null, null, err.message));
    child.on('close', (code, signal) => finish(code, signal, null));
  }

  cancel(runId) {
    const entry = this.running.get(runId);
    if (!entry) return false;
    entry.cancel();
    return true;
  }

  close() {
    for (const runId of [...this.running.keys()]) {
      this.cancel(runId);
    }
  }
}
