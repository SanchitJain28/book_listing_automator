import { useMemo, useState } from 'react';
import {
  Alert, Box, Button, Card, Chip, Divider, Drawer, IconButton, InputAdornment,
  LinearProgress, Paper, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import {
  CheckCircleOutlineRounded, CloseRounded, ComputerOutlined, FolderOpenOutlined,
  MemoryRounded, RadioButtonUncheckedRounded, SearchRounded, StorageRounded,
  SystemUpdateAltRounded, TerminalRounded, TextSnippetOutlined, DeleteOutlineRounded,
} from '@mui/icons-material';
import DataGrid from './DashboardDataGrid';
import { tokens } from './theme';

const gib = bytes => (bytes == null ? '—' : `${(bytes / 1024 ** 3).toFixed(1)} GiB`);
const formatUptime = sec => {
  if (!sec && sec !== 0) return '—';
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
};

function MetricCard({ label, value, caption, icon }) {
  return (
    <Card sx={{ p: 2.5, minWidth: 0 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        <Box sx={{ p: 0.75, borderRadius: 1, bgcolor: tokens.raised, border: 1, borderColor: 'divider', display: 'flex', color: 'text.secondary' }}>
          {icon}
        </Box>
      </Stack>
      <Typography variant="h2" sx={{ mt: 1, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{caption}</Typography>
    </Card>
  );
}

function PercentBar({ value, label }) {
  const pct = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
  const color = pct == null ? 'primary' : pct >= 90 ? 'error' : pct >= 75 ? 'warning' : 'primary';
  return (
    <Box sx={{ width: '100%' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="caption" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {pct == null ? '—' : `${pct.toFixed(0)}%`}
        </Typography>
        {label && <Typography variant="caption" color="text.secondary">{label}</Typography>}
      </Stack>
      <LinearProgress variant="determinate" value={pct ?? 0} color={color} sx={{ mt: 0.5, height: 5, borderRadius: 1 }} />
    </Box>
  );
}

export default function VpsFleetOverview({ hub, onOpenLogs, onOpenCommand, onOpenFiles }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [editTags, setEditTags] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const selectedServer = selectedId ? hub.serversMap[selectedId] || null : null;

  function openInspector(server) {
    setSelectedId(server.id);
    setEditTags((server.tags || []).join(', '));
    hub.setFocusServer(server.id);
  }

  function closeInspector() {
    setSelectedId(null);
    hub.setFocusServer(null);
  }

  const onlineServers = useMemo(() => hub.servers.filter(s => s.status === 'online'), [hub.servers]);

  const stats = useMemo(() => {
    let cpuSum = 0;
    let cpuCount = 0;
    let memUsed = 0;
    let memTotal = 0;
    let tmuxCount = 0;
    for (const s of onlineServers) {
      if (s.telemetry?.cpu?.percent != null) {
        cpuSum += s.telemetry.cpu.percent;
        cpuCount += 1;
      }
      if (s.telemetry?.memory) {
        memUsed += s.telemetry.memory.usedBytes || 0;
        memTotal += s.telemetry.memory.totalBytes || 0;
      }
      tmuxCount += s.telemetry?.tmuxSessions?.length || 0;
    }
    return {
      online: onlineServers.length,
      total: hub.servers.length,
      avgCpu: cpuCount ? `${(cpuSum / cpuCount).toFixed(1)}%` : '—',
      ramUsed: memTotal ? `${gib(memUsed)} / ${gib(memTotal)}` : '—',
      tmuxCount,
    };
  }, [hub.servers, onlineServers]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hub.servers.filter(s => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${s.id} ${s.name} ${s.ip} ${s.hostname} ${(s.tags || []).join(' ')} ${s.gitCommit}`.toLowerCase();
      return hay.includes(q);
    });
  }, [hub.servers, query, statusFilter]);

  const columns = useMemo(
    () => [
      {
        field: 'name',
        headerName: 'VPS',
        minWidth: 180,
        flex: 1,
        renderCell: ({ row }) => (
          <Stack justifyContent="center" sx={{ height: '100%' }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="subtitle2">{row.name}</Typography>
              {(row.tags || []).slice(0, 2).map(tag => (
                <Chip key={tag} label={tag} size="small" sx={{ height: 20, fontSize: 11 }} />
              ))}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {row.id}{row.ip ? ` · ${row.ip}` : ''}
            </Typography>
          </Stack>
        ),
      },
      {
        field: 'status',
        headerName: 'Status',
        width: 120,
        renderCell: ({ row }) => (
          <Chip
            size="small"
            color={row.status === 'online' ? 'success' : 'default'}
            icon={row.status === 'online' ? <CheckCircleOutlineRounded /> : <RadioButtonUncheckedRounded />}
            label={row.status === 'online' ? 'Online' : 'Offline'}
          />
        ),
      },
      {
        field: 'rttMs',
        headerName: 'Latency',
        width: 96,
        renderCell: ({ row }) => (
          <Typography variant="mono" color={row.status === 'online' ? 'text.primary' : 'text.secondary'}>
            {row.status === 'online' && row.rttMs != null ? `${row.rttMs} ms` : '—'}
          </Typography>
        ),
      },
      {
        field: 'cpu',
        headerName: 'CPU',
        width: 130,
        valueGetter: (_, row) => row.telemetry?.cpu?.percent ?? -1,
        renderCell: ({ row }) => (
          <PercentBar
            value={row.status === 'online' ? row.telemetry?.cpu?.percent : null}
            label={row.telemetry?.cpu?.cores ? `${row.telemetry.cpu.cores}c` : ''}
          />
        ),
      },
      {
        field: 'memory',
        headerName: 'RAM',
        width: 145,
        valueGetter: (_, row) => row.telemetry?.memory?.usedPercent ?? -1,
        renderCell: ({ row }) => (
          <PercentBar
            value={row.status === 'online' ? row.telemetry?.memory?.usedPercent : null}
            label={row.telemetry?.memory?.totalBytes ? gib(row.telemetry.memory.usedBytes) : ''}
          />
        ),
      },
      {
        field: 'disk',
        headerName: 'Disk',
        width: 130,
        valueGetter: (_, row) => row.telemetry?.disk?.usedPercent ?? -1,
        renderCell: ({ row }) => (
          <PercentBar
            value={row.status === 'online' ? row.telemetry?.disk?.usedPercent : null}
            label={row.telemetry?.disk?.freeBytes ? `${gib(row.telemetry.disk.freeBytes)} free` : ''}
          />
        ),
      },
      {
        field: 'tmux',
        headerName: 'Tmux',
        width: 84,
        valueGetter: (_, row) => row.telemetry?.tmuxSessions?.length ?? 0,
        renderCell: ({ row }) => (
          <Typography variant="mono">{row.telemetry?.tmuxSessions?.length ?? 0}</Typography>
        ),
      },
      {
        field: 'gitCommit',
        headerName: 'Commit',
        width: 96,
        renderCell: ({ value }) => <Typography variant="mono" color="text.secondary">{value || '—'}</Typography>,
      },
      {
        field: 'actions',
        headerName: 'Quick actions',
        width: 185,
        sortable: false,
        filterable: false,
        renderCell: ({ row }) => (
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ height: '100%' }}>
            <Tooltip title="Live logs">
              <span>
                <IconButton
                  size="small"
                  disabled={row.status !== 'online'}
                  onClick={e => { e.stopPropagation(); onOpenLogs(row.id); }}
                >
                  <TextSnippetOutlined fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Run command">
              <span>
                <IconButton
                  size="small"
                  disabled={row.status !== 'online'}
                  onClick={e => { e.stopPropagation(); onOpenCommand(row.id); }}
                >
                  <TerminalRounded fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Browse & sync files">
              <span>
                <IconButton
                  size="small"
                  disabled={row.status !== 'online'}
                  onClick={e => { e.stopPropagation(); onOpenFiles(row.id); }}
                >
                  <FolderOpenOutlined fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Button size="small" variant="text" onClick={e => { e.stopPropagation(); openInspector(row); }}>
              Inspect
            </Button>
          </Stack>
        ),
      },
    ],
    [onOpenLogs, onOpenCommand, onOpenFiles],
  );

  async function saveTags() {
    if (!selectedServer) return;
    const tags = editTags.split(',').map(s => s.trim()).filter(Boolean);
    try {
      await hub.updateServerMeta(selectedServer.id, { tags });
      setActionMsg('Updated server tags.');
    } catch (e) {
      setActionMsg(e.message);
    }
  }

  async function triggerSelfUpdate() {
    if (!selectedServer) return;
    try {
      const res = await hub.updateAgent(selectedServer.id);
      setActionMsg(res.message || 'Update triggered.');
    } catch (e) {
      setActionMsg(e.message);
    }
  }

  async function removeServer() {
    if (!selectedServer) return;
    if (!window.confirm(`Remove ${selectedServer.name} (${selectedServer.id}) from Hub? Its agent token will be revoked.`)) return;
    try {
      await hub.deleteServer(selectedServer.id);
      closeInspector();
    } catch (e) {
      setActionMsg(e.message);
    }
  }

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
        <MetricCard label="Connected VPSes" value={`${stats.online} / ${stats.total}`} caption="Persistent WSS agent links" icon={<ComputerOutlined fontSize="small" />} />
        <MetricCard label="Fleet avg CPU" value={stats.avgCpu} caption="Across online agents" icon={<MemoryRounded fontSize="small" />} />
        <MetricCard label="Fleet RAM used" value={stats.ramUsed} caption="Aggregated live memory" icon={<StorageRounded fontSize="small" />} />
        <MetricCard label="Active tmux sessions" value={stats.tmuxCount} caption="Running scrapers & shells" icon={<TerminalRounded fontSize="small" />} />
      </Box>

      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ p: 2 }}>
          <TextField
            size="small"
            placeholder="Filter by VPS name, ID, IP, tag, or commit…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 18 }} /></InputAdornment> }}
            sx={{ flex: 1 }}
          />
          <Stack direction="row" spacing={1}>
            {['all', 'online', 'offline'].map(st => (
              <Chip
                key={st}
                label={st === 'all' ? `All (${hub.servers.length})` : st === 'online' ? `Online (${stats.online})` : `Offline (${hub.servers.length - stats.online})`}
                color={statusFilter === st ? 'primary' : 'default'}
                variant={statusFilter === st ? 'filled' : 'outlined'}
                onClick={() => setStatusFilter(st)}
              />
            ))}
          </Stack>
        </Stack>
        <Divider />
        <Box sx={{ height: 500, width: '100%' }}>
          <DataGrid
            rows={rows}
            columns={columns}
            rowHeight={64}
            disableRowSelectionOnClick
            onRowClick={({ row }) => openInspector(row)}
            pageSizeOptions={[25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 50 } } }}
            sx={{ '& .MuiDataGrid-row': { cursor: 'pointer' } }}
          />
        </Box>
      </Paper>

      <Drawer
        anchor="right"
        open={Boolean(selectedServer)}
        onClose={closeInspector}
        PaperProps={{ sx: { width: { xs: '100%', md: 640 }, p: 3, borderLeft: 1, borderColor: 'divider' } }}
      >
        {selectedServer && (
          <Stack spacing={2.5} sx={{ height: '100%', overflow: 'auto' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
              <Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="h3">{selectedServer.name}</Typography>
                  <Chip
                    size="small"
                    color={selectedServer.status === 'online' ? 'success' : 'default'}
                    label={selectedServer.status === 'online' ? 'Online (1.5s live)' : 'Offline'}
                  />
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  ID: {selectedServer.id} · IP: {selectedServer.ip || '—'} · {selectedServer.osInfo || 'Linux'} · Agent {selectedServer.agentVersion || 'v1'}
                </Typography>
              </Box>
              <IconButton onClick={closeInspector}><CloseRounded /></IconButton>
            </Stack>

            {actionMsg && <Alert severity="info" onClose={() => setActionMsg('')}>{actionMsg}</Alert>}

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button size="small" variant="contained" startIcon={<TextSnippetOutlined />} disabled={selectedServer.status !== 'online'} onClick={() => { closeInspector(); onOpenLogs(selectedServer.id); }}>
                Stream logs
              </Button>
              <Button size="small" variant="outlined" startIcon={<TerminalRounded />} disabled={selectedServer.status !== 'online'} onClick={() => { closeInspector(); onOpenCommand(selectedServer.id); }}>
                Run command
              </Button>
              <Button size="small" variant="outlined" startIcon={<FolderOpenOutlined />} disabled={selectedServer.status !== 'online'} onClick={() => { closeInspector(); onOpenFiles(selectedServer.id); }}>
                Browse files
              </Button>
              <Button size="small" variant="outlined" startIcon={<SystemUpdateAltRounded />} disabled={selectedServer.status !== 'online'} onClick={triggerSelfUpdate}>
                Update agent
              </Button>
              <Button size="small" color="error" variant="text" startIcon={<DeleteOutlineRounded />} onClick={removeServer}>
                Revoke & remove
              </Button>
            </Stack>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5 }}>
              <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Typography variant="caption" color="text.secondary">CPU / Load</Typography>
                <Typography variant="h4" sx={{ mt: 0.5 }}>
                  {selectedServer.telemetry?.cpu?.percent != null ? `${selectedServer.telemetry.cpu.percent}%` : '—'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Load {(selectedServer.telemetry?.cpu?.loadAvg || []).join(' / ') || '—'}
                </Typography>
              </Paper>
              <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Memory</Typography>
                <Typography variant="h4" sx={{ mt: 0.5 }}>
                  {gib(selectedServer.telemetry?.memory?.usedBytes)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  of {gib(selectedServer.telemetry?.memory?.totalBytes)}
                </Typography>
              </Paper>
              <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Typography variant="caption" color="text.secondary">Uptime / RTT</Typography>
                <Typography variant="h4" sx={{ mt: 0.5 }}>
                  {formatUptime(selectedServer.telemetry?.uptimeSec)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  RTT {selectedServer.rttMs != null ? `${selectedServer.rttMs} ms` : '—'}
                </Typography>
              </Paper>
            </Box>

            <Stack direction="row" spacing={1}>
              <TextField
                size="small"
                fullWidth
                label="Tags (comma separated)"
                value={editTags}
                onChange={e => setEditTags(e.target.value)}
              />
              <Button variant="outlined" onClick={saveTags}>Save</Button>
            </Stack>

            <Box>
              <Typography variant="overline" color="text.secondary">Active tmux sessions</Typography>
              <Stack spacing={1} sx={{ mt: 1 }}>
                {(selectedServer.telemetry?.tmuxSessions || []).length ? (
                  selectedServer.telemetry.tmuxSessions.map(sess => (
                    <Paper key={sess.name} variant="outlined" sx={{ p: 1.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="mono">{sess.name}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {sess.windows} window(s) {sess.attached ? '· attached' : ''}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          closeInspector();
                          onOpenLogs(selectedServer.id, { sourceType: 'tmux', target: sess.name });
                        }}
                      >
                        Tail pane
                      </Button>
                    </Paper>
                  ))
                ) : (
                  <Typography variant="body2" color="text.secondary">No active tmux sessions detected.</Typography>
                )}
              </Stack>
            </Box>

            <Box>
              <Typography variant="overline" color="text.secondary">Top processes by RAM</Typography>
              <Paper variant="outlined" sx={{ mt: 1, overflow: 'hidden' }}>
                {(selectedServer.telemetry?.processes || []).slice(0, 10).map(proc => (
                  <Stack
                    key={`${proc.pid}-${proc.name}`}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ px: 1.5, py: 0.75, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}
                  >
                    <Typography variant="mono" sx={{ fontSize: 12 }}>
                      {proc.pid} · {proc.name}
                    </Typography>
                    <Typography variant="mono" color="text.secondary" sx={{ fontSize: 12 }}>
                      {gib(proc.rssBytes)} · {proc.cpu}% CPU
                    </Typography>
                  </Stack>
                ))}
                {!(selectedServer.telemetry?.processes || []).length && (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>Waiting for telemetry snapshot…</Typography>
                )}
              </Paper>
            </Box>
          </Stack>
        )}
      </Drawer>
    </Stack>
  );
}
