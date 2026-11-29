import { useMemo } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  Drawer,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import DataGrid from "../../DashboardDataGrid";
import { vpsStateStyle } from "../../lib/vpsStyles";
import { tokens } from "../../theme";
import { formatGib, mapConnectionToChipState } from "../../utils/vps";
import { createJobColumns, createProcessColumns } from "./vpsManagerColumns";

export default function VpsServerSheet({
  open,
  onClose,
  server,
  status,
  busy,
  error,
  message,
  connection,
  streamState,
  showProcesses,
  onToggleProcesses,
  onOpenSetup,
  onRefresh,
  onChooseServer,
  onOpenSync,
  onOpenActivity,
  onOpenLegacy,
  onSetControl,
  onControlJob,
  onViewLogs,
}) {
  const jobColumns = useMemo(
    () =>
      createJobColumns({
        busy,
        onSetControl,
        onControlJob,
        onViewLogs,
      }),
    [busy, onSetControl, onControlJob, onViewLogs],
  );

  const processColumns = useMemo(() => createProcessColumns(), []);

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      PaperProps={{
        role: "dialog",
        "aria-labelledby": "vps-sheet-title",
        sx: {
          height: "92dvh",
          maxHeight: "calc(100dvh - 24px)",
          borderRadius: `${tokens.radius.lg}px ${tokens.radius.lg}px 0 0`,
          bgcolor: "background.default",
          backgroundImage: "none",
          borderTop: 1,
          borderColor: "divider",
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
        }}
      >
        <Box
          sx={{
            pt: 1.5,
            pb: 2,
            px: { xs: 2, md: 3 },
            bgcolor: "background.paper",
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <Box
            aria-hidden="true"
            sx={{
              width: 44,
              height: 4,
              borderRadius: 1,
              bgcolor: tokens.outline,
              mx: "auto",
              mb: 1.5,
            }}
          />
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            spacing={2}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Typography id="vps-sheet-title" variant="h3">
                VPS {server}
              </Typography>
              <Chip
                variant="outlined"
                label={connection?.state || streamState}
                sx={vpsStateStyle(mapConnectionToChipState(connection?.state))}
              />
              {busy && <CircularProgress size={18} />}
            </Stack>
            <Button variant="text" onClick={onClose} disabled={busy}>
              Close server
            </Button>
          </Stack>
          <Stack
            direction="row"
            spacing={1}
            sx={{ mt: 2, flexWrap: "wrap", gap: 1 }}
          >
            <Button
              variant="contained"
              disabled={busy || !status}
              onClick={onOpenSetup}
            >
              Start scraper
            </Button>
            <Button variant="outlined" disabled={busy} onClick={onRefresh}>
              {busy ? "Working…" : "Connect / refresh"}
            </Button>
            <Button variant="outlined" disabled={busy} onClick={onChooseServer}>
              Change VPS
            </Button>
            <Button
              variant="outlined"
              disabled={busy || !status}
              onClick={onOpenSync}
            >
              Sync Git
            </Button>
            <Button variant="text" onClick={onOpenActivity}>
              Activity
            </Button>
            {server === "6" && (
              <Button variant="text" onClick={onOpenLegacy}>
                View existing VPS 6 batch
              </Button>
            )}
          </Stack>
        </Box>

        <Stack
          spacing={3}
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            p: { xs: 2, md: 3 },
            pb: 4,
          }}
        >
          {error && <Alert severity="error">{error}</Alert>}
          {message && <Alert severity="success">{message}</Alert>}
          {connection?.error && (
            <Alert severity="warning">{connection.error}</Alert>
          )}
          {!status && (
            <Typography variant="body2" color="text.secondary">
              {connection?.error
                ? "Server details are unavailable. Reconnect to try again."
                : "Loading server details…"}
            </Typography>
          )}
          {status && (
            <>
              <Paper
                variant="outlined"
                sx={{ overflow: "hidden", flexShrink: 0 }}
              >
                <Box sx={{ p: 3 }}>
                  <Typography variant="h4">Scraper jobs</Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", mt: 0.5 }}
                  >
                    Stop and resume scrapers on this VPS. Shared batch controls
                    affect every scraper in that Node process. Status updates
                    automatically.
                  </Typography>
                </Box>
                <Divider />
                <Box sx={{ height: 420 }}>
                  <DataGrid
                    rows={status.jobs}
                    columns={jobColumns}
                    getRowId={(r) => r.id}
                    disableRowSelectionOnClick
                    initialState={{
                      pagination: { paginationModel: { pageSize: 10 } },
                    }}
                    pageSizeOptions={[10, 25, 50]}
                  />
                </Box>
              </Paper>

              <Paper
                variant="outlined"
                sx={{ overflow: "hidden", flexShrink: 0 }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={2}
                  sx={{ p: 3 }}
                >
                  <Typography variant="h4">Server processes</Typography>
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={onToggleProcesses}
                    aria-expanded={showProcesses}
                    aria-controls="vps-process-details"
                  >
                    {showProcesses ? "Hide processes" : "Show processes"}
                  </Button>
                </Stack>
                <Collapse
                  in={showProcesses}
                  unmountOnExit
                  id="vps-process-details"
                  role="region"
                  aria-label="Server process details"
                >
                  <Box sx={{ px: 3, pb: 3 }}>
                    <Typography
                      variant="body2"
                      sx={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      Processes: {status.process_count.toLocaleString()} ·
                      Available RAM: {formatGib(status.memory?.MemAvailable)} /{" "}
                      {formatGib(status.memory?.MemTotal)} · Swap used:{" "}
                      {formatGib(
                        status.memory?.SwapTotal - status.memory?.SwapFree,
                      )}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      display="block"
                      sx={{ mt: 1 }}
                    >
                      Git: {status.git.branch || "unknown branch"} ·{" "}
                      <Typography variant="mono" sx={{ fontSize: 12 }}>
                        {status.git.commit?.slice(0, 12)}
                      </Typography>{" "}
                      · {status.git.dirty ? "uncommitted changes" : "clean"} ·
                      tmux sessions: {status.sessions.length} ·{" "}
                      {status.checked_at
                        ? `Updated ${new Date(status.checked_at).toLocaleTimeString()}`
                        : "Snapshot time unavailable"}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      display="block"
                      sx={{ mt: 0.5 }}
                    >
                      Largest processes by resident memory (first 100). Process
                      information is read-only.
                    </Typography>
                  </Box>
                  <Divider />
                  <Box sx={{ height: 340 }}>
                    <DataGrid
                      rows={status.processes}
                      getRowId={(r) => r.pid}
                      columns={processColumns}
                      disableRowSelectionOnClick
                      initialState={{
                        pagination: { paginationModel: { pageSize: 10 } },
                      }}
                      pageSizeOptions={[10, 25, 50]}
                    />
                  </Box>
                </Collapse>
              </Paper>
            </>
          )}
        </Stack>
      </Box>
    </Drawer>
  );
}
