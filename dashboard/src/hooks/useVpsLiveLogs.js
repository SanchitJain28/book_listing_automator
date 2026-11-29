import { useCallback, useEffect, useRef, useState } from "react";
import { fetchVpsLogsRequest } from "../utils/manualSearchApi";

export function useVpsLiveLogs({ open, serverId, pollIntervalMs = 2500 }) {
  const [logs, setLogs] = useState("");
  const [logSource, setLogSource] = useState("");
  const [running, setRunning] = useState(false);
  const [latestOutput, setLatestOutput] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [logError, setLogError] = useState(null);
  const [live, setLive] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const preRef = useRef(null);
  const inFlightRef = useRef(false);

  const fetchLogs = useCallback(
    async (silent = false) => {
      if (!serverId || inFlightRef.current) return;
      inFlightRef.current = true;
      if (!silent) setFetching(true);
      try {
        const data = await fetchVpsLogsRequest(serverId, 300);
        setLogs(data.logs || "");
        setLogSource(data.logSource || "");
        setRunning(Boolean(data.running));
        setLatestOutput(data.latestOutput || null);
        setLogError(null);
        setLastUpdated(new Date().toISOString());
      } catch (err) {
        setLogError(err.message);
      } finally {
        inFlightRef.current = false;
        setFetching(false);
      }
    },
    [serverId],
  );

  useEffect(() => {
    if (!open || !serverId) return;
    fetchLogs(false);
    if (!live) return;
    const timer = setInterval(() => fetchLogs(true), pollIntervalMs);
    return () => clearInterval(timer);
  }, [open, serverId, live, pollIntervalMs, fetchLogs]);

  useEffect(() => {
    if (open && autoScroll && preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight;
    }
  }, [open, autoScroll, logs]);

  const toggleLive = useCallback(() => setLive((v) => !v), []);
  const clearLogError = useCallback(() => setLogError(null), []);

  return {
    logs,
    logSource,
    running,
    latestOutput,
    fetching,
    logError,
    clearLogError,
    live,
    toggleLive,
    autoScroll,
    setAutoScroll,
    lastUpdated,
    preRef,
    fetchLogs,
  };
}
