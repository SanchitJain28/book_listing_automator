import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, IconButton, Paper, Stack, Tab, Tabs, TextField,
  Tooltip, Typography,
} from '@mui/material';
import {
  BookmarkAddOutlined, DeleteOutlineRounded, PlayArrowRounded, StopRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import { tokens } from './theme';

const STATUS_COLORS = {
  completed: 'success',
  running: 'primary',
  pending: 'default',
  failed: 'error',
  completed_with_errors: 'warning',
  cancelled: 'warning',
  timeout: 'error',
  offline: 'default',
};

export default function VpsCommandConsole({ hub, initialServerId }) {
  const onlineServers = useMemo(() => hub.servers.filter(s => s.status === 'online'), [hub.servers]);
  const [selectedIds, setSelectedIds] = useState(() => (initialServerId ? [initialServerId] : []));
  const [command, setCommand] = useState('');
  const [cwd, setCwd] = useState('');
  const [timeoutSec, setTimeoutSec] = useState('300');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const [activeRunId, setActiveRunId] = useState(null);
  const [activeTargetId, setActiveTargetId] = useState(null);
  const [dangerPrompt, setDangerPrompt] = useState(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presetDesc, setPresetDesc] = useState('');

  useEffect(() => {
    if (initialServerId) setSelectedIds([initialServerId]);
  }, [initialServerId]);

  useEffect(() => {
    if (!selectedIds.length && onlineServers.length) {
      setSelectedIds([onlineServers[0].id]);
    }
  }, [onlineServers, selectedIds.length]);

  const activeRun = useMemo(
    () => hub.recentRuns.find(r => r.id === activeRunId) || hub.recentRuns[0] || null,
    [hub.recentRuns, activeRunId],
  );

  useEffect(() => {
    if (activeRun && (!activeTargetId || !activeRun.targets.some(t => t.serverId === activeTargetId))) {
      setActiveTargetId(activeRun.targets[0]?.serverId || null);
    }
  }, [activeRun, activeTargetId]);

  function toggleServer(id) {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  function selectAllOnline() {
    setSelectedIds(onlineServers.map(s => s.id));
  }

  async function runCommand(confirmDangerous = false) {
    if (!command.trim() || !selectedIds.length) return;
    setSubmitting(true);
    setErr('');
    try {
      const res = await hub.execCommand({
        command: command.trim(),
        serverIds: selectedIds,
        cwd: cwd.trim(),
        timeoutMs: Math.max(5, Number(timeoutSec) || 300) * 1000,
        confirmDangerous,
      });
      setDangerPrompt(null);
      if (res.run?.id) {
        setActiveRunId(res.run.id);
        setActiveTargetId(res.run.targets?.[0]?.serverId || null);
      }
    } catch (e) {
      if (e.code === 'DANGEROUS_COMMAND') {
        setDangerPrompt({ reasons: e.reasons || [e.message] });
      } else {
        setErr(e.message || 'Command failed to dispatch.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelRun(serverId = null) {
    if (!activeRun) return;
    try {
      await hub.cancelCommand(activeRun.id, serverId);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function saveTemplate() {
    if (!presetName.trim() || !command.trim()) return;
    try {
      await hub.createSavedCommand({
        name: presetName.trim(),
        command: command.trim(),
        description: presetDesc.trim(),
        cwd: cwd.trim(),
      });
      setSaveDialogOpen(false);
      setPresetName('');
      setPresetDesc('');
    } catch (e) {
      setErr(e.message);
    }
  }

  const activeTarget = activeRun?.targets?.find(t => t.serverId === activeTargetId) || null;
  const outputKey = activeRun && activeTarget ? `${activeRun.id}::${activeTarget.serverId}` : '';
  const renderedOutput = (outputKey && hub.liveOutputs[outputKey]) || activeTarget?.outputTail || '';

  return (
    <Stack spacing={2.5}>
      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Stack spacing={2}>
          <Box>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="overline" color="text.secondary">
                Target VPSes ({selectedIds.length} selected · {onlineServers.length} online)
              </Typography>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="text" onClick={selectAllOnline} disabled={!onlineServers.length}>
                  Select all online ({onlineServers.length})
                </Button>
                <Button size="small" variant="text" onClick={() => setSelectedIds([])}>
                  Clear
                </Button>
              </Stack>
            </Stack>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {hub.servers.map(s => {
                const checked = selectedIds.includes(s.id);
                return (
                  <Chip
                    key={s.id}
                    variant={checked ? 'filled' : 'outlined'}
                    color={checked ? 'primary' : 'default'}
                    disabled={s.status !== 'online'}
                    icon={<Checkbox size="small" checked={checked} sx={{ p: 0 }} />}
                    label={`${s.name}${s.status !== 'online' ? ' (offline)' : ''}`}
                    onClick={() => toggleServer(s.id)}
                  />
                );
              })}
              {!hub.servers.length && (
                <Typography variant="body2" color="text.secondary">No servers enrolled yet.</Typography>
              )}
            </Stack>
          </Box>

          <Box>
            <Typography variant="overline" color="text.secondary">Quick presets</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
              {hub.savedCommands.map(preset => (
                <Chip
                  key={preset.id}
                  label={preset.name}
                  variant="outlined"
                  onClick={() => {
                    setCommand(preset.command);
                    setCwd(preset.cwd || '');
                  }}
                  onDelete={preset.id.startsWith('preset_') ? undefined : () => hub.deleteSavedCommand(preset.id)}
                />
              ))}
            </Stack>
          </Box>

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
            <TextField
              fullWidth
              size="small"
              label="Shell command (executes in parallel across selected VPSes)"
              placeholder="e.g. git pull && tmux ls"
              value={command}
              onChange={e => setCommand(e.target.value)}
              onKeyDown={e => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  void runCommand(false);
                }
              }}
              InputProps={{ sx: { fontFamily: tokens.font.mono, fontSize: 13 } }}
            />
            <TextField
              size="small"
              label="Working dir (optional)"
              placeholder="project root"
              value={cwd}
              onChange={e => setCwd(e.target.value)}
              sx={{ width: { xs: '100%', md: 200 } }}
            />
            <TextField
              size="small"
              label="Timeout (s)"
              value={timeoutSec}
              onChange={e => setTimeoutSec(e.target.value)}
              sx={{ width: { xs: '100%', md: 110 } }}
            />
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
            <Typography variant="caption" color="text.secondary">
              Tip: Press ⌘/Ctrl + Enter to run. Every execution is logged to the Hub audit table.
            </Typography>
            <Stack direction="row" spacing={1}>
              <Tooltip title="Save as preset">
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<BookmarkAddOutlined />}
                    disabled={!command.trim()}
                    onClick={() => setSaveDialogOpen(true)}
                  >
                    Save preset
                  </Button>
                </span>
              </Tooltip>
              <Button
                variant="contained"
                startIcon={<PlayArrowRounded />}
                disabled={submitting || !command.trim() || !selectedIds.length}
                onClick={() => runCommand(false)}
              >
                {selectedIds.length > 1 ? `Broadcast to ${selectedIds.length} VPSes` : 'Run command'}
              </Button>
            </Stack>
          </Stack>
        </Stack>
      </Paper>

      {err && <Alert severity="error" onClose={() => setErr('')}>{err}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '340px 1fr' }, gap: 2 }}>
        <Paper variant="outlined" sx={{ overflow: 'hidden', maxHeight: 540, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ px: 2, py: 1.5 }}>
            <Typography variant="h4">Audit history</Typography>
            <Typography variant="caption" color="text.secondary">Recent single & fleet executions</Typography>
          </Box>
          <Divider />
          <Box sx={{ overflow: 'auto', flex: 1 }}>
            {hub.recentRuns.map(run => (
              <Box
                key={run.id}
                onClick={() => setActiveRunId(run.id)}
                sx={{
                  px: 2,
                  py: 1.5,
                  cursor: 'pointer',
                  borderBottom: 1,
                  borderColor: 'divider',
                  bgcolor: activeRun?.id === run.id ? tokens.hover : 'transparent',
                  '&:hover': { bgcolor: tokens.hover },
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                  <Chip size="small" color={STATUS_COLORS[run.status] || 'default'} label={run.status} />
                  <Typography variant="caption" color="text.secondary">
                    {run.targetCount} VPS · {new Date(run.createdAt).toLocaleTimeString()}
                  </Typography>
                </Stack>
                <Typography variant="mono" noWrap sx={{ display: 'block', mt: 0.75, fontSize: 12 }}>
                  {run.command}
                </Typography>
              </Box>
            ))}
            {!hub.recentRuns.length && (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                No commands executed yet.
              </Typography>
            )}
          </Box>
        </Paper>

        <Paper variant="outlined" sx={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 540 }}>
          {activeRun ? (
            <>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1} sx={{ px: 2, py: 1.5 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="mono" sx={{ fontSize: 13, fontWeight: 600, display: 'block' }} noWrap>
                    $ {activeRun.command}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Run {activeRun.id} · {new Date(activeRun.createdAt).toLocaleString()}
                  </Typography>
                </Box>
                {activeRun.status === 'running' && (
                  <Button size="small" color="error" variant="outlined" startIcon={<StopRounded />} onClick={() => cancelRun(null)}>
                    Stop all
                  </Button>
                )}
              </Stack>
              <Divider />
              <Tabs
                value={activeTargetId || false}
                onChange={(_, v) => setActiveTargetId(v)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{ px: 1, minHeight: 42 }}
              >
                {activeRun.targets.map(t => (
                  <Tab
                    key={t.serverId}
                    value={t.serverId}
                    sx={{ minHeight: 42 }}
                    label={
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <span>{hub.serversMap[t.serverId]?.name || t.serverId}</span>
                        <Chip
                          size="small"
                          color={STATUS_COLORS[t.status] || 'default'}
                          label={t.exitCode != null ? `exit ${t.exitCode}` : t.status}
                          sx={{ height: 20, fontSize: 11 }}
                        />
                      </Stack>
                    }
                  />
                ))}
              </Tabs>
              <Divider />
              {activeTarget && (
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 2, py: 0.75, bgcolor: tokens.raised }}>
                  <Typography variant="caption" color="text.secondary">
                    Status: {activeTarget.status}
                    {activeTarget.durationMs != null ? ` · ${(activeTarget.durationMs / 1000).toFixed(2)}s` : ''}
                    {activeTarget.signal ? ` · signal ${activeTarget.signal}` : ''}
                  </Typography>
                  {activeTarget.status === 'running' && (
                    <Button size="small" color="error" startIcon={<StopRounded />} onClick={() => cancelRun(activeTarget.serverId)}>
                      Kill on {activeTarget.serverId}
                    </Button>
                  )}
                </Stack>
              )}
              <Box
                sx={{
                  flex: 1,
                  p: 2,
                  overflow: 'auto',
                  bgcolor: tokens.bg,
                  fontFamily: tokens.font.mono,
                  fontSize: 12,
                  lineHeight: '20px',
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                }}
              >
                {renderedOutput || (activeTarget?.status === 'running' ? 'Running… waiting for output…' : '(No output)')}
              </Box>
            </>
          ) : (
            <Stack alignItems="center" justifyContent="center" sx={{ flex: 1, p: 4 }}>
              <Typography variant="body2" color="text.secondary">
                Run a command above to stream live stdout/stderr from your VPS fleet.
              </Typography>
            </Stack>
          )}
        </Paper>
      </Box>

      {/* Dangerous Command Confirmation Dialog */}
      <Dialog open={Boolean(dangerPrompt)} onClose={() => setDangerPrompt(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningAmberRounded color="warning" /> Confirm Destructive Command
        </DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            This command matched safety guardrails: {(dangerPrompt?.reasons || []).join('; ')}.
          </Alert>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Targets ({selectedIds.length} VPSes): <strong>{selectedIds.join(', ')}</strong>
          </Typography>
          <Paper variant="outlined" sx={{ p: 1.5, bgcolor: tokens.bg }}>
            <Typography variant="mono" sx={{ fontSize: 12 }}>{command}</Typography>
          </Paper>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDangerPrompt(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => runCommand(true)}>
            Yes, execute anyway
          </Button>
        </DialogActions>
      </Dialog>

      {/* Save Preset Dialog */}
      <Dialog open={saveDialogOpen} onClose={() => setSaveDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Save Command Preset</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Preset name" size="small" fullWidth value={presetName} onChange={e => setPresetName(e.target.value)} />
            <TextField label="Description (optional)" size="small" fullWidth value={presetDesc} onChange={e => setPresetDesc(e.target.value)} />
            <Paper variant="outlined" sx={{ p: 1.5, bgcolor: tokens.bg }}>
              <Typography variant="mono" sx={{ fontSize: 12 }}>{command}</Typography>
            </Paper>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaveDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!presetName.trim()} onClick={saveTemplate}>Save</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
