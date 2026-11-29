import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

export default function HubSettingsDialog({
  open,
  onClose,
  hubUrl,
  authState,
  onSaveUrl,
  onLogout,
}) {
  const [hubUrlInput, setHubUrlInput] = useState(hubUrl);

  useEffect(() => {
    if (open) setHubUrlInput(hubUrl);
  }, [open, hubUrl]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>VPS Hub Connection Settings</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            fullWidth
            size="small"
            label="Hub Server URL (HTTPS or local HTTP)"
            placeholder="https://hub.yourdomain.com"
            value={hubUrlInput}
            onChange={(e) => setHubUrlInput(e.target.value)}
            helperText="Use https://hub.yourdomain.com for your dedicated Hub VPS, or http://127.0.0.1:8787 for local testing."
          />
          {authState.authEnabled && (
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
            >
              <Typography variant="body2" color="text.secondary">
                Session: {authState.authenticated ? "Authenticated" : "Signed out"}
              </Typography>
              {authState.authenticated && (
                <Button size="small" color="error" onClick={onLogout}>
                  Sign out
                </Button>
              )}
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => {
            onSaveUrl(hubUrlInput);
            onClose();
          }}
        >
          Save & reconnect
        </Button>
      </DialogActions>
    </Dialog>
  );
}
