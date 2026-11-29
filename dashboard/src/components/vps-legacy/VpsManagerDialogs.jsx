import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import { VPS_SCRAPERS } from "../../constants/vps";
import VpsDashboard from "./VpsDashboard";

export default function VpsManagerDialogs({ manager }) {
  const {
    servers,
    server,
    busy,
    error,
    folder,
    items,
    input,
    setInput,
    scraper,
    setScraper,
    dialog,
    setDialog,
    control,
    setControl,
    setupOpen,
    setSetupOpen,
    chosenServer,
    setChosenServer,
    openServer,
    browse,
    sync,
    launch,
    controlJob,
  } = manager;

  return (
    <>
      <Dialog
        open={dialog === "servers"}
        onClose={() => !busy && setDialog("")}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Choose VPS</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Select a server to open its workspace.
          </Typography>
          <FormControl fullWidth size="small">
            <InputLabel id="vps-chooser-server-label">Server</InputLabel>
            <Select
              labelId="vps-chooser-server-label"
              label="Server"
              disabled={busy}
              value={chosenServer}
              onChange={(e) => setChosenServer(e.target.value)}
            >
              {servers.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button variant="text" disabled={busy} onClick={() => setDialog("")}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={busy || !servers.some((s) => s.id === chosenServer)}
            onClick={() => openServer(chosenServer)}
          >
            Open server
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={setupOpen && dialog !== "files" && dialog !== "launch"}
        onClose={() => !busy && setSetupOpen(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Start scraper on VPS {server}</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Choose a file already on this VPS. Jobs run headless in tmux and
            resume from saved output.
          </Typography>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel id="vps-setup-scraper-label">Scraper</InputLabel>
              <Select
                labelId="vps-setup-scraper-label"
                label="Scraper"
                disabled={busy}
                value={scraper}
                onChange={(e) => setScraper(e.target.value)}
              >
                {VPS_SCRAPERS.map((s) => (
                  <MenuItem key={s} value={s}>
                    {s}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Box>
              <Button
                variant="outlined"
                disabled={busy}
                onClick={() => browse(folder)}
              >
                Choose input on VPS
              </Button>
              <Typography
                variant="mono"
                color={input ? "text.primary" : "text.secondary"}
                sx={{ display: "block", mt: 1.5, overflowWrap: "anywhere" }}
              >
                {input || "No input selected"}
              </Typography>
            </Box>
          </Stack>
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            variant="text"
            disabled={busy}
            onClick={() => setSetupOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={busy || !input}
            onClick={() => setDialog("launch")}
          >
            Review & start
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={dialog === "legacy"}
        onClose={() => setDialog("")}
        fullWidth
        maxWidth="xl"
      >
        <DialogTitle>Existing VPS 6 batch</DialogTitle>
        <DialogContent dividers>
          {dialog === "legacy" && server === "6" && <VpsDashboard />}
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={() => setDialog("")}>
            Close batch details
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={dialog === "files"}
        onClose={() => setDialog("")}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Select remote input</DialogTitle>
        <DialogContent dividers>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1 }}
          >
            <Typography variant="mono" sx={{ overflowWrap: "anywhere" }}>
              {folder}
            </Typography>
            <Button
              variant="outlined"
              size="small"
              disabled={folder === "input-data" || busy}
              onClick={() => browse(folder.split("/").slice(0, -1).join("/"))}
            >
              Up
            </Button>
          </Stack>
          {error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
          {busy && (
            <Typography variant="caption" color="text.secondary">
              Reading folder…
            </Typography>
          )}
          <List sx={{ maxHeight: 380, overflowY: "auto" }}>
            {items.map((item) => (
              <ListItemButton
                disabled={busy}
                key={item.path}
                onClick={() =>
                  item.type === "folder"
                    ? browse(item.path)
                    : (setInput(item.path), setDialog(""))
                }
              >
                <ListItemText primary={item.name} secondary={item.type} />
              </ListItemButton>
            ))}
          </List>
          {!items.length && (
            <Typography variant="body2" color="text.secondary">
              No supported files or folders.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDialog("")}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog === "sync"} onClose={() => setDialog("")}>
        <DialogTitle>Sync repository on VPS {server}?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Fetch origin/main and fast-forward only when it matches your local
            committed HEAD. A dirty checkout or running scraper prevents an
            update.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDialog("")}>
            Cancel
          </Button>
          <Button variant="contained" onClick={sync}>
            Sync Git
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={dialog === "launch"} onClose={() => setDialog("")}>
        <DialogTitle>Start scraper on VPS {server}?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.primary">
            Scraper: {scraper}
          </Typography>
          <Typography
            variant="body2"
            color="text.primary"
            sx={{ overflowWrap: "anywhere", mt: 0.5 }}
          >
            Input: {input}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            The job will run headless in tmux. Existing compatible dashboard
            output will resume; conflicting output will be rejected.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDialog("")}>
            Cancel
          </Button>
          <Button variant="contained" onClick={launch}>
            Start scraper
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={!!control}
        onClose={() => setControl(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {control?.op === "stop"
            ? "Stop"
            : control?.op === "retry"
              ? "Retry"
              : "Resume"}{" "}
          {control?.row.shared ? "shared scraper batch" : control?.row.scraper}{" "}
          on VPS {server}?
        </DialogTitle>
        <DialogContent>
          {control?.row.shared && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              These scrapers share one Node process. This action applies to the
              entire batch: {control.row.group_scrapers?.join(", ")}.
            </Alert>
          )}
          <Typography variant="body2">
            {control?.op === "stop"
              ? "Stop the remote scraper process and its browser children. Saved output files will be preserved."
              : control?.op === "retry"
                ? `Remove the saved pause for ${control.row.scraper} and retry its pending input. Other scrapers keep their saved progress and cooldowns.`
                : "Run the saved remote command again with its original input and output paths. Scrapers resume from their saved progress."}
          </Typography>
          {control?.op === "retry" && control?.row.pause_reason && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Previous block: {control.row.pause_reason}
            </Typography>
          )}
          <Typography
            variant="body2"
            color="text.primary"
            sx={{ mt: 2, overflowWrap: "anywhere" }}
          >
            Input: {control?.row.input}
          </Typography>
          {!control?.row.shared && (
            <Typography
              variant="body2"
              color="text.primary"
              sx={{ overflowWrap: "anywhere" }}
            >
              Output: {control?.row.output}
            </Typography>
          )}
          {control?.op === "resume" && control?.row.shared && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              Each platform keeps its own block cooldown. Completed platforms
              stay completed.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setControl(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={control?.op === "stop" ? "error" : "primary"}
            onClick={() => controlJob()}
          >
            {control?.op === "stop"
              ? "Stop on VPS"
              : control?.op === "retry"
                ? "Retry now on VPS"
                : "Resume on VPS"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
