import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  DeleteSweepOutlined,
  DownloadOutlined,
  PauseRounded,
  PlayArrowRounded,
  RefreshRounded,
} from "@mui/icons-material";
import { useVpsHubLogs } from "../../hooks/useVpsHubLogs";
import { tokens } from "../../theme";

export default function VpsHubLogs({ hub, initialTarget }) {
  const logs = useVpsHubLogs(hub, initialTarget);

  return (
    <Stack spacing={2.5}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ md: "center" }}
          flexWrap="wrap"
          useFlexGap
        >
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>VPS</InputLabel>
            <Select
              label="VPS"
              value={logs.serverId}
              onChange={(e) => logs.selectServer(e.target.value)}
            >
              {hub.servers.map((s) => (
                <MenuItem
                  key={s.id}
                  value={s.id}
                  disabled={s.status !== "online"}
                >
                  {s.name} ({s.status})
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Source type</InputLabel>
            <Select
              label="Source type"
              value={logs.sourceType}
              onChange={(e) => logs.selectSourceType(e.target.value)}
            >
              <MenuItem value="file">Log file</MenuItem>
              <MenuItem value="tmux">Tmux pane</MenuItem>
              <MenuItem value="systemd">Systemd unit</MenuItem>
              <MenuItem value="docker">Docker container</MenuItem>
            </Select>
          </FormControl>

          {logs.quickOptions.length > 0 && logs.sourceType !== "systemd" && (
            <FormControl size="small" sx={{ minWidth: 240, flex: 1 }}>
              <InputLabel>Discovered {logs.sourceType}</InputLabel>
              <Select
                label={`Discovered ${logs.sourceType}`}
                value={
                  logs.quickOptions.some((o) => o.target === logs.target)
                    ? logs.target
                    : ""
                }
                onChange={(e) => logs.setTarget(e.target.value)}
              >
                {logs.quickOptions.map((o) => (
                  <MenuItem key={o.target} value={o.target}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <TextField
            size="small"
            label={
              logs.sourceType === "file"
                ? "File path (relative or /var/log/...)"
                : logs.sourceType === "systemd"
                  ? "Unit name (e.g. vps-agent)"
                  : "Target name"
            }
            value={logs.target}
            onChange={(e) => logs.setTarget(e.target.value)}
            sx={{ minWidth: 240, flex: 1 }}
          />

          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshRounded />}
            disabled={!logs.serverId || logs.loadingSources}
            onClick={() => logs.refreshSources()}
          >
            Sources
          </Button>
        </Stack>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ sm: "center" }}
          sx={{ mt: 2 }}
        >
          <TextField
            size="small"
            placeholder="Filter log lines (text or ISBN)…"
            value={logs.search}
            onChange={(e) => logs.setSearch(e.target.value)}
            sx={{ flex: 1 }}
          />
          <FormControl size="small" sx={{ minWidth: 110 }}>
            <InputLabel>Level</InputLabel>
            <Select
              label="Level"
              value={logs.level}
              onChange={(e) => logs.setLevel(e.target.value)}
            >
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="info">Info</MenuItem>
              <MenuItem value="warn">Warn</MenuItem>
              <MenuItem value="error">Error</MenuItem>
            </Select>
          </FormControl>
          <Button
            size="small"
            variant="outlined"
            startIcon={logs.paused ? <PlayArrowRounded /> : <PauseRounded />}
            onClick={logs.togglePaused}
          >
            {logs.paused ? "Resume" : "Pause"}
          </Button>
          <Button size="small" variant="text" onClick={logs.toggleAutoScroll}>
            {logs.autoScroll ? "Auto-scroll on" : "Auto-scroll off"}
          </Button>
          <Button
            size="small"
            variant="text"
            startIcon={<DeleteSweepOutlined />}
            onClick={logs.clearLines}
          >
            Clear
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadOutlined />}
            disabled={!logs.visibleLines.length}
            onClick={logs.downloadVisible}
          >
            Export
          </Button>
        </Stack>
      </Paper>

      {logs.streamError && <Alert severity="error">{logs.streamError}</Alert>}
      {logs.rotatedNotice && (
        <Alert severity="info">
          Log file rotated or truncated — following the new file cleanly.
        </Alert>
      )}

      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ px: 2, py: 1, bgcolor: "background.paper" }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip
              size="small"
              color={
                logs.paused ? "warning" : logs.target ? "success" : "default"
              }
              label={
                logs.paused ? "PAUSED" : logs.target ? "LIVE STREAM" : "IDLE"
              }
            />
            <Typography
              variant="mono"
              color="text.secondary"
              sx={{ fontSize: 12 }}
            >
              {logs.serverId
                ? `${logs.serverId} · ${logs.sourceType}:${logs.target || "—"}`
                : "Select an online VPS"}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1.5} alignItems="center">
            {logs.latencyMs != null && (
              <Typography
                variant="mono"
                color="text.secondary"
                sx={{ fontSize: 11 }}
              >
                Latency: {logs.latencyMs} ms
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              {logs.visibleLines.length.toLocaleString()} lines
            </Typography>
          </Stack>
        </Stack>
        <Divider />
        <Box
          sx={{
            height: 520,
            overflow: "auto",
            p: 2,
            bgcolor: tokens.bg,
            fontFamily: tokens.font.mono,
            fontSize: 12,
            lineHeight: "20px",
          }}
        >
          {logs.visibleLines.map((row) => (
            <Box
              key={row.id}
              sx={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                py: 0.25,
                color:
                  row.level === "error"
                    ? "error.main"
                    : row.level === "warn"
                      ? "warning.main"
                      : "text.primary",
              }}
            >
              <Box
                component="span"
                sx={{ color: "text.disabled", mr: 1.5, userSelect: "none" }}
              >
                {new Date(row.ts).toLocaleTimeString()}
              </Box>
              {row.text}
            </Box>
          ))}
          {!logs.visibleLines.length && (
            <Typography variant="body2" color="text.secondary">
              {logs.target
                ? "Subscribed — waiting for log lines…"
                : "Choose a VPS and a log source above to start streaming in real time."}
            </Typography>
          )}
          <div ref={logs.bottomRef} />
        </Box>
      </Paper>
    </Stack>
  );
}
