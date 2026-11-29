import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  CloudOutlined,
  DataUsageRounded,
  RefreshRounded,
  StorageRounded,
  VerifiedOutlined,
  WarningAmberRounded,
} from "@mui/icons-material";
import DataGrid from "../../DashboardDataGrid";
import { useVpsBatchStatus } from "../../hooks/useVpsBatchStatus";
import {
  computeBatchTotals,
  formatCount,
  formatGib,
  formatTimestamp,
} from "../../utils/vps";
import MetricCard from "../common/MetricCard";
import {
  createBatchProcessColumns,
  createBatchScraperColumns,
} from "./vpsDashboardColumns";

export default function VpsDashboard() {
  const { data, loading, error, selected, setSelected, refresh } =
    useVpsBatchStatus();
  const [showProcesses, setShowProcesses] = useState(false);

  const rows = data?.scrapers || [];
  const totals = useMemo(() => computeBatchTotals(rows), [rows]);
  const columns = useMemo(() => createBatchScraperColumns(), []);
  const processColumns = useMemo(() => createBatchProcessColumns(), []);

  const flagged = rows.filter(
    (row) => row.processed >= 10 && row.counts.errors / row.processed >= 0.5,
  );
  const broken = rows.filter((row) => row.invalid_lines > 0);

  return (
    <>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ sm: "center" }}
        justifyContent="space-between"
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="overline" color="text.secondary">
            Remote monitor
          </Typography>
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            sx={{ mt: 0.5 }}
          >
            <Typography variant="h2">VPS scraper status</Typography>
            <Chip label="VPS 6" />
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Live progress and reported outcomes for the 27 October manual-search
            batch.
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={() => refresh()}
          disabled={loading}
          startIcon={
            loading ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <RefreshRounded />
            )
          }
          sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}
        >
          {loading ? "Checking VPS…" : "Refresh status"}
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
          {data &&
            " The previous snapshot remains visible and may be out of date."}
        </Alert>
      )}
      {!data && loading && (
        <Paper variant="outlined" sx={{ p: 6 }}>
          <Stack alignItems="center" spacing={2}>
            <CircularProgress size={28} />
            <Typography variant="body2" color="text.secondary">
              Connecting to VPS 6…
            </Typography>
          </Stack>
        </Paper>
      )}
      {data && (
        <>
          {flagged.length > 0 && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {flagged
                .map(
                  (row) =>
                    `${row.name}: ${formatCount(row.counts.errors)} of ${formatCount(row.processed)} processed records are errors`,
                )
                .join(" · ")}
              . Review the scraper before relying on these results.
            </Alert>
          )}
          {broken.length > 0 && (
            <Alert severity="error" sx={{ mb: 2 }}>
              Some output lines could not be parsed:{" "}
              {broken
                .map((row) => `${row.name} (${row.invalid_lines})`)
                .join(", ")}
              . Progress excludes those lines.
            </Alert>
          )}

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0,1fr))",
                lg: "repeat(4, minmax(0,1fr))",
              },
              gap: 2,
              mb: 3,
            }}
          >
            <MetricCard
              label="Active scrapers"
              value={`${rows.filter((row) => row.running === true).length} / ${rows.length}`}
              caption={
                data.shared_runtime
                  ? "Using browser contexts; others queued or stopped"
                  : "tmux sessions currently present"
              }
              icon={<CloudOutlined fontSize="small" />}
            />
            <MetricCard
              label="Inputs processed"
              value={formatCount(totals.processed)}
              caption={`of ${formatCount(totals.total)} across scrapers`}
              icon={<DataUsageRounded fontSize="small" />}
            />
            <MetricCard
              label="ISBN matches"
              value={formatCount(totals.matched)}
              caption="Reported by the scrapers"
              icon={<VerifiedOutlined fontSize="small" />}
            />
            <MetricCard
              label="Blocks / errors"
              value={`${formatCount(totals.blocked)} / ${formatCount(totals.errors)}`}
              caption="Recorded output outcomes"
              icon={<WarningAmberRounded fontSize="small" />}
            />
          </Box>

          <Paper variant="outlined" sx={{ overflow: "hidden" }}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              spacing={1}
              sx={{ p: 3 }}
            >
              <Box>
                <Typography variant="h4">Scrapers</Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 0.5 }}
                >
                  Select a row for the outcome breakdown and remote output path.
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary">
                Checked {formatTimestamp(data.checked_at)}
              </Typography>
            </Stack>
            <Divider />
            <Box sx={{ width: "100%", height: 565 }}>
              <DataGrid
                rows={rows}
                columns={columns}
                loading={loading}
                disableRowSelectionOnClick
                onRowClick={({ row }) => setSelected(row)}
                hideFooter
                rowHeight={58}
                sx={{ "& .MuiDataGrid-row": { cursor: "pointer" } }}
              />
            </Box>
            {selected && (
              <>
                <Divider />
                <Box sx={{ p: 3 }}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    spacing={2}
                  >
                    <Typography variant="h5">
                      {selected.name} · outcome breakdown
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => setSelected(null)}
                    >
                      Close
                    </Button>
                  </Stack>
                  <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.5 }}>
                    {Object.entries(selected.statuses).map(([st, count]) => (
                      <Chip key={st} label={`${st}: ${formatCount(count)}`} />
                    ))}
                  </Stack>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", mt: 2, overflowWrap: "anywhere" }}
                  >
                    Remote output:{" "}
                    <Typography variant="mono" sx={{ fontSize: 12 }}>
                      /root/book_listing_automator/{selected.output}
                    </Typography>
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Last ISBN: {selected.last_isbn || "—"} · Exit code:{" "}
                    {selected.exit_code ?? "—"}
                  </Typography>
                </Box>
              </>
            )}
          </Paper>

          <Paper variant="outlined" sx={{ mt: 2, p: 2 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              justifyContent="space-between"
              alignItems={{ md: "center" }}
              spacing={1}
            >
              <Stack direction="row" alignItems="center" spacing={1}>
                <StorageRounded
                  fontSize="small"
                  sx={{ color: "text.secondary" }}
                />
                <Typography variant="body2">VPS resources</Typography>
              </Stack>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ sm: "center" }}
                spacing={1.5}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontVariantNumeric: "tabular-nums" }}
                >
                  Available RAM: {formatGib(data.memory?.available_bytes)} /{" "}
                  {formatGib(data.memory?.total_bytes)} · Swap used:{" "}
                  {formatGib(data.memory?.swap_used_bytes)} /{" "}
                  {formatGib(data.memory?.swap_total_bytes)}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setShowProcesses((value) => !value)}
                  aria-expanded={showProcesses}
                  aria-controls="vps-processes"
                >
                  {showProcesses ? "Hide processes" : "View processes"}
                </Button>
              </Stack>
            </Stack>
            {data.shared_runtime && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", mt: 1 }}
              >
                Shared pool: {data.shared_runtime.browser_instances} browser(s),{" "}
                {data.shared_runtime.active_contexts} active contexts,{" "}
                {data.shared_runtime.queued_contexts} queued jobs.
              </Typography>
            )}
          </Paper>

          {showProcesses && (
            <Paper
              id="vps-processes"
              variant="outlined"
              sx={{ mt: 2, overflow: "hidden" }}
            >
              <Box sx={{ p: 3 }}>
                <Typography variant="h4">Processes by RAM</Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 0.5 }}
                >
                  Showing {formatCount(data.processes?.length)} of{" "}
                  {formatCount(data.process_count)} processes, sorted by
                  resident memory. Refresh status to update.
                </Typography>
                {!!data.scraper_groups?.length && (
                  <Stack
                    direction="row"
                    flexWrap="wrap"
                    gap={1}
                    sx={{ mt: 1.5 }}
                  >
                    {data.scraper_groups.map((group) => (
                      <Chip
                        key={group.scraper}
                        label={`${group.scraper}: ${group.process_count} processes · ${formatGib(group.rss_bytes)} RSS`}
                      />
                    ))}
                  </Stack>
                )}
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 1.5 }}
                >
                  RSS includes shared memory; group totals add process RSS and
                  can count shared pages more than once. Scraper ownership is
                  inferred from the process tree.
                </Typography>
              </Box>
              <Divider />
              {data.processes ? (
                <Box sx={{ width: "100%", height: 500 }}>
                  <DataGrid
                    rows={data.processes}
                    getRowId={(row) => row.pid}
                    columns={processColumns}
                    initialState={{
                      pagination: { paginationModel: { pageSize: 10 } },
                      sorting: {
                        sortModel: [{ field: "rss_bytes", sort: "desc" }],
                      },
                    }}
                    pageSizeOptions={[10, 25, 50, 100]}
                    disableRowSelectionOnClick
                  />
                </Box>
              ) : (
                <Alert severity="warning" sx={{ m: 2 }}>
                  {data.process_error ||
                    "Process information is unavailable. Refresh the status or restart the dashboard."}
                </Alert>
              )}
            </Paper>
          )}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 2 }}
          >
            Counts come from recorded output, so undetected blocks may appear
            under other statuses. Stock counts cover listings marked found. A
            running session does not guarantee that it is making progress.
            Refresh checks the VPS without changing its jobs.
          </Typography>
        </>
      )}
    </>
  );
}
