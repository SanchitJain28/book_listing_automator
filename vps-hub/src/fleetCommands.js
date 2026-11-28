import { MSG, detectDangerousCommand, makeId } from '../../vps-protocol/messages.js';

export class FleetCommandManager {
  constructor(db, registry, broker) {
    this.db = db;
    this.registry = registry;
    this.broker = broker;
    this.activeRuns = new Map(); // runId -> { targets: Set<serverId>, startedAt }

    this.registry.on('agent.command', ({ serverId, type, payload }) => {
      this.handleAgentEvent(serverId, type, payload);
    });
  }

  execute({ command, serverIds = [], cwd = '', preset = '', timeoutMs = 300_000, confirmDangerous = false, initiatedBy = 'admin' }) {
    const cleanedCmd = String(command || '').trim();
    if (!cleanedCmd) {
      throw Object.assign(new Error('Command cannot be empty.'), { status: 400 });
    }
    if (cleanedCmd.length > 16_384) {
      throw Object.assign(new Error('Command exceeds maximum length (16 KB).'), { status: 400 });
    }

    const danger = detectDangerousCommand(cleanedCmd);
    if (danger.dangerous && !confirmDangerous) {
      throw Object.assign(
        new Error(`Destructive command blocked until confirmed: ${danger.reasons.join('; ')}`),
        { status: 400, code: 'DANGEROUS_COMMAND', reasons: danger.reasons },
      );
    }

    const uniqueTargets = [...new Set(serverIds.map(s => String(s).trim()).filter(Boolean))];
    if (!uniqueTargets.length) {
      throw Object.assign(new Error('Select at least one target VPS.'), { status: 400 });
    }

    const knownServers = new Set(this.db.listServers().map(s => s.id));
    const unknown = uniqueTargets.filter(id => !knownServers.has(id));
    if (unknown.length) {
      throw Object.assign(new Error(`Unknown server(s): ${unknown.join(', ')}`), { status: 400 });
    }

    const safeTimeout = Math.min(Math.max(Number(timeoutMs) || 300_000, 5_000), 3_600_000);
    const runId = makeId('run');
    const run = this.db.createCommandRun({
      id: runId,
      command: cleanedCmd,
      preset: String(preset || '').slice(0, 80),
      cwd: String(cwd || '').slice(0, 512),
      initiatedBy,
      serverIds: uniqueTargets,
    });

    const activity = this.db.recordActivity({
      serverId: uniqueTargets.length === 1 ? uniqueTargets[0] : null,
      event: 'command_exec',
      level: danger.dangerous ? 'warn' : 'info',
      message: `[${uniqueTargets.length} VPS] ${cleanedCmd.slice(0, 200)}`,
    });
    this.broker.broadcast(MSG.ACTIVITY_EVENT, { activity });

    const liveTargets = new Set();
    for (const serverId of uniqueTargets) {
      if (!this.registry.isOnline(serverId)) {
        this.db.updateCommandTarget(runId, serverId, {
          status: 'offline',
          outputAppend: '[hub] Target VPS is offline.\n',
        });
        continue;
      }
      const sent = this.registry.send(serverId, MSG.CMD_EXEC, {
        runId,
        command: cleanedCmd,
        cwd: cwd || '',
        timeoutMs: safeTimeout,
      });
      if (sent) {
        liveTargets.add(serverId);
        this.db.updateCommandTarget(runId, serverId, { status: 'running' });
      } else {
        this.db.updateCommandTarget(runId, serverId, {
          status: 'failed',
          outputAppend: '[hub] Failed to dispatch command over agent WebSocket.\n',
        });
      }
    }

    if (liveTargets.size) {
      this.activeRuns.set(runId, { targets: liveTargets, startedAt: Date.now() });
    }

    const latestRun = this.db.getCommandRun(runId);
    this.broker.broadcast(MSG.FLEET_RUN_UPDATE, { run: latestRun });
    return latestRun;
  }

  cancel(runId, { serverId = null } = {}) {
    const run = this.db.getCommandRun(runId);
    if (!run) {
      throw Object.assign(new Error(`Command run ${runId} not found.`), { status: 404 });
    }
    const targetsToCancel = serverId
      ? run.targets.filter(t => t.serverId === serverId && t.status === 'running')
      : run.targets.filter(t => t.status === 'running');

    for (const target of targetsToCancel) {
      this.registry.send(target.serverId, MSG.CMD_CANCEL, { runId });
    }
    return { runId, cancelledTargets: targetsToCancel.map(t => t.serverId) };
  }

  handleAgentEvent(serverId, type, payload) {
    const { runId } = payload || {};
    if (!runId) return;

    if (type === MSG.CMD_OUTPUT) {
      const chunk = typeof payload.data === 'string' ? payload.data : '';
      if (chunk) {
        this.db.updateCommandTarget(runId, serverId, {
          status: 'running',
          outputAppend: chunk,
        });
      }
      this.broker.broadcast(MSG.CMD_OUTPUT, {
        runId,
        serverId,
        stream: payload.stream || 'stdout',
        data: chunk,
        agentTs: payload.agentTs,
        hubTs: payload.hubTs,
      });
      return;
    }

    if (type === MSG.CMD_DONE) {
      const { exitCode, signal, durationMs, timedOut, cancelled, error } = payload;
      const status = cancelled
        ? 'cancelled'
        : timedOut
          ? 'timeout'
          : exitCode === 0
            ? 'completed'
            : 'failed';
      const updatedRun = this.db.updateCommandTarget(runId, serverId, {
        status,
        exitCode: exitCode ?? null,
        signal: signal ?? null,
        durationMs: durationMs ?? null,
        outputAppend: error ? `\n[agent error] ${error}\n` : '',
      });
      const active = this.activeRuns.get(runId);
      if (active) {
        active.targets.delete(serverId);
        if (!active.targets.size) this.activeRuns.delete(runId);
      }
      this.broker.broadcast(MSG.CMD_DONE, {
        runId,
        serverId,
        status,
        exitCode: exitCode ?? null,
        signal: signal ?? null,
        durationMs: durationMs ?? null,
        error: error || null,
      });
      if (updatedRun) {
        this.broker.broadcast(MSG.FLEET_RUN_UPDATE, { run: updatedRun });
      }
    }
  }
}
