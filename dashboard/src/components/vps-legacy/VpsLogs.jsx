import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { LOG_LEVEL_OPTIONS } from "../../constants/vps";
import { tokens } from "../../theme";
import {
  downloadTextFile,
  extractLogAttempts,
  filterLegacyLogEntries,
} from "../../utils/vps";

export function VpsActivity({ open, onClose, entries, server }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>VPS {server} activity</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          {[...entries].reverse().map((row) => (
            <Box key={row.id}>
              <Typography variant="caption" color="text.secondary">
                {new Date(row.timestamp).toLocaleString()} · {row.event}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  color: row.level === "error" ? "error.main" : "text.primary",
                }}
              >
                {row.message}
              </Typography>
            </Box>
          ))}
          {!entries.length && (
            <Typography variant="body2" color="text.secondary">
              No recorded dashboard activity yet. Historical commands cannot be
              reconstructed.
            </Typography>
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

export default function VpsLogs({ workspace, server }) {
  const { logJob: job, logData: data, logPaused, logSource } = workspace;
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("all");
  const [attempt, setAttempt] = useState("all");
  const [autoScroll, setAutoScroll] = useState(true);
  const bottom = useRef(null);

  useEffect(() => {
    if (autoScroll) bottom.current?.scrollIntoView({ block: "end" });
  }, [data.entries, autoScroll]);

  useEffect(() => {
    setSearch("");
    setLevel("all");
    setAttempt("all");
  }, [job?.id]);

  const entries = useMemo(
    () =>
      filterLegacyLogEntries(data.entries || [], { level, attempt, search }),
    [data.entries, level, attempt, search],
  );

  const attempts = useMemo(
    () => extractLogAttempts(data.entries || []),
    [data.entries],
  );

  function download() {
    downloadTextFile(
      entries.map((r) => r.text || JSON.stringify(r)).join("\n"),
      `vps-${server}-${job.scraper}-visible-logs.txt`,
    );
  }

  return (
    <Drawer
      anchor="right"
      open={!!job}
      onClose={() => workspace.setLogJob(null)}
      PaperProps={{
        sx: {
          width: { xs: "100%", md: 1000 },
          maxWidth: "100vw",
          bgcolor: "background.default",
          borderLeft: 1,
          borderColor: "divider",
        },
      }}
    >
      <Stack sx={{ height: "100%", minHeight: 0 }}>
        <Box sx={{ p: 3, bgcolor: "background.paper" }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <Box>
              <Typography variant="h4">
                VPS {server} · {job?.scraper}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Read-only logs · {workspace.streamState}
              </Typography>
            </Box>
            <Button variant="text" onClick={() => workspace.setLogJob(null)}>
              Close
            </Button>
          </Stack>
          {job?.failure?.message && (
            <Alert
              severity={job.state === "Blocked" ? "warning" : "error"}
              sx={{ mt: 2 }}
            >
              <Typography variant="body2" color="text.primary">
                {job.failure.message}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                sx={{ mt: 0.5 }}
              >
                {job.failure.timestamp
                  ? new Date(job.failure.timestamp).toLocaleString()
                  : "Failure timestamp unavailable"}
                {job.failure.isbn ? ` · ISBN ${job.failure.isbn}` : ""}
                {job.failure.exit_code != null
                  ? ` · Exit ${job.failure.exit_code}`
                  : ""}
                {job.resume_after
                  ? ` · Retry after ${new Date(job.resume_after).toLocaleString()}`
                  : ""}
              </Typography>
            </Alert>
          )}
          <Stack
            direction="row"
            spacing={1}
            sx={{ mt: 2, flexWrap: "wrap", gap: 1 }}
          >
            <FormControl size="small" sx={{ minWidth: 144 }}>
              <InputLabel>Source</InputLabel>
              <Select
                label="Source"
                value={logSource}
                onChange={(e) => workspace.setLogSource(e.target.value)}
              >
                <MenuItem value="auto">Automatic</MenuItem>
                <MenuItem value="events">Structured events</MenuItem>
                <MenuItem value="console">Console output</MenuItem>
              </Select>
            </FormControl>
            {logSource === "console" && (
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel>Console attempt</InputLabel>
                <Select
                  label="Console attempt"
                  value={workspace.logAttempt}
                  onChange={(e) => workspace.setLogAttempt(e.target.value)}
                >
                  <MenuItem value="current">Current</MenuItem>
                  {data.attempts?.map((a) => (
                    <MenuItem key={a.id} value={a.id}>
                      {a.started_at
                        ? new Date(a.started_at * 1000).toLocaleString()
                        : a.id}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            <FormControl size="small" sx={{ minWidth: 112 }}>
              <InputLabel>Level</InputLabel>
              <Select
                label="Level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                {LOG_LEVEL_OPTIONS.map((v) => (
                  <MenuItem key={v} value={v}>
                    {v}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 144, maxWidth: 220 }}>
              <InputLabel>Attempt</InputLabel>
              <Select
                label="Attempt"
                value={attempt}
                onChange={(e) => setAttempt(e.target.value)}
              >
                <MenuItem value="all">All loaded attempts</MenuItem>
                {attempts.map((v) => (
                  <MenuItem key={v} value={v}>
                    {v}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button
              variant="outlined"
              onClick={() => workspace.setLogPaused(!logPaused)}
            >
              {logPaused ? "Resume logs" : "Pause logs"}
            </Button>
            <Button
              variant="text"
              onClick={() => setAutoScroll((v) => !v)}
            >
              {autoScroll ? "Auto-scroll on" : "Auto-scroll off"}
            </Button>
            <Button
              variant="outlined"
              onClick={download}
              disabled={!entries.length}
            >
              Download visible
            </Button>
          </Stack>
          <TextField
            fullWidth
            size="small"
            label="Search messages or ISBN"
            slotProps={{ inputLabel: { shrink: true } }}
            sx={{ mt: 2 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {data.mixed && (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              This console log contains the entire shared batch. Individual
              scraper attribution is unavailable.
            </Alert>
          )}
          {data.available === false && (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              {data.message}
            </Alert>
          )}
          {data.truncated && (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              Showing a bounded tail. Earlier entries were omitted.
            </Alert>
          )}
          {data.reset && (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              Log rotated or restarted; following the current file.
            </Alert>
          )}
        </Box>
        <Divider />
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflow: "auto",
            p: 2,
            fontFamily: tokens.font.mono,
            fontSize: 12,
            lineHeight: "20px",
          }}
        >
          {entries.map((row, index) => (
            <Box
              key={row.id || index}
              sx={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                py: 0.5,
                color:
                  row.level === "error"
                    ? "error.main"
                    : row.level === "warn"
                      ? "warning.main"
                      : "text.primary",
              }}
            >
              {row.timestamp && (
                <Box component="span" sx={{ color: "text.secondary" }}>
                  {new Date(row.timestamp).toLocaleTimeString()}{" "}
                </Box>
              )}
              {row.event && (
                <Chip
                  component="span"
                  label={row.event}
                  sx={{ mr: 1, height: 20, fontSize: 11 }}
                />
              )}
              {row.message || row.text}
            </Box>
          ))}
          {!entries.length && data.available !== false && (
            <Typography variant="body2" color="text.secondary">
              Waiting for log entries…
            </Typography>
          )}
          <div ref={bottom} />
        </Box>
      </Stack>
    </Drawer>
  );
}
