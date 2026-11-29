import { useCallback, useMemo, useState } from "react";
import {
  Box,
  Chip,
  Divider,
  InputAdornment,
  Paper,
  Stack,
  TextField,
} from "@mui/material";
import {
  ComputerOutlined,
  MemoryRounded,
  SearchRounded,
  StorageRounded,
  TerminalRounded,
} from "@mui/icons-material";
import DataGrid from "../../DashboardDataGrid";
import { computeFleetStats, filterFleetServers } from "../../utils/vps";
import MetricCard from "../common/MetricCard";
import { createFleetColumns } from "./fleetColumns";
import ServerInspectorDrawer from "./ServerInspectorDrawer";

export default function VpsFleetOverview({
  hub,
  onOpenLogs,
  onOpenCommand,
  onOpenFiles,
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);

  const selectedServer = selectedId ? hub.serversMap[selectedId] || null : null;

  const openInspector = useCallback(
    (server) => {
      setSelectedId(server.id);
      hub.setFocusServer(server.id);
    },
    [hub],
  );

  const closeInspector = useCallback(() => {
    setSelectedId(null);
    hub.setFocusServer(null);
  }, [hub]);

  const stats = useMemo(() => computeFleetStats(hub.servers), [hub.servers]);

  const rows = useMemo(
    () => filterFleetServers(hub.servers, { query, statusFilter }),
    [hub.servers, query, statusFilter],
  );

  const columns = useMemo(
    () =>
      createFleetColumns({
        onOpenLogs,
        onOpenCommand,
        onOpenFiles,
        onInspect: openInspector,
      }),
    [onOpenLogs, onOpenCommand, onOpenFiles, openInspector],
  );

  return (
    <Stack spacing={3}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          gap: 2,
        }}
      >
        <MetricCard
          label="Connected VPSes"
          value={`${stats.online} / ${stats.total}`}
          caption="Persistent WSS agent links"
          icon={<ComputerOutlined fontSize="small" />}
        />
        <MetricCard
          label="Fleet avg CPU"
          value={stats.avgCpu}
          caption="Across online agents"
          icon={<MemoryRounded fontSize="small" />}
        />
        <MetricCard
          label="Fleet RAM used"
          value={stats.ramUsed}
          caption="Aggregated live memory"
          icon={<StorageRounded fontSize="small" />}
        />
        <MetricCard
          label="Active tmux sessions"
          value={stats.tmuxCount}
          caption="Running scrapers & shells"
          icon={<TerminalRounded fontSize="small" />}
        />
      </Box>

      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ sm: "center" }}
          sx={{ p: 2 }}
        >
          <TextField
            size="small"
            placeholder="Filter by VPS name, ID, IP, tag, or commit…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded sx={{ fontSize: 18 }} />
                </InputAdornment>
              ),
            }}
            sx={{ flex: 1 }}
          />
          <Stack direction="row" spacing={1}>
            {["all", "online", "offline"].map((st) => (
              <Chip
                key={st}
                label={
                  st === "all"
                    ? `All (${hub.servers.length})`
                    : st === "online"
                      ? `Online (${stats.online})`
                      : `Offline (${hub.servers.length - stats.online})`
                }
                color={statusFilter === st ? "primary" : "default"}
                variant={statusFilter === st ? "filled" : "outlined"}
                onClick={() => setStatusFilter(st)}
              />
            ))}
          </Stack>
        </Stack>
        <Divider />
        <Box sx={{ height: 500, width: "100%" }}>
          <DataGrid
            rows={rows}
            columns={columns}
            rowHeight={64}
            disableRowSelectionOnClick
            onRowClick={({ row }) => openInspector(row)}
            pageSizeOptions={[25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 50 } } }}
            sx={{ "& .MuiDataGrid-row": { cursor: "pointer" } }}
          />
        </Box>
      </Paper>

      <ServerInspectorDrawer
        server={selectedServer}
        onClose={closeInspector}
        onOpenLogs={onOpenLogs}
        onOpenCommand={onOpenCommand}
        onOpenFiles={onOpenFiles}
        onSaveTags={(id, tags) => hub.updateServerMeta(id, { tags })}
        onUpdateAgent={hub.updateAgent}
        onDeleteServer={hub.deleteServer}
      />
    </Stack>
  );
}
