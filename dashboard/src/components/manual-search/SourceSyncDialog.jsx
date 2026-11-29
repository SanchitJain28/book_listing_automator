import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  CloseRounded,
  CloudDownloadRounded,
  FolderOpenOutlined,
  TerminalRounded,
} from "@mui/icons-material";
import { SELECT_MENU_PROPS } from "../../constants/manualSearch";
import { tokens } from "../../theme";
import { formatFileSizeKb } from "../../utils/explorerRecords";
import { extractVpsTagFromPath } from "../../utils/manualSearchRecords";
import { VPS_TAG_CHIP_SX } from "./styles";

export default function SourceSyncDialog({
  open,
  onClose,
  availableFiles,
  selectedPath,
  discovering,
  fileMeta,
  activeFileVpsTag,
  vpsServers,
  selectedVpsId,
  onSelectVpsId,
  selectedVps,
  vpsSyncing,
  vpsLastSync,
  onSelectFile,
  onOpenBrowser,
  onSyncVps,
  onOpenVpsLogs,
}) {
  const servers = vpsServers.length
    ? vpsServers
    : [{ id: "6", name: "VPS 6", tag: "VPS-6" }];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      disableScrollLock
      PaperProps={{
        sx: {
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
        },
      }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Box>
            <Typography variant="overline" color="text.secondary">
              Manual search source
            </Typography>
            <Typography variant="h4">Output file & VPS sync</Typography>
          </Box>
          <IconButton aria-label="Close source dialog" onClick={onClose}>
            <CloseRounded />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers sx={{ py: 2.5 }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{ display: "block", mb: 1.25 }}
            >
              Output file
            </Typography>
            <FormControl size="small" fullWidth>
              <InputLabel>Manual search output file</InputLabel>
              <Select
                label="Manual search output file"
                MenuProps={SELECT_MENU_PROPS}
                value={
                  availableFiles.some((f) => f.path === selectedPath)
                    ? selectedPath
                    : ""
                }
                onChange={(e) => {
                  onSelectFile(e.target.value);
                  onClose();
                }}
                disabled={discovering && !availableFiles.length}
              >
                {availableFiles.map((item) => {
                  const fileVpsTag = extractVpsTagFromPath(item.path);
                  return (
                    <MenuItem key={item.path} value={item.path}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        spacing={2}
                        sx={{ width: "100%" }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center">
                          {fileVpsTag && (
                            <Chip
                              size="small"
                              label={fileVpsTag}
                              sx={{
                                height: 18,
                                fontSize: 11,
                                fontWeight: 600,
                                bgcolor: alpha(tokens.blue, 0.14),
                                color: tokens.blueLight,
                              }}
                            />
                          )}
                          <Typography sx={{ fontSize: "0.82rem" }}>
                            {item.path}
                          </Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {(item.size / 1024).toFixed(1)} KB
                        </Typography>
                      </Stack>
                    </MenuItem>
                  );
                })}
              </Select>
            </FormControl>

            {fileMeta && (
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
                sx={{ mt: 1.5 }}
              >
                {activeFileVpsTag && (
                  <Chip
                    size="small"
                    label={activeFileVpsTag}
                    sx={VPS_TAG_CHIP_SX}
                  />
                )}
                <Chip
                  size="small"
                  variant="outlined"
                  label={formatFileSizeKb(fileMeta.size)}
                />
                <Typography variant="caption" color="text.secondary">
                  Updated {new Date(fileMeta.loadedAt).toLocaleTimeString()}
                </Typography>
              </Stack>
            )}

            <Button
              size="small"
              variant="outlined"
              startIcon={<FolderOpenOutlined fontSize="small" />}
              onClick={() => {
                onClose();
                onOpenBrowser();
              }}
              sx={{ mt: 1.5 }}
            >
              Browse project files
            </Button>
          </Box>

          <Divider />

          <Box>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{ display: "block", mb: 1.25 }}
            >
              VPS real-time sync & logs
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>VPS</InputLabel>
                <Select
                  label="VPS"
                  MenuProps={SELECT_MENU_PROPS}
                  value={selectedVpsId}
                  onChange={(e) => onSelectVpsId(e.target.value)}
                >
                  {servers.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Button
                size="small"
                variant="contained"
                startIcon={
                  vpsSyncing ? (
                    <CircularProgress size={14} color="inherit" />
                  ) : (
                    <CloudDownloadRounded fontSize="small" />
                  )
                }
                disabled={vpsSyncing}
                onClick={async () => {
                  await onSyncVps(selectedVpsId);
                  onClose();
                }}
              >
                Refresh {selectedVps.name} output
              </Button>

              <Button
                size="small"
                variant="outlined"
                startIcon={<TerminalRounded fontSize="small" />}
                onClick={() => {
                  onClose();
                  onOpenVpsLogs();
                }}
              >
                Live logs ({selectedVps.tag})
              </Button>
            </Stack>

            {vpsLastSync && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", mt: 1.25 }}
              >
                Synced <strong>{vpsLastSync.tag}</strong> ·{" "}
                {vpsLastSync.lineCount.toLocaleString()} rows at{" "}
                {new Date(vpsLastSync.syncedAt).toLocaleTimeString()}
              </Typography>
            )}
          </Box>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
