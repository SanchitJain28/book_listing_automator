import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Breadcrumbs, Button, Chip, Divider, FormControl, InputLabel,
  Link, MenuItem, Paper, Select, Stack, TextField, Typography,
} from '@mui/material';
import {
  CloudUploadOutlined, DescriptionOutlined, DownloadOutlined, FolderOutlined,
  RefreshRounded, ArrowUpwardRounded,
} from '@mui/icons-material';
import DataGrid from './DashboardDataGrid';

const formatBytes = bytes => {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
};

export default function VpsFileBrowser({ hub, initialServerId }) {
  const onlineServers = useMemo(() => hub.servers.filter(s => s.status === 'online'), [hub.servers]);
  const [serverId, setServerId] = useState(initialServerId || '');
  const [currentDir, setCurrentDir] = useState('output');
  const [listing, setListing] = useState({ path: '', parentPath: null, items: [] });
  const [loading, setLoading] = useState(false);
  const [busyMsg, setBusyMsg] = useState('');
  const [err, setErr] = useState('');
  const [pushTargets, setPushTargets] = useState([]);
  const [pushDestPath, setPushDestPath] = useState('input-data/');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (initialServerId) setServerId(initialServerId);
  }, [initialServerId]);

  useEffect(() => {
    if (!serverId && onlineServers.length) {
      setServerId(onlineServers[0].id);
    }
  }, [onlineServers, serverId]);

  async function loadDir(dir = currentDir, id = serverId) {
    if (!id) return;
    setLoading(true);
    setErr('');
    try {
      const data = await hub.listFiles(id, dir);
      setListing({ path: data.path || '', parentPath: data.parentPath, items: data.items || [] });
      setCurrentDir(data.path || '');
    } catch (e) {
      // Fall back to project root if default "output" folder doesn't exist
      if (dir === 'output') {
        try {
          const rootData = await hub.listFiles(id, '');
          setListing({ path: rootData.path || '', parentPath: rootData.parentPath, items: rootData.items || [] });
          setCurrentDir(rootData.path || '');
          return;
        } catch {}
      }
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (serverId && hub.serversMap[serverId]?.status === 'online') {
      void loadDir(currentDir, serverId);
    }
  }, [serverId]);

  async function handleDownload(remotePath) {
    setBusyMsg(`Streaming ${remotePath} from ${serverId}…`);
    setErr('');
    try {
      const { blob, name } = await hub.downloadFile(serverId, remotePath);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${serverId}-${name}`;
      a.click();
      URL.revokeObjectURL(url);
      setBusyMsg(`Downloaded ${name} (${formatBytes(blob.size)})`);
    } catch (e) {
      setErr(e.message);
      setBusyMsg('');
    }
  }

  async function handleUploadFile(file) {
    if (!file) return;
    const targets = pushTargets.length ? pushTargets : serverId ? [serverId] : [];
    if (!targets.length) {
      setErr('Choose at least one online VPS to upload to.');
      return;
    }
    const base = pushDestPath.trim().replace(/^\/+/, '');
    const dest = !base || base.endsWith('/') ? `${base}${file.name}` : base;

    setBusyMsg(`Uploading ${file.name} to ${targets.length} VPS(es)…`);
    setErr('');
    const results = await Promise.allSettled(targets.map(id => hub.uploadFile(id, dest, file)));
    const okCount = results.filter(r => r.status === 'fulfilled').length;
    const failed = results
      .map((r, i) => (r.status === 'rejected' ? `${targets[i]}: ${r.reason?.message}` : null))
      .filter(Boolean);
    if (failed.length) {
      setErr(`Uploaded to ${okCount}/${targets.length}. Failures: ${failed.join(' | ')}`);
    } else {
      setBusyMsg(`Uploaded ${file.name} to ${dest} on ${okCount} VPS(es).`);
      if (targets.includes(serverId)) void loadDir(currentDir, serverId);
    }
  }

  const columns = useMemo(
    () => [
      {
        field: 'name',
        headerName: 'Name',
        flex: 1,
        minWidth: 240,
        renderCell: ({ row }) => (
          <Stack direction="row" spacing={1} alignItems="center" sx={{ height: '100%' }}>
            {row.type === 'dir' ? <FolderOutlined fontSize="small" color="primary" /> : <DescriptionOutlined fontSize="small" color="action" />}
            <Typography variant={row.type === 'dir' ? 'subtitle2' : 'mono'} sx={{ fontSize: 13 }}>
              {row.name}
            </Typography>
          </Stack>
        ),
      },
      {
        field: 'type',
        headerName: 'Type',
        width: 90,
        renderCell: ({ value }) => <Chip size="small" label={value} variant="outlined" />,
      },
      {
        field: 'size',
        headerName: 'Size',
        width: 110,
        renderCell: ({ row }) => <Typography variant="mono">{row.type === 'dir' ? '—' : formatBytes(row.size)}</Typography>,
      },
      {
        field: 'mtimeMs',
        headerName: 'Modified',
        width: 180,
        renderCell: ({ value }) => <Typography variant="caption" color="text.secondary">{value ? new Date(value).toLocaleString() : '—'}</Typography>,
      },
      {
        field: 'actions',
        headerName: 'Actions',
        width: 130,
        sortable: false,
        renderCell: ({ row }) =>
          row.type === 'file' ? (
            <Button size="small" startIcon={<DownloadOutlined />} onClick={e => { e.stopPropagation(); handleDownload(row.path); }}>
              Pull
            </Button>
          ) : (
            <Button size="small" variant="text" onClick={e => { e.stopPropagation(); loadDir(row.path); }}>
              Open
            </Button>
          ),
      },
    ],
    [serverId, currentDir],
  );

  const crumbs = (listing.path || '').split('/').filter(Boolean);

  return (
    <Stack spacing={2.5}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} justifyContent="space-between">
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Browse VPS</InputLabel>
              <Select label="Browse VPS" value={serverId} onChange={e => setServerId(e.target.value)}>
                {hub.servers.map(s => (
                  <MenuItem key={s.id} value={s.id} disabled={s.status !== 'online'}>
                    {s.name} ({s.status})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button size="small" variant="outlined" onClick={() => loadDir('output/google-links')}>output/google-links</Button>
            <Button size="small" variant="outlined" onClick={() => loadDir('input-data')}>input-data</Button>
            <Button size="small" variant="outlined" onClick={() => loadDir('logs')}>logs</Button>
            <Button size="small" variant="text" startIcon={<RefreshRounded />} disabled={!serverId || loading} onClick={() => loadDir(currentDir)}>
              Refresh
            </Button>
          </Stack>
        </Stack>

        <Divider sx={{ my: 2 }} />

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
          <TextField
            size="small"
            label="Push destination folder/path"
            value={pushDestPath}
            onChange={e => setPushDestPath(e.target.value)}
            sx={{ minWidth: 220 }}
          />
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ flex: 1 }}>
            {onlineServers.map(s => {
              const selected = pushTargets.includes(s.id);
              return (
                <Chip
                  key={s.id}
                  size="small"
                  label={s.name}
                  color={selected ? 'primary' : 'default'}
                  variant={selected ? 'filled' : 'outlined'}
                  onClick={() => setPushTargets(prev => (prev.includes(s.id) ? prev.filter(x => x !== s.id) : [...prev, s.id]))}
                />
              );
            })}
          </Stack>
          <input
            ref={fileInputRef}
            type="file"
            style={{ display: 'none' }}
            onChange={e => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleUploadFile(f);
            }}
          />
          <Button
            variant="contained"
            startIcon={<CloudUploadOutlined />}
            disabled={!onlineServers.length}
            onClick={() => fileInputRef.current?.click()}
          >
            {pushTargets.length > 1 ? `Push file to ${pushTargets.length} VPSes` : 'Push file to VPS'}
          </Button>
        </Stack>
      </Paper>

      {err && <Alert severity="error" onClose={() => setErr('')}>{err}</Alert>}
      {busyMsg && <Alert severity="info" onClose={() => setBusyMsg('')}>{busyMsg}</Alert>}

      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 2, py: 1.25 }}>
          <Button
            size="small"
            variant="text"
            startIcon={<ArrowUpwardRounded />}
            disabled={listing.parentPath === null}
            onClick={() => loadDir(listing.parentPath || '')}
          >
            Up
          </Button>
          <Breadcrumbs>
            <Link component="button" variant="body2" onClick={() => loadDir('')}>
              project-root
            </Link>
            {crumbs.map((seg, i) => {
              const segPath = crumbs.slice(0, i + 1).join('/');
              return (
                <Link key={segPath} component="button" variant="body2" onClick={() => loadDir(segPath)}>
                  {seg}
                </Link>
              );
            })}
          </Breadcrumbs>
        </Stack>
        <Divider />
        <Box sx={{ height: 480, width: '100%' }}>
          <DataGrid
            rows={listing.items}
            getRowId={r => r.path}
            columns={columns}
            loading={loading}
            rowHeight={52}
            disableRowSelectionOnClick
            onRowClick={({ row }) => {
              if (row.type === 'dir') void loadDir(row.path);
            }}
            sx={{ '& .MuiDataGrid-row': { cursor: 'pointer' } }}
          />
        </Box>
      </Paper>
    </Stack>
  );
}
