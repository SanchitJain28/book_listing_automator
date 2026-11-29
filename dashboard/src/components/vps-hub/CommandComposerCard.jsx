import {
  Box,
  Button,
  Checkbox,
  Chip,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { BookmarkAddOutlined, PlayArrowRounded } from "@mui/icons-material";
import { tokens } from "../../theme";

export default function CommandComposerCard({
  servers,
  onlineServers,
  selectedIds,
  onToggleServer,
  onSelectAllOnline,
  onClearSelected,
  savedCommands,
  onApplyPreset,
  onDeletePreset,
  command,
  onCommandChange,
  cwd,
  onCwdChange,
  timeoutSec,
  onTimeoutChange,
  submitting,
  onOpenSaveDialog,
  onRunCommand,
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2.5 }}>
      <Stack spacing={2}>
        <Box>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1 }}
          >
            <Typography variant="overline" color="text.secondary">
              Target VPSes ({selectedIds.length} selected ·{" "}
              {onlineServers.length} online)
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="text"
                onClick={onSelectAllOnline}
                disabled={!onlineServers.length}
              >
                Select all online ({onlineServers.length})
              </Button>
              <Button size="small" variant="text" onClick={onClearSelected}>
                Clear
              </Button>
            </Stack>
          </Stack>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {servers.map((s) => {
              const checked = selectedIds.includes(s.id);
              return (
                <Chip
                  key={s.id}
                  variant={checked ? "filled" : "outlined"}
                  color={checked ? "primary" : "default"}
                  disabled={s.status !== "online"}
                  icon={<Checkbox size="small" checked={checked} sx={{ p: 0 }} />}
                  label={`${s.name}${s.status !== "online" ? " (offline)" : ""}`}
                  onClick={() => onToggleServer(s.id)}
                />
              );
            })}
            {!servers.length && (
              <Typography variant="body2" color="text.secondary">
                No servers enrolled yet.
              </Typography>
            )}
          </Stack>
        </Box>

        <Box>
          <Typography variant="overline" color="text.secondary">
            Quick presets
          </Typography>
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            sx={{ mt: 0.75 }}
          >
            {savedCommands.map((preset) => (
              <Chip
                key={preset.id}
                label={preset.name}
                variant="outlined"
                onClick={() => onApplyPreset(preset)}
                onDelete={
                  preset.id.startsWith("preset_")
                    ? undefined
                    : () => onDeletePreset(preset.id)
                }
              />
            ))}
          </Stack>
        </Box>

        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
          <TextField
            fullWidth
            size="small"
            label="Shell command (executes in parallel across selected VPSes)"
            placeholder="e.g. git pull && tmux ls"
            value={command}
            onChange={(e) => onCommandChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                void onRunCommand(false);
              }
            }}
            InputProps={{ sx: { fontFamily: tokens.font.mono, fontSize: 13 } }}
          />
          <TextField
            size="small"
            label="Working dir (optional)"
            placeholder="project root"
            value={cwd}
            onChange={(e) => onCwdChange(e.target.value)}
            sx={{ width: { xs: "100%", md: 200 } }}
          />
          <TextField
            size="small"
            label="Timeout (s)"
            value={timeoutSec}
            onChange={(e) => onTimeoutChange(e.target.value)}
            sx={{ width: { xs: "100%", md: 110 } }}
          />
        </Stack>

        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          justifyContent="space-between"
        >
          <Typography variant="caption" color="text.secondary">
            Tip: Press ⌘/Ctrl + Enter to run. Every execution is logged to the
            Hub audit table.
          </Typography>
          <Stack direction="row" spacing={1}>
            <Tooltip title="Save as preset">
              <span>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<BookmarkAddOutlined />}
                  disabled={!command.trim()}
                  onClick={onOpenSaveDialog}
                >
                  Save preset
                </Button>
              </span>
            </Tooltip>
            <Button
              variant="contained"
              startIcon={<PlayArrowRounded />}
              disabled={submitting || !command.trim() || !selectedIds.length}
              onClick={() => onRunCommand(false)}
            >
              {selectedIds.length > 1
                ? `Broadcast to ${selectedIds.length} VPSes`
                : "Run command"}
            </Button>
          </Stack>
        </Stack>
      </Stack>
    </Paper>
  );
}
