import { useState } from "react";
import { Alert, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { LockOutlined } from "@mui/icons-material";

export default function HubAuthCard({ hubUrl, onLogin }) {
  const [passwordInput, setPasswordInput] = useState("");
  const [authError, setAuthError] = useState("");

  async function handleSubmit(e) {
    e?.preventDefault();
    setAuthError("");
    try {
      await onLogin(passwordInput);
      setPasswordInput("");
    } catch (err) {
      setAuthError(err.message);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 3, maxWidth: 440 }}>
      <Stack component="form" onSubmit={handleSubmit} spacing={2}>
        <Stack direction="row" spacing={1} alignItems="center">
          <LockOutlined color="primary" />
          <Typography variant="h4">Sign in to VPS Hub</Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Enter your Hub admin password or admin token for <code>{hubUrl}</code>.
        </Typography>
        {authError && <Alert severity="error">{authError}</Alert>}
        <TextField
          type="password"
          size="small"
          label="Admin password or token"
          value={passwordInput}
          onChange={(e) => setPasswordInput(e.target.value)}
          autoFocus
          fullWidth
        />
        <Button type="submit" variant="contained" disabled={!passwordInput.trim()}>
          Sign in
        </Button>
      </Stack>
    </Paper>
  );
}
