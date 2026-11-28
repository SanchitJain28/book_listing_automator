import {
  MSG,
  parseMessage,
  serializeMessage,
} from "../../vps-protocol/messages.js";

const MAX_CLIENT_BUFFER_BYTES = 4 * 1024 * 1024;
const FOCUSED_TELEMETRY_MS = 1500;
const IDLE_TELEMETRY_MS = 5000;

export class ClientBroker {
  constructor(db, registry) {
    this.db = db;
    this.registry = registry;
    this.clients = new Set(); // Set<ClientSession>
    this.logSubCounts = new Map(); // `${serverId}::${streamId}` -> { count, serverId, streamId, spec }
    this.focusCounts = new Map(); // serverId -> count

    this.bindRegistryEvents();
  }

  bindRegistryEvents() {
    this.registry.on("agent.connected", ({ server, activity }) => {
      this.broadcast(MSG.SERVER_UPDATE, { server });
      if (activity) this.broadcast(MSG.ACTIVITY_EVENT, { activity });
      // Re-apply active log subscriptions and focus rate on reconnect
      this.syncAgentSubscriptions(server.id);
      this.syncAgentFocusRate(server.id);
    });

    this.registry.on("agent.disconnected", ({ server, activity }) => {
      if (server) this.broadcast(MSG.SERVER_UPDATE, { server });
      if (activity) this.broadcast(MSG.ACTIVITY_EVENT, { activity });
    });

    this.registry.on("agent.heartbeat", ({ serverId, rttMs, lastSeenAt }) => {
      this.broadcast(MSG.SERVER_UPDATE, {
        partial: true,
        server: { id: serverId, status: "online", rttMs, lastSeenAt },
      });
    });

    this.registry.on("agent.telemetry", ({ serverId, telemetry, hubTs }) => {
      this.broadcast(MSG.TELEMETRY_SNAPSHOT, {
        serverId,
        telemetry,
        hubTs,
      });
    });

    this.registry.on("agent.log", ({ serverId, type, payload }) => {
      const streamId = payload?.streamId;
      if (!streamId) return;
      const key = `${serverId}::${streamId}`;
      for (const client of this.clients) {
        if (client.logSubs.has(key)) {
          this.send(client, type, { serverId, ...payload });
        }
      }
    });

    this.registry.on("agent.update", ({ serverId, payload, activity }) => {
      this.broadcast(MSG.AGENT_UPDATE_STATUS, { serverId, ...payload });
      if (activity) this.broadcast(MSG.ACTIVITY_EVENT, { activity });
    });
  }

  handleConnection(ws) {
    const client = {
      ws,
      logSubs: new Map(), // key -> { serverId, streamId, spec }
      focusedServerId: null,
    };
    this.clients.add(client);

    // Send initial fleet snapshot immediately on connect
    this.send(client, MSG.FLEET_SNAPSHOT, {
      servers: this.db.listServers(),
      recentRuns: this.db.listCommandRuns(20),
      activity: this.db.listActivity({ limit: 50 }),
      savedCommands: this.db.listSavedCommands(),
      hubTime: Date.now(),
    });

    ws.on("message", (raw) => {
      const parsed = parseMessage(raw);
      if (!parsed.ok) {
        this.send(client, MSG.ERROR, { error: parsed.error });
        return;
      }
      this.handleClientMessage(client, parsed.message);
    });

    ws.on("close", () => {
      this.cleanupClient(client);
    });

    ws.on("error", () => {
      this.cleanupClient(client);
    });
  }

