import {
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { StopRounded } from "@mui/icons-material";
import { COMMAND_STATUS_COLORS } from "../../constants/vps";
import { tokens } from "../../theme";

export default function CommandRunViewer({
  recentRuns,
  serversMap,
  activeRun,
  onSelectRun,
  activeTargetId,
  onSelectTarget,
  activeTarget,
  renderedOutput,
  onCancelRun,
}) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", lg: "340px 1fr" },
        gap: 2,
      }}
    >
      <Paper
        variant="outlined"
        sx={{
          overflow: "hidden",
          maxHeight: 540,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Typography variant="h4">Audit history</Typography>
          <Typography variant="caption" color="text.secondary">
            Recent single & fleet executions
          </Typography>
        </Box>
        <Divider />
        <Box sx={{ overflow: "auto", flex: 1 }}>
          {recentRuns.map((run) => (
            <Box
              key={run.id}
              onClick={() => onSelectRun(run.id)}
              sx={{
                px: 2,
                py: 1.5,
                cursor: "pointer",
                borderBottom: 1,
                borderColor: "divider",
                bgcolor:
                  activeRun?.id === run.id ? tokens.hover : "transparent",
                "&:hover": { bgcolor: tokens.hover },
              }}
            >
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                spacing={1}
              >
                <Chip
                  size="small"
                  color={COMMAND_STATUS_COLORS[run.status] || "default"}
                  label={run.status}
                />
                <Typography variant="caption" color="text.secondary">
                  {run.targetCount} VPS ·{" "}
                  {new Date(run.createdAt).toLocaleTimeString()}
                </Typography>
              </Stack>
              <Typography
                variant="mono"
                noWrap
                sx={{ display: "block", mt: 0.75, fontSize: 12 }}
              >
                {run.command}
              </Typography>
            </Box>
          ))}
          {!recentRuns.length && (
            <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
              No commands executed yet.
            </Typography>
          )}
        </Box>
      </Paper>

      <Paper
        variant="outlined"
        sx={{
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          minHeight: 540,
        }}
      >
        {activeRun ? (
          <>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              alignItems={{ sm: "center" }}
              spacing={1}
              sx={{ px: 2, py: 1.5 }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="mono"
                  sx={{ fontSize: 13, fontWeight: 600, display: "block" }}
                  noWrap
                >
                  $ {activeRun.command}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Run {activeRun.id} ·{" "}
                  {new Date(activeRun.createdAt).toLocaleString()}
                </Typography>
              </Box>
              {activeRun.status === "running" && (
                <Button
                  size="small"
                  color="error"
                  variant="outlined"
                  startIcon={<StopRounded />}
                  onClick={() => onCancelRun(null)}
                >
                  Stop all
                </Button>
              )}
            </Stack>
            <Divider />
            <Tabs
              value={activeTargetId || false}
              onChange={(_, v) => onSelectTarget(v)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{ px: 1, minHeight: 42 }}
            >
              {activeRun.targets.map((t) => (
                <Tab
                  key={t.serverId}
                  value={t.serverId}
                  sx={{ minHeight: 42 }}
                  label={
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <span>{serversMap[t.serverId]?.name || t.serverId}</span>
                      <Chip
                        size="small"
                        color={COMMAND_STATUS_COLORS[t.status] || "default"}
                        label={
                          t.exitCode != null ? `exit ${t.exitCode}` : t.status
                        }
                        sx={{ height: 20, fontSize: 11 }}
                      />
                    </Stack>
                  }
                />
              ))}
            </Tabs>
            <Divider />
            {activeTarget && (
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ px: 2, py: 0.75, bgcolor: tokens.raised }}
              >
                <Typography variant="caption" color="text.secondary">
                  Status: {activeTarget.status}
                  {activeTarget.durationMs != null
                    ? ` · ${(activeTarget.durationMs / 1000).toFixed(2)}s`
                    : ""}
                  {activeTarget.signal ? ` · signal ${activeTarget.signal}` : ""}
                </Typography>
                {activeTarget.status === "running" && (
                  <Button
                    size="small"
                    color="error"
                    startIcon={<StopRounded />}
                    onClick={() => onCancelRun(activeTarget.serverId)}
                  >
                    Kill on {activeTarget.serverId}
                  </Button>
                )}
              </Stack>
            )}
            <Box
              sx={{
                flex: 1,
                p: 2,
                overflow: "auto",
                bgcolor: tokens.bg,
                fontFamily: tokens.font.mono,
                fontSize: 12,
                lineHeight: "20px",
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              }}
            >
              {renderedOutput ||
                (activeTarget?.status === "running"
                  ? "Running… waiting for output…"
                  : "(No output)")}
            </Box>
          </>
        ) : (
          <Stack
            alignItems="center"
            justifyContent="center"
            sx={{ flex: 1, p: 4 }}
          >
            <Typography variant="body2" color="text.secondary">
              Run a command above to stream live stdout/stderr from your VPS
              fleet.
            </Typography>
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
