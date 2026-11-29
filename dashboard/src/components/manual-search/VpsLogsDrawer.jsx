import { memo } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Drawer,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  CloseRounded,
  CloudDownloadRounded,
  PauseRounded,
  PlayArrowRounded,
  RefreshRounded,
} from "@mui/icons-material";
import { useVpsLiveLogs } from "../../hooks/useVpsLiveLogs";
import { tokens } from "../../theme";
import { MONO_SX, VPS_TAG_CHIP_SX } from "./styles";

const VpsLogsDrawer = memo(function VpsLogsDrawer({
  open,
  onClose,
  serverId,
  serverName,
  vpsTag,
  syncingOutput,
  onSyncOutput,
}) {
  const {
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
  } = useVpsLiveLogs({ open, serverId });

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      ModalProps={{ disableScrollLock: true }}
      transitionDuration={160}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 680 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
          display: "flex",
          flexDirection: "column",
        },
      }}
    >
      {open && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1.5 }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary">
                Live google-links-isbn logs
              </Typography>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography variant="h4">
                  {serverName || `VPS ${serverId}`}
                </Typography>
                <Chip
                  size="small"
                  label={vpsTag || `VPS-${serverId}`}
                  sx={VPS_TAG_CHIP_SX}
                />
                <Chip
                  size="small"
                  label={running ? "Running" : "Idle"}
                  sx={
                    running
                      ? {
                          bgcolor: alpha(tokens.success, 0.14),
                          color: tokens.success,
                          border: `1px solid ${alpha(tokens.success, 0.35)}`,
                        }
                      : {
                          bgcolor: "rgba(255,255,255,0.06)",
                          color: tokens.textSecondary,
                        }
                  }
                />
                {latestOutput && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${latestOutput.lineCount} ISBNs saved`}
                  />
                )}
              </Stack>
            </Box>
            <IconButton aria-label="Close live logs" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
            useFlexGap
            sx={{ mb: 1.5 }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <Button
                size="small"
                variant="outlined"
                startIcon={
                  live ? (
                    <PauseRounded fontSize="small" />
                  ) : (
                    <PlayArrowRounded fontSize="small" />
                  )
                }
                onClick={toggleLive}
              >
                {live ? "Live (2.5s)" : "Paused"}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={
                  fetching ? (
                    <CircularProgress size={14} color="inherit" />
                  ) : (
                    <RefreshRounded fontSize="small" />
                  )
                }
                disabled={fetching}
                onClick={() => fetchLogs(false)}
              >
                Poll now
              </Button>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={autoScroll}
                    onChange={(e) => setAutoScroll(e.target.checked)}
                  />
                }
                label={
                  <Typography variant="caption" color="text.secondary">
                    Auto-scroll
                  </Typography>
                }
                sx={{ ml: 0.5 }}
              />
            </Stack>

            <Button
              size="small"
              variant="contained"
              startIcon={
                syncingOutput ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <CloudDownloadRounded fontSize="small" />
                )
              }
              disabled={syncingOutput}
              onClick={onSyncOutput}
            >
              Refresh {serverName || `VPS ${serverId}`} output
            </Button>
          </Stack>

          {logError && (
            <Alert severity="error" onClose={clearLogError} sx={{ mb: 1.5 }}>
              {logError}
            </Alert>
          )}

          <Box
            ref={preRef}
            component="pre"
            sx={{
              ...MONO_SX,
              fontSize: 12,
              m: 0,
              p: 2,
              bgcolor: "background.default",
              border: 1,
              borderColor: "divider",
              borderRadius: 1.5,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: 1.65,
              flex: 1,
              overflowY: "auto",
              color: "#d8dee9",
            }}
          >
            {logs
              ? logs
              : fetching
                ? `Connecting to ${serverName || `VPS ${serverId}`}…`
                : `No live logs found yet on ${serverName || `VPS ${serverId}`}.\n\nStart google-links-isbn.js on ${serverName || `VPS ${serverId}`} in tmux (writing to logs/google-links-${vpsTag || `VPS-${serverId}`}.log) to stream logs here.`}
          </Box>

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mt: 1.25 }}
          >
            <Typography variant="caption" color="text.secondary">
              Source: <code>{logSource || "none"}</code>
            </Typography>
            {lastUpdated && (
              <Typography variant="caption" color="text.secondary">
                Polled {new Date(lastUpdated).toLocaleTimeString()}
              </Typography>
            )}
          </Stack>
        </>
      )}
    </Drawer>
  );
});

export default VpsLogsDrawer;
