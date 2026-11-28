import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { MSG } from '../../vps-protocol/messages.js';

const execFileAsync = promisify(execFile);

export async function runSelfUpdate({ projectRoot, branch = 'main', emit }) {
  const safeBranch = /^[a-zA-Z0-9._/-]{1,64}$/.test(branch) ? branch : 'main';
  try {
    emit(MSG.AGENT_UPDATE_STATUS, { ok: true, stage: 'pulling', message: `Pulling latest ${safeBranch}...` });
    await execFileAsync('git', ['pull', '--ff-only', 'origin', safeBranch], {
      cwd: projectRoot,
      timeout: 60_000,
    });
    const { stdout: shaOut } = await execFileAsync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: projectRoot,
      timeout: 5_000,
    });
    const commit = shaOut.trim();

    emit(MSG.AGENT_UPDATE_STATUS, { ok: true, stage: 'installing', message: `Updating agent deps at ${commit}...` });
    await execFileAsync('npm', ['--prefix', path.join(projectRoot, 'vps-agent'), 'install', '--omit=dev', '--no-audit', '--no-fund'], {
      cwd: projectRoot,
      timeout: 120_000,
    });

    emit(MSG.AGENT_UPDATE_STATUS, {
      ok: true,
      stage: 'restarting',
      commit,
      message: `Updated to ${commit}. Restarting vps-agent service...`,
    });

    // Defer systemd restart slightly so WebSocket status frame flushes cleanly
    setTimeout(() => {
      execFile('systemctl', ['restart', 'vps-agent.service'], err => {
        if (err) {
          // If not running under systemd, exit cleanly so process manager restarts it
          process.exit(0);
        }
      });
    }, 500).unref?.();
  } catch (error) {
    emit(MSG.AGENT_UPDATE_STATUS, {
      ok: false,
      stage: 'failed',
      message: `Agent update failed: ${error.stderr || error.message}`,
    });
  }
}
