import os from "node:os";
import path from "node:path";
import { MSG } from "../../vps-protocol/messages.js";
import { loadEnvSecrets } from "../../vps-protocol/redact.js";
import { AgentWsClient } from "./wsClient.js";
import { TelemetryCollector } from "./telemetry.js";
import { LogCollector } from "./logCollector.js";
import { CommandRunner } from "./commandRunner.js";
import { FileAgent } from "./fileAgent.js";
import { runSelfUpdate } from "./selfUpdate.js";

export const AGENT_VERSION = "1.0.0";

export function createAgent({
  hubUrl,
  serverId,
  agentToken,
  projectRoot = process.cwd(),
  stateDir = null,
  allowedLogRoots = null,
  allowedFileRoots = null,
  telemetryIntervalMs = 5000,
  minBackoffMs = 1000,
  maxBackoffMs = 30_000,
} = {}) {
  if (!hubUrl || !serverId || !agentToken) {
    throw new Error("Agent requires hubUrl, serverId, and agentToken.");
  }

  let secrets = [agentToken];
  const refreshSecrets = async () => {
    secrets = await loadEnvSecrets(path.join(projectRoot, ".env"), [
      agentToken,
    ]);
  };
  void refreshSecrets();

  const ws = new AgentWsClient({
    hubUrl,
    serverId,
    agentToken,
    minBackoffMs,
    maxBackoffMs,
    helloMeta: {
      hostname: os.hostname(),
      osInfo: `${os.platform()} ${os.release()} (${os.arch()})`,
      agentVersion: AGENT_VERSION,
    },
  });

  const emit = (type, payload, opts) => ws.send(type, payload, opts);
  const getSecrets = () => secrets;

  const telemetry = new TelemetryCollector({
    projectRoot,
    intervalMs: telemetryIntervalMs,
    onSnapshot: (snap) => emit(MSG.TELEMETRY_SNAPSHOT, snap),
  });

  const logs = new LogCollector({
    projectRoot,
    stateDir,
    allowedLogRoots,
    getSecrets,
    emit,
  });

  const commands = new CommandRunner({
    projectRoot,
    getSecrets,
    emit,
  });

  const files = new FileAgent({
    projectRoot,
    allowedRoots: allowedFileRoots,
    emit,
  });

  ws.on("welcome", () => {
    void refreshSecrets();
    telemetry.start();
  });

  ws.on("disconnected", () => {
    telemetry.stop();
  });

  ws.on("message", async (msg) => {
    try {
      switch (msg.type) {
        case MSG.TELEMETRY_RATE:
          telemetry.setIntervalMs(msg.payload?.intervalMs);
          break;

        case MSG.LOGS_SOURCES_LIST: {
          const sources = await logs.listSources();
          emit(MSG.LOGS_SOURCES_RESULT, sources, { replyTo: msg.id });
          break;
        }

        case MSG.LOGS_SUBSCRIBE:
          await logs.subscribe(msg.payload || {});
          break;

        case MSG.LOGS_UNSUBSCRIBE:
          logs.unsubscribe(msg.payload?.streamId);
          break;

        case MSG.CMD_EXEC:
          commands.exec(msg.payload || {});
          break;

        case MSG.CMD_CANCEL:
          commands.cancel(msg.payload?.runId);
          break;

        case MSG.FS_LIST: {
          const listing = await files.listDir(msg.payload?.path || "");
          emit(MSG.FS_LIST_RESULT, listing, { replyTo: msg.id });
          break;
        }

        case MSG.FS_UPLOAD_TO_HUB:
          void files.uploadToHub(msg.payload || {});
          break;

        case MSG.FS_DOWNLOAD_FROM_HUB:
          void files.downloadFromHub(msg.payload || {});
          break;

        case MSG.AGENT_UPDATE:
          void runSelfUpdate({
            projectRoot,
            branch: msg.payload?.branch || "main",
            emit,
          });
          break;

        default:
          break;
      }
    } catch (error) {
      if (msg.id) {
        emit(
          MSG.ERROR,
          { error: error.message || "Agent failed to handle request." },
          { replyTo: msg.id },
        );
      }
    }
  });

  return {
    ws,
    telemetry,
    logs,
    commands,
    files,
    start() {
      ws.start();
    },
    close() {
      telemetry.stop();
      logs.close();
      commands.close();
      ws.close();
    },
  };
}
