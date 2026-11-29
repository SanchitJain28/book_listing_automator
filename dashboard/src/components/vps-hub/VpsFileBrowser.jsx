import { useMemo } from "react";
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
} from "@mui/material";
import {
  ArrowUpwardRounded,
  CloudUploadOutlined,
  RefreshRounded,
} from "@mui/icons-material";
import { HUB_QUICK_DIRS } from "../../constants/vps";
import DataGrid from "../../DashboardDataGrid";
import { useVpsFileBrowser } from "../../hooks/useVpsFileBrowser";
import { createFileBrowserColumns } from "./fileBrowserColumns";

export default function VpsFileBrowser({ hub, initialServerId }) {
  const fb = useVpsFileBrowser(hub, initialServerId);

  const columns = useMemo(
    () =>
      createFileBrowserColumns({
        onDownload: fb.handleDownload,
        onOpenDir: fb.loadDir,
      }),
    [fb.handleDownload, fb.loadDir],
  );

  return (
    <Stack spacing={2.5}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ md: "center" }}
          justifyContent="space-between"
        >
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Browse VPS</InputLabel>
              <Select
                label="Browse VPS"
                value={fb.serverId}
                onChange={(e) => fb.setServerId(e.target.value)}
              >
                {hub.servers.map((s) => (
                  <MenuItem
                    key={s.id}
                    value={s.id}
                    disabled={s.status !== "online"}
                  >
                    {s.name} ({s.status})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {HUB_QUICK_DIRS.map((dir) => (
              <Button
                key={dir}
                size="small"
                variant="outlined"
                onClick={() => fb.loadDir(dir)}
              >
                {dir}
              </Button>
            ))}
            <Button
              size="small"
              variant="text"
              startIcon={<RefreshRounded />}
              disabled={!fb.serverId || fb.loading}
              onClick={() => fb.loadDir(fb.currentDir)}
            >
              Refresh
            </Button>
          </Stack>
        </Stack>

        <Divider sx={{ my: 2 }} />

        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ md: "center" }}
        >
          <TextField
            size="small"
            label="Push destination folder/path"
            value={fb.pushDestPath}
            onChange={(e) => fb.setPushDestPath(e.target.value)}
            sx={{ minWidth: 220 }}
          />
          <Stack
            direction="row"
            spacing={0.75}
            flexWrap="wrap"
            useFlexGap
            sx={{ flex: 1 }}
          >
            {fb.onlineServers.map((s) => {
              const selected = fb.pushTargets.includes(s.id);
              return (
                <Chip
                  key={s.id}
                  size="small"
                  label={s.name}
                  color={selected ? "primary" : "default"}
                  variant={selected ? "filled" : "outlined"}
                  onClick={() => fb.togglePushTarget(s.id)}
                />
              );
            })}
          </Stack>
          <input
            ref={fb.fileInputRef}
            type="file"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void fb.handleUploadFile(f);
            }}
          />
          <Button
            variant="contained"
            startIcon={<CloudUploadOutlined />}
            disabled={!fb.onlineServers.length}
            onClick={() => fb.fileInputRef.current?.click()}
          >
            {fb.pushTargets.length > 1
              ? `Push file to ${fb.pushTargets.length} VPSes`
              : "Push file to VPS"}
          </Button>
        </Stack>
      </Paper>

      {fb.err && (
        <Alert severity="error" onClose={fb.clearErr}>
          {fb.err}
        </Alert>
      )}
      {fb.busyMsg && (
        <Alert severity="info" onClose={fb.clearBusyMsg}>
          {fb.busyMsg}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          sx={{ px: 2, py: 1.25 }}
        >
          <Button
            size="small"
            variant="text"
            startIcon={<ArrowUpwardRounded />}
            disabled={fb.listing.parentPath === null}
            onClick={() => fb.loadDir(fb.listing.parentPath || "")}
          >
            Up
          </Button>
          <Breadcrumbs>
            <Link
              component="button"
              variant="body2"
              onClick={() => fb.loadDir("")}
            >
              project-root
            </Link>
            {fb.crumbs.map((seg, i) => {
              const segPath = fb.crumbs.slice(0, i + 1).join("/");
              return (
                <Link
                  key={segPath}
                  component="button"
                  variant="body2"
                  onClick={() => fb.loadDir(segPath)}
                >
                  {seg}
                </Link>
              );
            })}
          </Breadcrumbs>
        </Stack>
        <Divider />
        <Box sx={{ height: 480, width: "100%" }}>
          <DataGrid
            rows={fb.listing.items}
            getRowId={(r) => r.path}
            columns={columns}
            loading={fb.loading}
            rowHeight={52}
            disableRowSelectionOnClick
            onRowClick={({ row }) => {
              if (row.type === "dir") void fb.loadDir(row.path);
            }}
            sx={{ "& .MuiDataGrid-row": { cursor: "pointer" } }}
          />
        </Box>
      </Paper>
    </Stack>
  );
}
