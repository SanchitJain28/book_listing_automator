import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, Chip, Divider, FormControl, InputLabel, MenuItem,
  Paper, Select, Stack, TextField, Typography,
} from '@mui/material';
import {
  DownloadOutlined, PauseRounded, PlayArrowRounded, RefreshRounded,
  DeleteSweepOutlined,
} from '@mui/icons-material';
import { tokens } from './theme';

export default function VpsHubLogs({ hub, initialTarget }) {
  const onlineServers = useMemo(() => hub.servers.filter(s => s.status === 'online'), [hub.servers]);
  const [serverId, setServerId] = useState(initialTarget?.serverId || '');
  const [sources, setSources] = useState({ files: [], tmux: [], docker: [] });
  const [sourceType, setSourceType] = useState(initialTarget?.sourceType || 'file');
  const [target, setTarget] = useState(initialTarget?.target || '');
  const [lines, setLines] = useState([]);
  const [paused, setPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [level, setLevel] = useState('all');
  const [search, setSearch] = useState('');
  const [latencyMs, setLatencyMs] = useState(null);
  const [rotatedNotice, setRotatedNotice] = useState(false);
  const [streamError, setStreamError] = useState('');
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

  async function refreshSources(id = serverId) {
    if (!id) return;
    setLoadingSources(true);
    setStreamError('');
    try {
      const data = await hub.listLogSources(id);
      setSources({
        files: data.files || [],
        tmux: data.tmux || [],
        docker: data.docker || [],
      });
      if (!target) {
        if (data.files?.length) {
          setSourceType('file');
          setTarget(data.files[0].target);
        } else if (data.tmux?.length) {
          setSourceType('tmux');
          setTarget(data.tmux[0].target);
        }
      }
    } catch (e) {
      setStreamError(e.message);
    } finally {
      setLoadingSources(false);
    }
  }

  useEffect(() => {
    if (serverId && hub.serversMap[serverId]?.status === 'online') {
      void refreshSources(serverId);
    }
  }, [serverId]);

  // Subscribe to real-time WebSocket log stream
  useEffect(() => {
    if (!serverId || !target.trim() || hub.connectionState !== 'Live') return undefined;
    setLines([]);
    setRotatedNotice(false);
    setStreamError('');
    setLatencyMs(null);

    const streamId = `ui_${serverId}_${sourceType}_${Date.now().toString(36)}`;
    const unsubscribe = hub.subscribeLogs(
      { serverId, streamId, sourceType, target: target.trim(), lines: 300 },
      ({ type, payload, clientTs }) => {
        if (type === 'logs.rotated') {
          setRotatedNotice(true);
          return;
        }
        if (type === 'logs.error') {
          setStreamError(payload.error || 'Log stream error.');
          return;
        }
        if (type === 'logs.chunk') {
          if (payload.agentTs) {
            setLatencyMs(Math.max(0, clientTs - payload.agentTs));
          }
          if (pausedRef.current) return;
          const incoming = (payload.lines || []).map((l, idx) => ({
            id: `${payload.seq}-${idx}-${l.ts}`,
            ts: l.ts,
            level: l.level || 'info',
            text: l.text || '',
          }));
          if (!incoming.length) return;
          setLines(prev => [...prev, ...incoming].slice(-3000));
        }
      },
    );

    return unsubscribe;
  }, [serverId, sourceType, target, hub.connectionState, hub.subscribeLogs]);

  useEffect(() => {
    if (autoScroll && !paused) {
      bottomRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [lines, autoScroll, paused]);

  const visibleLines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lines.filter(l => {
      if (level !== 'all' && l.level !== level) return false;
      if (q && !l.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [lines, level, search]);

  function downloadVisible() {
    const blob = new Blob([visibleLines.map(l => l.text).join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${serverId || 'vps'}-${target.replace(/[^a-zA-Z0-9._-]+/g, '_')}.log`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const quickOptions = sourceType === 'file' ? sources.files : sourceType === 'tmux' ? sources.tmux : sources.docker;

  return (
    <Stack spacing={2.5}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} flexWrap="wrap" useFlexGap>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>VPS</InputLabel>
            <Select
              label="VPS"
              value={serverId}
              onChange={e => {
                setServerId(e.target.value);
                setTarget('');
              }}
            >
              {hub.servers.map(s => (
                <MenuItem key={s.id} value={s.id} disabled={s.status !== 'online'}>
                  {s.name} ({s.status})
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Source type</InputLabel>
            <Select
              label="Source type"
              value={sourceType}
              onChange={e => {
                setSourceType(e.target.value);
                setTarget('');
              }}
            >
              <MenuItem value="file">Log file</MenuItem>
              <MenuItem value="tmux">Tmux pane</MenuItem>
              <MenuItem value="systemd">Systemd unit</MenuItem>
              <MenuItem value="docker">Docker container</MenuItem>
            </Select>
          </FormControl>

          {quickOptions.length > 0 && sourceType !== 'systemd' && (
            <FormControl size="small" sx={{ minWidth: 240, flex: 1 }}>
              <InputLabel>Discovered {sourceType}</InputLabel>
              <Select
                label={`Discovered ${sourceType}`}
                value={quickOptions.some(o => o.target === target) ? target : ''}
                onChange={e => setTarget(e.target.value)}
              >
                {quickOptions.map(o => (
                  <MenuItem key={o.target} value={o.target}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <TextField
            size="small"
            label={sourceType === 'file' ? 'File path (relative or /var/log/...)' : sourceType === 'systemd' ? 'Unit name (e.g. vps-agent)' : 'Target name'}
            value={target}
            onChange={e => setTarget(e.target.value)}
            sx={{ minWidth: 240, flex: 1 }}
          />

          <Button size="small" variant="outlined" startIcon={<RefreshRounded />} disabled={!serverId || loadingSources} onClick={() => refreshSources()}>
            Sources
          </Button>
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ mt: 2 }}>
          <TextField
            size="small"
            placeholder="Filter log lines (text or ISBN)…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            sx={{ flex: 1 }}
          />
          <FormControl size="small" sx={{ minWidth: 110 }}>
            <InputLabel>Level</InputLabel>
            <Select label="Level" value={level} onChange={e => setLevel(e.target.value)}>
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="info">Info</MenuItem>
              <MenuItem value="warn">Warn</MenuItem>
              <MenuItem value="error">Error</MenuItem>
            </Select>
          </FormControl>
          <Button size="small" variant="outlined" startIcon={paused ? <PlayArrowRounded /> : <PauseRounded />} onClick={() => setPaused(p => !p)}>
            {paused ? 'Resume' : 'Pause'}
          </Button>
          <Button size="small" variant="text" onClick={() => setAutoScroll(v => !v)}>
            {autoScroll ? 'Auto-scroll on' : 'Auto-scroll off'}
          </Button>
          <Button size="small" variant="text" startIcon={<DeleteSweepOutlined />} onClick={() => setLines([])}>
            Clear
          </Button>
          <Button size="small" variant="outlined" startIcon={<DownloadOutlined />} disabled={!visibleLines.length} onClick={downloadVisible}>
            Export
          </Button>
        </Stack>
      </Paper>

      {streamError && <Alert severity="error">{streamError}</Alert>}
      {rotatedNotice && <Alert severity="info">Log file rotated or truncated — following the new file cleanly.</Alert>}

      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 2, py: 1, bgcolor: 'background.paper' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip
              size="small"
              color={paused ? 'warning' : target ? 'success' : 'default'}
              label={paused ? 'PAUSED' : target ? 'LIVE STREAM' : 'IDLE'}
            />
            <Typography variant="mono" color="text.secondary" sx={{ fontSize: 12 }}>
              {serverId ? `${serverId} · ${sourceType}:${target || '—'}` : 'Select an online VPS'}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1.5} alignItems="center">
            {latencyMs != null && (
              <Typography variant="mono" color="text.secondary" sx={{ fontSize: 11 }}>
                Latency: {latencyMs} ms
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              {visibleLines.length.toLocaleString()} lines
            </Typography>
          </Stack>
        </Stack>
        <Divider />
        <Box
          sx={{
            height: 520,
            overflow: 'auto',
            p: 2,
            bgcolor: tokens.bg,
            fontFamily: tokens.font.mono,
            fontSize: 12,
            lineHeight: '20px',
          }}
        >
          {visibleLines.map(row => (
            <Box
              key={row.id}
              sx={{
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                py: 0.25,
                color: row.level === 'error' ? 'error.main' : row.level === 'warn' ? 'warning.main' : 'text.primary',
              }}
            >
              <Box component="span" sx={{ color: 'text.disabled', mr: 1.5, userSelect: 'none' }}>
                {new Date(row.ts).toLocaleTimeString()}
              </Box>
              {row.text}
            </Box>
          ))}
          {!visibleLines.length && (
            <Typography variant="body2" color="text.secondary">
              {target ? 'Subscribed — waiting for log lines…' : 'Choose a VPS and a log source above to start streaming in real time.'}
            </Typography>
          )}
          <div ref={bottomRef} />
        </Box>
      </Paper>
    </Stack>
  );
}