  handleClientMessage(client, msg) {
    if (msg.type === MSG.PING) {
      this.send(
        client,
        MSG.PONG,
        { sentAt: msg.payload?.sentAt || msg.ts, serverTime: Date.now() },
        { replyTo: msg.id },
      );
      return;
    }

    if (msg.type === MSG.CLIENT_FOCUS) {
      const nextId = msg.payload?.serverId
        ? String(msg.payload.serverId)
        : null;
      this.setClientFocus(client, nextId);
      return;
    }

    if (msg.type === MSG.LOGS_SUBSCRIBE) {
      const { serverId, streamId, sourceType, target, lines } =
        msg.payload || {};
      if (!serverId || !streamId || !sourceType) {
        this.send(client, MSG.ERROR, {
          error: "logs.subscribe requires serverId, streamId, and sourceType.",
        });
        return;
      }
      const key = `${serverId}::${streamId}`;
      if (client.logSubs.has(key)) return;
      const spec = {
        serverId,
        streamId,
        sourceType,
        target: target || "",
        lines: Math.min(Math.max(Number(lines) || 200, 10), 1000),
      };
      client.logSubs.set(key, spec);
      const entry = this.logSubCounts.get(key);
      if (entry) {
        entry.count += 1;
        // Re-request tail for newly subscribing client
        this.registry.send(serverId, MSG.LOGS_SUBSCRIBE, spec);
      } else {
        this.logSubCounts.set(key, { count: 1, serverId, streamId, spec });
        this.registry.send(serverId, MSG.LOGS_SUBSCRIBE, spec);
      }
      return;
    }

    if (msg.type === MSG.LOGS_UNSUBSCRIBE) {
      const { serverId, streamId } = msg.payload || {};
      if (!serverId || !streamId) return;
      this.removeClientLogSub(client, `${serverId}::${streamId}`);
    }
  }

  setClientFocus(client, nextServerId) {
    const prev = client.focusedServerId;
    if (prev === nextServerId) return;
    if (prev) {
      const count = (this.focusCounts.get(prev) || 1) - 1;
      if (count <= 0) {
        this.focusCounts.delete(prev);
        this.syncAgentFocusRate(prev);
      } else {
        this.focusCounts.set(prev, count);
      }
    }
    client.focusedServerId = nextServerId;
    if (nextServerId) {
      const count = (this.focusCounts.get(nextServerId) || 0) + 1;
      this.focusCounts.set(nextServerId, count);
      if (count === 1) this.syncAgentFocusRate(nextServerId);
    }
  }

  syncAgentFocusRate(serverId) {
    if (!this.registry.isOnline(serverId)) return;
    const focused = (this.focusCounts.get(serverId) || 0) > 0;
    this.registry.send(serverId, MSG.TELEMETRY_RATE, {
      intervalMs: focused ? FOCUSED_TELEMETRY_MS : IDLE_TELEMETRY_MS,
    });
  }

  syncAgentSubscriptions(serverId) {
    if (!this.registry.isOnline(serverId)) return;
    for (const entry of this.logSubCounts.values()) {
      if (entry.serverId === serverId && entry.count > 0) {
        this.registry.send(serverId, MSG.LOGS_SUBSCRIBE, entry.spec);
      }
    }
  }

  removeClientLogSub(client, key) {
    if (!client.logSubs.has(key)) return;
    client.logSubs.delete(key);
    const entry = this.logSubCounts.get(key);
    if (!entry) return;
    entry.count -= 1;
    if (entry.count <= 0) {
      this.logSubCounts.delete(key);
      this.registry.send(entry.serverId, MSG.LOGS_UNSUBSCRIBE, {
        streamId: entry.streamId,
      });
    }
  }

  cleanupClient(client) {
    if (!this.clients.has(client)) return;
    this.clients.delete(client);
    this.setClientFocus(client, null);
    for (const key of [...client.logSubs.keys()]) {
      this.removeClientLogSub(client, key);
    }
  }

  send(client, type, payload = {}, opts = {}) {
    if (!client?.ws || client.ws.readyState !== 1) return false;
    if (client.ws.bufferedAmount > MAX_CLIENT_BUFFER_BYTES) {
      // Drop non-critical frames under severe browser backpressure
      if (type === MSG.TELEMETRY_SNAPSHOT) return false;
    }
    client.ws.send(serializeMessage(type, payload, opts));
    return true;
  }

  broadcast(type, payload = {}) {
    if (!this.clients.size) return;
    const frame = serializeMessage(type, payload);
    for (const client of this.clients) {
      if (client.ws.readyState !== 1) continue;
      if (
        client.ws.bufferedAmount > MAX_CLIENT_BUFFER_BYTES &&
        type === MSG.TELEMETRY_SNAPSHOT
      )
        continue;
      client.ws.send(frame);
    }
  }

  close() {
    for (const client of [...this.clients]) {
      try {
        client.ws.close(1001, "Hub shutting down");
      } catch {}
    }
    this.clients.clear();
  }
}
