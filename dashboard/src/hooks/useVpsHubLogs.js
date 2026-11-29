import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { downloadTextFile, filterLogLines } from "../utils/vps";

export function useVpsHubLogs(hub, initialTarget) {
  const onlineServers = useMemo(
    () => hub.servers.filter((s) => s.status === "online"),
    [hub.servers],
  );
  const [serverId, setServerId] = useState(initialTarget?.serverId || "");
  const [sources, setSources] = useState({ files: [], tmux: [], docker: [] });
  const [sourceType, setSourceType] = useState(
    initialTarget?.sourceType || "file",
  );
  const [target, setTarget] = useState(initialTarget?.target || "");
  const [lines, setLines] = useState([]);
  const [paused, setPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [level, setLevel] = useState("all");
  const [search, setSearch] = useState("");
  const [latencyMs, setLatencyMs] = useState(null);
  const [rotatedNotice, setRotatedNotice] = useState(false);
  const [streamError, setStreamError] = useState("");
  const [loadingSources, setLoadingSources] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const bottomRef = useRef(null);

  // Sync external navigation target (e.g. clicking "Tail pane" in inspector)
  useEffect(() => {
    if (initialTarget?.serverId) setServerId(initialTarget.serverId);
    if (initialTarget?.sourceType) setSourceType(initialTarget.sourceType);
    if (initialTarget?.target !== undefined) setTarget(initialTarget.target);
  }, [initialTarget]);

  // Default to first online server if none chosen
  useEffect(() => {
    if (!serverId && onlineServers.length) {
      setServerId(onlineServers[0].id);
    }
  }, [onlineServers, serverId]);

  const refreshSources = useCallback(
    async (id = serverId) => {
      if (!id) return;
      setLoadingSources(true);
      setStreamError("");
      try {
        const data = await hub.listLogSources(id);
        setSources({
          files: data.files || [],
          tmux: data.tmux || [],
          docker: data.docker || [],
        });
        setTarget((current) => {
          if (current) return current;
          if (data.files?.length) {
            setSourceType("file");
            return data.files[0].target;
          }
          if (data.tmux?.length) {
            setSourceType("tmux");
            return data.tmux[0].target;
          }
          return current;
        });
      } catch (e) {
        setStreamError(e.message);
      } finally {
        setLoadingSources(false);
      }
    },
    [hub, serverId],
  );

  useEffect(() => {
    if (serverId && hub.serversMap[serverId]?.status === "online") {
      void refreshSources(serverId);
    }
  }, [serverId]);

  // Subscribe to real-time WebSocket log stream
  useEffect(() => {
    if (!serverId || !target.trim() || hub.connectionState !== "Live") {
      return undefined;
    }
    setLines([]);
    setRotatedNotice(false);
    setStreamError("");
    setLatencyMs(null);

    const streamId = `ui_${serverId}_${sourceType}_${Date.now().toString(36)}`;
    const unsubscribe = hub.subscribeLogs(
      { serverId, streamId, sourceType, target: target.trim(), lines: 300 },
      ({ type, payload, clientTs }) => {
        if (type === "logs.rotated") {
          setRotatedNotice(true);
          return;
        }
        if (type === "logs.error") {
          setStreamError(payload.error || "Log stream error.");
          return;
        }
        if (type === "logs.chunk") {
          if (payload.agentTs) {
            setLatencyMs(Math.max(0, clientTs - payload.agentTs));
          }
          if (pausedRef.current) return;
          const incoming = (payload.lines || []).map((l, idx) => ({
            id: `${payload.seq}-${idx}-${l.ts}`,
            ts: l.ts,
            level: l.level || "info",
            text: l.text || "",
          }));
          if (!incoming.length) return;
          setLines((prev) => [...prev, ...incoming].slice(-3000));
        }
      },
    );

    return unsubscribe;
  }, [serverId, sourceType, target, hub.connectionState, hub.subscribeLogs]);

  useEffect(() => {
    if (autoScroll && !paused) {
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
  }, [lines, autoScroll, paused]);

  const visibleLines = useMemo(
    () => filterLogLines(lines, { level, search }),
    [lines, level, search],
  );

  const quickOptions =
    sourceType === "file"
      ? sources.files
      : sourceType === "tmux"
        ? sources.tmux
        : sources.docker;

  const selectServer = useCallback((id) => {
    setServerId(id);
    setTarget("");
  }, []);

  const selectSourceType = useCallback((nextType) => {
    setSourceType(nextType);
    setTarget("");
  }, []);

  const clearLines = useCallback(() => setLines([]), []);
  const togglePaused = useCallback(() => setPaused((p) => !p), []);
  const toggleAutoScroll = useCallback(() => setAutoScroll((v) => !v), []);

  const downloadVisible = useCallback(() => {
    downloadTextFile(
      visibleLines.map((l) => l.text).join("\n"),
      `${serverId || "vps"}-${target.replace(/[^a-zA-Z0-9._-]+/g, "_")}.log`,
    );
  }, [visibleLines, serverId, target]);

  return {
    serverId,
    selectServer,
    sourceType,
    selectSourceType,
    target,
    setTarget,
    quickOptions,
    visibleLines,
    paused,
    togglePaused,
    autoScroll,
    toggleAutoScroll,
    level,
    setLevel,
    search,
    setSearch,
    latencyMs,
    rotatedNotice,
    streamError,
    loadingSources,
    bottomRef,
    refreshSources,
    clearLines,
    downloadVisible,
  };
}
