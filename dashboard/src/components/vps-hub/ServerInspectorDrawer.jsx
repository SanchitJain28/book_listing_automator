import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Drawer,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  CloseRounded,
  DeleteOutlineRounded,
  FolderOpenOutlined,
  SystemUpdateAltRounded,
  TerminalRounded,
  TextSnippetOutlined,
} from "@mui/icons-material";
import { formatGib, formatUptime, parseCommaTags } from "../../utils/vps";

export default function ServerInspectorDrawer({
  server,
  onClose,
  onOpenLogs,
  onOpenCommand,
  onOpenFiles,
  onSaveTags,
  onUpdateAgent,
  onDeleteServer,
}) {
  const [editTags, setEditTags] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  useEffect(() => {
    if (server) {
      setEditTags((server.tags || []).join(", "));
      setActionMsg("");
    }
  }, [server?.id]);

  async function handleSaveTags() {
    if (!server) return;
    try {
      await onSaveTags(server.id, parseCommaTags(editTags));
      setActionMsg("Updated server tags.");
    } catch (e) {
      setActionMsg(e.message);
    }
  }

  async function handleSelfUpdate() {
    if (!server) return;
    try {
      const res = await onUpdateAgent(server.id);
      setActionMsg(res.message || "Update triggered.");
    } catch (e) {
      setActionMsg(e.message);
    }
  }

  async function handleRemove() {
    if (!server) return;
    if (
      !window.confirm(
        `Remove ${server.name} (${server.id}) from Hub? Its agent token will be revoked.`,
      )
    ) {
      return;
    }
    try {
      await onDeleteServer(server.id);
      onClose();
    } catch (e) {
      setActionMsg(e.message);
    }
  }

  return (
    <Drawer
      anchor="right"
      open={Boolean(server)}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: "100%", md: 640 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
        },
      }}
    >
      {server && (
        <Stack spacing={2.5} sx={{ height: "100%", overflow: "auto" }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="flex-start"
          >
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="h3">{server.name}</Typography>
                <Chip
                  size="small"
                  color={server.status === "online" ? "success" : "default"}
                  label={
                    server.status === "online" ? "Online (1.5s live)" : "Offline"
                  }
                />
              </Stack>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", mt: 0.5 }}
              >
                ID: {server.id} · IP: {server.ip || "—"} ·{" "}
                {server.osInfo || "Linux"} · Agent {server.agentVersion || "v1"}
              </Typography>
            </Box>
            <IconButton onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>

          {actionMsg && (
            <Alert severity="info" onClose={() => setActionMsg("")}>
              {actionMsg}
            </Alert>
          )}

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              size="small"
              variant="contained"
              startIcon={<TextSnippetOutlined />}
              disabled={server.status !== "online"}
              onClick={() => {
                onClose();
                onOpenLogs(server.id);
              }}
            >
              Stream logs
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<TerminalRounded />}
              disabled={server.status !== "online"}
              onClick={() => {
                onClose();
                onOpenCommand(server.id);
              }}
            >
              Run command
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<FolderOpenOutlined />}
              disabled={server.status !== "online"}
              onClick={() => {
                onClose();
                onOpenFiles(server.id);
              }}
            >
              Browse files
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<SystemUpdateAltRounded />}
              disabled={server.status !== "online"}
              onClick={handleSelfUpdate}
            >
              Update agent
            </Button>
            <Button
              size="small"
              color="error"
              variant="text"
              startIcon={<DeleteOutlineRounded />}
              onClick={handleRemove}
            >
              Revoke & remove
            </Button>
          </Stack>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: 1.5,
            }}
          >
            <Paper variant="outlined" sx={{ p: 1.5 }}>
              <Typography variant="caption" color="text.secondary">
                CPU / Load
              </Typography>
              <Typography variant="h4" sx={{ mt: 0.5 }}>
                {server.telemetry?.cpu?.percent != null
                  ? `${server.telemetry.cpu.percent}%`
                  : "—"}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Load {(server.telemetry?.cpu?.loadAvg || []).join(" / ") || "—"}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5 }}>
              <Typography variant="caption" color="text.secondary">
                Memory
              </Typography>
              <Typography variant="h4" sx={{ mt: 0.5 }}>
                {formatGib(server.telemetry?.memory?.usedBytes)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                of {formatGib(server.telemetry?.memory?.totalBytes)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5 }}>
              <Typography variant="caption" color="text.secondary">
                Uptime / RTT
              </Typography>
              <Typography variant="h4" sx={{ mt: 0.5 }}>
                {formatUptime(server.telemetry?.uptimeSec)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                RTT {server.rttMs != null ? `${server.rttMs} ms` : "—"}
              </Typography>
            </Paper>
          </Box>

          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              fullWidth
              label="Tags (comma separated)"
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
            />
            <Button variant="outlined" onClick={handleSaveTags}>
              Save
            </Button>
          </Stack>

          <Box>
            <Typography variant="overline" color="text.secondary">
              Active tmux sessions
            </Typography>
            <Stack spacing={1} sx={{ mt: 1 }}>
              {(server.telemetry?.tmuxSessions || []).length ? (
                server.telemetry.tmuxSessions.map((sess) => (
                  <Paper
                    key={sess.name}
                    variant="outlined"
                    sx={{
                      p: 1.25,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Box>
                      <Typography variant="mono">{sess.name}</Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: "block" }}
                      >
                        {sess.windows} window(s)
                        {sess.attached ? " · attached" : ""}
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        onClose();
                        onOpenLogs(server.id, {
                          sourceType: "tmux",
                          target: sess.name,
                        });
                      }}
                    >
                      Tail pane
                    </Button>
                  </Paper>
                ))
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No active tmux sessions detected.
                </Typography>
              )}
            </Stack>
          </Box>

          <Box>
            <Typography variant="overline" color="text.secondary">
              Top processes by RAM
            </Typography>
            <Paper variant="outlined" sx={{ mt: 1, overflow: "hidden" }}>
              {(server.telemetry?.processes || []).slice(0, 10).map((proc) => (
                <Stack
                  key={`${proc.pid}-${proc.name}`}
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{
                    px: 1.5,
                    py: 0.75,
                    borderBottom: 1,
                    borderColor: "divider",
                    "&:last-child": { borderBottom: 0 },
                  }}
                >
                  <Typography variant="mono" sx={{ fontSize: 12 }}>
                    {proc.pid} · {proc.name}
                  </Typography>
                  <Typography
                    variant="mono"
                    color="text.secondary"
                    sx={{ fontSize: 12 }}
                  >
                    {formatGib(proc.rssBytes)} · {proc.cpu}% CPU
                  </Typography>
                </Stack>
              ))}
              {!(server.telemetry?.processes || []).length && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ p: 2 }}
                >
                  Waiting for telemetry snapshot…
                </Typography>
              )}
            </Paper>
          </Box>
        </Stack>
      )}
    </Drawer>
  );
}
