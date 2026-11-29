import { useEffect, useState } from "react";
import {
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
import { ContentCopyRounded } from "@mui/icons-material";
import { tokens } from "../../theme";
import { parseCommaTags } from "../../utils/vps";

export default function EnrollVpsDialog({
  open,
  onClose,
  onCreateEnrollToken,
  onError,
}) {
  const [enrollName, setEnrollName] = useState("");
  const [enrollId, setEnrollId] = useState("");
  const [enrollTags, setEnrollTags] = useState("scrapers");
  const [enrollResult, setEnrollResult] = useState(null);
  const [enrollBusy, setEnrollBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setEnrollResult(null);
      setCopied(false);
    }
  }, [open]);

  async function handleGenerateEnroll() {
    setEnrollBusy(true);
    setCopied(false);
    try {
      const res = await onCreateEnrollToken({
        serverId: enrollId.trim() || undefined,
        name: enrollName.trim() || undefined,
        tags: parseCommaTags(enrollTags),
      });
      setEnrollResult(res);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setEnrollBusy(false);
    }
  }

  function copyInstallCmd() {
    if (!enrollResult?.installCommand) return;
    navigator.clipboard?.writeText(enrollResult.installCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Enroll New VPS Agent</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Generate a one-time 30-minute enrollment command and run it on your
            VPS. It installs the Node.js 22 agent as a systemd service and
            connects outbound via WSS.
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField
              size="small"
              fullWidth
              label="Display name"
              placeholder="VPS 12"
              value={enrollName}
              onChange={(e) => setEnrollName(e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label="Server ID (optional)"
              placeholder="vps-12"
              value={enrollId}
              onChange={(e) => setEnrollId(e.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label="Tags"
              placeholder="scrapers, google-links"
              value={enrollTags}
              onChange={(e) => setEnrollTags(e.target.value)}
            />
          </Stack>

          {enrollResult && (
            <Paper variant="outlined" sx={{ p: 2, bgcolor: tokens.bg }}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 1 }}
              >
                <Typography variant="caption" color="text.secondary">
                  One-time install command (expires{" "}
                  {new Date(enrollResult.expiresAt).toLocaleTimeString()})
                </Typography>
                <Button
                  size="small"
                  startIcon={<ContentCopyRounded />}
                  onClick={copyInstallCmd}
                >
                  {copied ? "Copied!" : "Copy"}
                </Button>
              </Stack>
              <Typography
                variant="mono"
                sx={{ fontSize: 12, wordBreak: "break-all", display: "block" }}
              >
                {enrollResult.installCommand}
              </Typography>
            </Paper>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button
          variant="contained"
          disabled={enrollBusy}
          onClick={handleGenerateEnroll}
        >
          {enrollResult ? "Generate fresh token" : "Generate install command"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
