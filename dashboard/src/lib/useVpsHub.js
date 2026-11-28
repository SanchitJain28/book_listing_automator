import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const HUB_URL_STORAGE_KEY = 'book-workspace-vps-hub-url-v1';
const HUB_TOKEN_STORAGE_KEY = 'book-workspace-vps-hub-token-v1';

function defaultHubUrl() {
  try {
    const saved = localStorage.getItem(HUB_URL_STORAGE_KEY);
    if (saved) return saved;
  } catch {}
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_VPS_HUB_URL) {
    return String(import.meta.env.VITE_VPS_HUB_URL).replace(/\/$/, '');
  }
  return 'http://127.0.0.1:8787';
}

function loadSavedToken() {
  try {
    return localStorage.getItem(HUB_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function httpToWsUrl(httpUrl) {
  return String(httpUrl || '')
    .trim()
    .replace(/\/$/, '')
    .replace(/^https:/i, 'wss:')
    .replace(/^http:/i, 'ws:');
}

export function useVpsHub() {
  const [hubUrl, setHubUrlState] = useState(defaultHubUrl);
  const [token, setTokenState] = useState(loadSavedToken);
  const [connectionState, setConnectionState] = useState('Connecting');
  const [authState, setAuthState] = useState({ checked: false, authEnabled: false, authenticated: false });
  const [serversMap, setServersMap] = useState({});
  const [recentRuns, setRecentRuns] = useState([]);
  const [savedCommands, setSavedCommands] = useState([]);
  const [activity, setActivity] = useState([]);
  const [liveOutputs, setLiveOutputs] = useState({}); // `${runId}::${serverId}` -> string
  const [error, setError] = useState('');

  const wsRef = useRef(null);
  const logListenersRef = useRef(new Map()); // streamId -> callback(msg)
  const activeLogSubsRef = useRef(new Map()); // streamId -> payload
  const focusedServerRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptRef = useRef(0);

  const setHubUrl = useCallback(next => {
    const cleaned = String(next || '').trim().replace(/\/$/, '');
    if (!cleaned) return;
    setHubUrlState(cleaned);
    try {
      localStorage.setItem(HUB_URL_STORAGE_KEY, cleaned);
    } catch {}
  }, []);

  const setToken = useCallback(next => {
    const cleaned = String(next || '').trim();
    setTokenState(cleaned);
    try {
      if (cleaned) localStorage.setItem(HUB_TOKEN_STORAGE_KEY, cleaned);
      else localStorage.removeItem(HUB_TOKEN_STORAGE_KEY);
    } catch {}
  }, []);

  const apiFetch = useCallback(
    async (pathname, { method = 'GET', body, rawBody, headers = {} } = {}) => {
      const reqHeaders = { ...headers };
      if (token) reqHeaders.Authorization = `Bearer ${token}`;
      if (body !== undefined && rawBody === undefined) {
        reqHeaders['Content-Type'] = 'application/json';
      }
      const res = await fetch(`${hubUrl}${pathname}`, {
        method,
        credentials: 'include',
        headers: reqHeaders,
        body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { raw: text };
      }
      if (!res.ok) {
        const err = new Error(data.error || `Hub request failed (${res.status}).`);
        err.status = res.status;
        err.code = data.code;
        err.reasons = data.reasons;
        throw err;
      }
      return data;
    },
    [hubUrl, token],
  );

  const checkAuth = useCallback(async () => {
    try {
      const me = await apiFetch('/api/auth/me');
      setAuthState({ checked: true, authEnabled: Boolean(me.authEnabled), authenticated: Boolean(me.authenticated) });
      setError('');
      return me;
    } catch (err) {
      setAuthState({ checked: true, authEnabled: false, authenticated: false });
      setConnectionState('Offline');
      setError(err.message || `Cannot reach VPS Hub at ${hubUrl}.`);
      return null;
    }
  }, [apiFetch, hubUrl]);

  const login = useCallback(
    async password => {
      const data = await apiFetch('/api/auth/login', { method: 'POST', body: { password } });
      if (data.token) setToken(data.token);
      setAuthState({ checked: true, authEnabled: true, authenticated: true });
      setError('');
      return data;
    },
    [apiFetch, setToken],
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setToken('');
    setAuthState(prev => ({ ...prev, authenticated: !prev.authEnabled }));
  }, [apiFetch, setToken]);

  const sendWs = useCallback((type, payload = {}) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(
      JSON.stringify({
        v: 1,
        type,
        id: `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        ts: Date.now(),
        payload,
      }),
    );
    return true;
  }, []);

  // Main WebSocket lifecycle
  useEffect(() => {
    let disposed = false;

    async function connect() {
      if (disposed) return;
      clearTimeout(reconnectTimerRef.current);
      setConnectionState(reconnectAttemptRef.current > 0 ? 'Reconnecting' : 'Connecting');

      const me = await checkAuth();
      if (disposed) return;
      if (!me) {
        scheduleReconnect();
        return;
      }
      if (me.authEnabled && !me.authenticated) {
        setConnectionState('Auth required');
        return;
      }

      const wsBase = `${httpToWsUrl(hubUrl)}/ws/client`;
      const wsUrl = token ? `${wsBase}?token=${encodeURIComponent(token)}` : wsBase;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed || wsRef.current !== ws) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        setConnectionState('Live');
        setError('');

        // Re-apply focus & log subscriptions on reconnect
        if (focusedServerRef.current) {
          sendWs('client.focus', { serverId: focusedServerRef.current });
        }
        for (const sub of activeLogSubsRef.current.values()) {
          sendWs('logs.subscribe', sub);
        }
      };

      ws.onmessage = event => {
        if (disposed) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        const { type, payload } = msg;

        if (type === 'fleet.snapshot') {
          if (Array.isArray(payload.servers)) {
            const next = {};
            for (const s of payload.servers) next[s.id] = s;
            setServersMap(next);
          }
          if (Array.isArray(payload.recentRuns)) setRecentRuns(payload.recentRuns);
          if (Array.isArray(payload.savedCommands)) setSavedCommands(payload.savedCommands);
          if (Array.isArray(payload.activity)) setActivity(payload.activity);
          return;
        }

        if (type === 'server.update' && payload?.server?.id) {
          setServersMap(prev => ({
            ...prev,
            [payload.server.id]: payload.partial
              ? { ...(prev[payload.server.id] || {}), ...payload.server }
              : { ...(prev[payload.server.id] || {}), ...payload.server },
          }));
          return;
        }

        if (type === 'telemetry.snapshot' && payload?.serverId) {
          setServersMap(prev => {
            const existing = prev[payload.serverId];
            if (!existing) return prev;
            return {
              ...prev,
              [payload.serverId]: {
                ...existing,
                status: 'online',
                gitCommit: payload.telemetry?.gitCommit || existing.gitCommit,
                telemetry: payload.telemetry,
                telemetryUpdatedAt: payload.hubTs || Date.now(),
              },
            };
          });
          return;
        }

        if (type === 'activity.event' && payload?.activity) {
          setActivity(prev => [payload.activity, ...prev].slice(0, 120));
          return;
        }

        if (type === 'fleet.run.update' && payload?.run?.id) {
          setRecentRuns(prev => {
            const idx = prev.findIndex(r => r.id === payload.run.id);
            if (idx === -1) return [payload.run, ...prev].slice(0, 50);
            const copy = [...prev];
            copy[idx] = payload.run;
            return copy;
          });
          return;
        }

        if (type === 'cmd.output' && payload?.runId && payload?.serverId) {
          const key = `${payload.runId}::${payload.serverId}`;
          setLiveOutputs(prev => ({
            ...prev,
            [key]: ((prev[key] || '') + (payload.data || '')).slice(-128 * 1024),
          }));
          return;
        }

        if (type === 'logs.chunk' || type === 'logs.rotated' || type === 'logs.error') {
          const listener = logListenersRef.current.get(payload?.streamId);
          if (listener) listener({ type, payload, clientTs: Date.now() });
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (!disposed) {
          setConnectionState('Reconnecting');
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    }

    function scheduleReconnect() {
      if (disposed) return;
      reconnectAttemptRef.current += 1;
      const delay = Math.min(15_000, 1000 * 2 ** Math.min(reconnectAttemptRef.current - 1, 4));
      reconnectTimerRef.current = setTimeout(() => void connect(), delay);
    }

    void connect();

    return () => {
      disposed = true;
      clearTimeout(reconnectTimerRef.current);
      try {
        wsRef.current?.close();
      } catch {}
      wsRef.current = null;
    };
  }, [hubUrl, token, checkAuth, sendWs]);

  const setFocusServer = useCallback(
    serverId => {
      focusedServerRef.current = serverId || null;
      sendWs('client.focus', { serverId: serverId || null });
    },
    [sendWs],
  );

  const subscribeLogs = useCallback(
    ({ serverId, streamId, sourceType, target, lines = 250 }, onMessage) => {
      const sub = { serverId, streamId, sourceType, target, lines };
      logListenersRef.current.set(streamId, onMessage);
      activeLogSubsRef.current.set(streamId, sub);
      sendWs('logs.subscribe', sub);

      return () => {
        logListenersRef.current.delete(streamId);
        activeLogSubsRef.current.delete(streamId);
        sendWs('logs.unsubscribe', { serverId, streamId });
      };
    },
    [sendWs],
  );

  const servers = useMemo(
    () =>
      Object.values(serversMap).sort((a, b) => {
        if (a.status !== b.status) return a.status === 'online' ? -1 : 1;
        return String(a.name || a.id).localeCompare(String(b.name || b.id), undefined, { numeric: true });
      }),
    [serversMap],
  );

  const createEnrollToken = useCallback(
    opts => apiFetch('/api/servers/enroll-token', { method: 'POST', body: opts }),
    [apiFetch],
  );

  const updateServerMeta = useCallback(
    (serverId, patch) => apiFetch(`/api/servers/${encodeURIComponent(serverId)}`, { method: 'PATCH', body: patch }),
    [apiFetch],
  );

  const deleteServer = useCallback(
    serverId => apiFetch(`/api/servers/${encodeURIComponent(serverId)}`, { method: 'DELETE' }),
    [apiFetch],
  );

  const updateAgent = useCallback(
    (serverId, branch = 'main') =>
      apiFetch(`/api/servers/${encodeURIComponent(serverId)}/update-agent`, { method: 'POST', body: { branch } }),
    [apiFetch],
  );

  const execCommand = useCallback(
    opts => apiFetch('/api/commands/exec', { method: 'POST', body: opts }),
    [apiFetch],
  );

  const cancelCommand = useCallback(
    (runId, serverId = null) =>
      apiFetch(`/api/commands/${encodeURIComponent(runId)}/cancel`, { method: 'POST', body: { serverId } }),
    [apiFetch],
  );

  const createSavedCommand = useCallback(
    async payload => {
      const data = await apiFetch('/api/saved-commands', { method: 'POST', body: payload });
      if (data.command) setSavedCommands(prev => [...prev, data.command]);
      return data;
    },
    [apiFetch],
  );

  const deleteSavedCommand = useCallback(
    async id => {
      await apiFetch(`/api/saved-commands/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setSavedCommands(prev => prev.filter(c => c.id !== id));
    },
    [apiFetch],
  );

  const listLogSources = useCallback(
    serverId => apiFetch(`/api/servers/${encodeURIComponent(serverId)}/logs/sources`),
    [apiFetch],
  );

  const listFiles = useCallback(
    (serverId, dir = '') =>
      apiFetch(`/api/servers/${encodeURIComponent(serverId)}/files?path=${encodeURIComponent(dir)}`),
    [apiFetch],
  );

  const downloadFile = useCallback(
    async (serverId, remotePath) => {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(
        `${hubUrl}/api/servers/${encodeURIComponent(serverId)}/files/download?path=${encodeURIComponent(remotePath)}`,
        { credentials: 'include', headers },
      );
      if (!res.ok) {
        const text = await res.text();
        let msg = `Download failed (${res.status})`;
        try {
          msg = JSON.parse(text).error || msg;
        } catch {}
        throw new Error(msg);
      }
      const blob = await res.blob();
      const name = res.headers.get('X-File-Name') || remotePath.split('/').pop() || 'download';
      return { blob, name, sha256: res.headers.get('X-File-SHA256') || '' };
    },
    [hubUrl, token],
  );

  const uploadFile = useCallback(
    (serverId, remotePath, fileOrBuffer) =>
      apiFetch(
        `/api/servers/${encodeURIComponent(serverId)}/files/upload?path=${encodeURIComponent(remotePath)}`,
        {
          method: 'POST',
          rawBody: fileOrBuffer,
          headers: { 'Content-Type': 'application/octet-stream' },
        },
      ),
    [apiFetch],
  );

  return {
    hubUrl,
    setHubUrl,
    token,
    connectionState,
    authState,
    error,
    setError,
    login,
    logout,
    checkAuth,
    servers,
    serversMap,
    recentRuns,
    savedCommands,
    activity,
    liveOutputs,
    setFocusServer,
    subscribeLogs,
    createEnrollToken,
    updateServerMeta,
    deleteServer,
    updateAgent,
    execCommand,
    cancelCommand,
    createSavedCommand,
    deleteSavedCommand,
    listLogSources,
    listFiles,
    downloadFile,
    uploadFile,
  };
}
