import { useState } from 'react';
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Paper, Stack, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import {
  AddRounded, CheckCircleOutlineRounded, ContentCopyRounded, DnsOutlined,
  FolderOpenOutlined, LockOutlined, SettingsOutlined, SyncProblemRounded,
  TerminalRounded, TextSnippetOutlined,
} from '@mui/icons-material';
import { useVpsHub } from './lib/useVpsHub';
import VpsFleetOverview from './VpsFleetOverview';
import VpsHubLogs from './VpsHubLogs';
import VpsCommandConsole from './VpsCommandConsole';
import VpsFileBrowser from './VpsFileBrowser';
import { tokens } from './theme';

export default function VpsHub() {
  const hub = useVpsHub();
  const [tab, setTab] = useState('fleet');
  const [logTarget, setLogTarget] = useState(null);
  const [cmdServerId, setCmdServerId] = useState(null);
  const [fileServerId, setFileServerId] = useState(null);

  // Settings / Auth dialog
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hubUrlInput, setHubUrlInput] = useState(hub.hubUrl);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Enroll new VPS dialog
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrollName, setEnrollName] = useState('');
  const [enrollId, setEnrollId] = useState('');
  const [enrollTags, setEnrollTags] = useState('scrapers');
  const [enrollResult, setEnrollResult] = useState(null);
  const [enrollBusy, setEnrollBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const onlineCount = hub.servers.filter(s => s.status === 'online').length;

  async function handleLogin(e) {
    e?.preventDefault();
    setAuthError('');
    try {
      await hub.login(passwordInput);
      setPasswordInput('');
      setSettingsOpen(false);
    } catch (err) {
      setAuthError(err.message);
    }
  }

  async function handleGenerateEnroll() {
    setEnrollBusy(true);
    setCopied(false);
    try {
      const res = await hub.createEnrollToken({
        serverId: enrollId.trim() || undefined,
        name: enrollName.trim() || undefined,
        tags: enrollTags.split(',').map(s => s.trim()).filter(Boolean),
      });
      setEnrollResult(res);
    } catch (err) {
      hub.setError(err.message);
    } finally {
      setEnrollBusy(false);
    }
  }

  function copyInstallCmd() {
    if (!enrollResult?.installCommand) return;
    navigator.clipboard?.writeText(enrollResult.installCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="overline" color="text.secondary">Real-time agent fleet</Typography>
            <Chip
              size="small"
              color={hub.connectionState === 'Live' ? 'success' : hub.connectionState === 'Auth required' ? 'warning' : 'error'}
              icon={hub.connectionState === 'Live' ? <CheckCircleOutlineRounded /> : <SyncProblemRounded />}
              label={`${hub.connectionState} · ${onlineCount}/${hub.servers.length} online`}
            />
          </Stack>
          <Typography variant="h1" sx={{ mt: 0.5 }}>VPS Hub</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Sub-second logs, fleet command execution, live telemetry, and file sync over outbound WSS ({hub.hubUrl}).
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}>
          <Button variant="outlined" startIcon={<SettingsOutlined />} onClick={() => { setHubUrlInput(hub.hubUrl); setSettingsOpen(true); }}>
            Hub settings
          </Button>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            disabled={hub.connectionState !== 'Live'}
            onClick={() => { setEnrollResult(null); setEnrollOpen(true); }}
          >
            Enroll VPS
          </Button>
        </Stack>
      </Stack>

      {hub.error && (
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" onClick={() => setSettingsOpen(true)}>Configure Hub</Button>}
        >
          {hub.error}
        </Alert>
      )}

      {hub.connectionState === 'Auth required' && (
        <Paper variant="outlined" sx={{ p: 3, maxWidth: 440 }}>
          <Stack component="form" onSubmit={handleLogin} spacing={2}>
            <Stack direction="row" spacing={1} alignItems="center">
              <LockOutlined color="primary" />
              <Typography variant="h4">Sign in to VPS Hub</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Enter your Hub admin password or admin token for <code>{hub.hubUrl}</code>.
            </Typography>
            {authError && <Alert severity="error">{authError}</Alert>}
            <TextField
              type="password"
              size="small"
              label="Admin password or token"
              value={passwordInput}
              onChange={e => setPasswordInput(e.target.value)}
              autoFocus
              fullWidth
            />
            <Button type="submit" variant="contained" disabled={!passwordInput.trim()}>
              Sign in
            </Button>
          </Stack>
        </Paper>
      )}

      {hub.connectionState !== 'Auth required' && (
        <>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tab value="fleet" icon={<DnsOutlined fontSize="small" />} iconPosition="start" label={`Fleet (${hub.servers.length})`} />
            <Tab value="logs" icon={<TextSnippetOutlined fontSize="small" />} iconPosition="start" label="Live logs" />
            <Tab value="commands" icon={<TerminalRounded fontSize="small" />} iconPosition="start" label="Fleet commands" />
            <Tab value="files" icon={<FolderOpenOutlined fontSize="small" />} iconPosition="start" label="Files & sync" />
          </Tabs>

          {tab === 'fleet' && (
            <VpsFleetOverview
              hub={hub}
              onOpenLogs={(serverId, extra = {}) => {
                setLogTarget({ serverId, ...extra });
                setTab('logs');
              }}
              onOpenCommand={serverId => {
                setCmdServerId(serverId);
                setTab('commands');
              }}
              onOpenFiles={serverId => {
                setFileServerId(serverId);
                setTab('files');
              }}
            />
          )}
          {tab === 'logs' && <VpsHubLogs hub={hub} initialTarget={logTarget} />}
          {tab === 'commands' && <VpsCommandConsole hub={hub} initialServerId={cmdServerId} />}
          {tab === 'files' && <VpsFileBrowser hub={hub} initialServerId={fileServerId} />}
        </>
      )}

      {/* Hub Settings Dialog */}
      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>VPS Hub Connection Settings</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              size="small"
              label="Hub Server URL (HTTPS or local HTTP)"
              placeholder="https://hub.yourdomain.com"
              value={hubUrlInput}
              onChange={e => setHubUrlInput(e.target.value)}
              helperText="Use https://hub.yourdomain.com for your dedicated Hub VPS, or http://127.0.0.1:8787 for local testing."
            />
            {hub.authState.authEnabled && (
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="body2" color="text.secondary">
                  Session: {hub.authState.authenticated ? 'Authenticated' : 'Signed out'}
                </Typography>
                {hub.authState.authenticated && (
                  <Button size="small" color="error" onClick={() => hub.logout()}>Sign out</Button>
                )}
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSettingsOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              hub.setHubUrl(hubUrlInput);
              setSettingsOpen(false);
            }}
          >
            Save & reconnect
          </Button>
        </DialogActions>
      </Dialog>

      {/* Enroll New VPS Dialog */}
      <Dialog open={enrollOpen} onClose={() => setEnrollOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Enroll New VPS Agent</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Generate a one-time 30-minute enrollment command and run it on your VPS. It installs the Node.js 22 agent as a systemd service and connects outbound via WSS.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField size="small" fullWidth label="Display name" placeholder="VPS 12" value={enrollName} onChange={e => setEnrollName(e.target.value)} />
              <TextField size="small" fullWidth label="Server ID (optional)" placeholder="vps-12" value={enrollId} onChange={e => setEnrollId(e.target.value)} />
              <TextField size="small" fullWidth label="Tags" placeholder="scrapers, google-links" value={enrollTags} onChange={e => setEnrollTags(e.target.value)} />
            </Stack>

            {enrollResult && (
              <Paper variant="outlined" sx={{ p: 2, bgcolor: tokens.bg }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    One-time install command (expires {new Date(enrollResult.expiresAt).toLocaleTimeString()})
                  </Typography>
                  <Button size="small" startIcon={<ContentCopyRounded />} onClick={copyInstallCmd}>
                    {copied ? 'Copied!' : 'Copy'}
                  </Button>
                </Stack>
                <Typography variant="mono" sx={{ fontSize: 12, wordBreak: 'break-all', display: 'block' }}>
                  {enrollResult.installCommand}
                </Typography>
              </Paper>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEnrollOpen(false)}>Close</Button>
          <Button variant="contained" disabled={enrollBusy} onClick={handleGenerateEnroll}>
            {enrollResult ? 'Generate fresh token' : 'Generate install command'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
