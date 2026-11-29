import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { WarningAmberRounded } from "@mui/icons-material";
import { tokens } from "../../theme";

export function DangerousCommandDialog({
  prompt,
  selectedIds,
  command,
  onClose,
  onConfirm,
}) {
  return (
    <Dialog open={Boolean(prompt)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <WarningAmberRounded color="warning" /> Confirm Destructive Command
      </DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>
          This command matched safety guardrails:{" "}
          {(prompt?.reasons || []).join("; ")}.
        </Alert>
        <Typography variant="body2" sx={{ mb: 1 }}>
          Targets ({selectedIds.length} VPSes):{" "}
          <strong>{selectedIds.join(", ")}</strong>
        </Typography>
        <Paper variant="outlined" sx={{ p: 1.5, bgcolor: tokens.bg }}>
          <Typography variant="mono" sx={{ fontSize: 12 }}>
            {command}
          </Typography>
        </Paper>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" onClick={onConfirm}>
          Yes, execute anyway
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function SavePresetDialog({
  open,
  command,
  presetName,
  onPresetNameChange,
  presetDesc,
  onPresetDescChange,
  onClose,
  onSave,
}) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Save Command Preset</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Preset name"
            size="small"
            fullWidth
            value={presetName}
            onChange={(e) => onPresetNameChange(e.target.value)}
          />
          <TextField
            label="Description (optional)"
            size="small"
            fullWidth
            value={presetDesc}
            onChange={(e) => onPresetDescChange(e.target.value)}
          />
          <Paper variant="outlined" sx={{ p: 1.5, bgcolor: tokens.bg }}>
            <Typography variant="mono" sx={{ fontSize: 12 }}>
              {command}
            </Typography>
          </Paper>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!presetName.trim()}
          onClick={onSave}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
