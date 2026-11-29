import { Box, Chip, LinearProgress, Stack, Tooltip, Typography } from "@mui/material";
import { vpsStateStyle } from "../../lib/vpsStyles";
import { formatCount, formatMib, formatTimestamp } from "../../utils/vps";

export function createBatchScraperColumns() {
  return [
    {
      field: "name",
      headerName: "Scraper",
      minWidth: 155,
      flex: 1,
      renderCell: ({ row }) => (
        <Stack justifyContent="center" sx={{ height: "100%" }}>
          <Typography variant="subtitle2">{row.name}</Typography>
          <Typography variant="caption" color="text.secondary">
            {row.session}
          </Typography>
        </Stack>
      ),
    },
    {
      field: "state",
      headerName: "Session",
      width: 112,
      renderCell: ({ value }) => (
        <Chip label={value} variant="outlined" sx={vpsStateStyle(value)} />
      ),
    },
    {
      field: "processed",
      headerName: "Progress",
      width: 196,
      renderCell: ({ row }) => (
        <Box sx={{ width: "100%", pr: 1 }}>
          <Stack direction="row" justifyContent="space-between">
            <Typography
              variant="body2"
              sx={{ fontVariantNumeric: "tabular-nums" }}
            >
              {formatCount(row.processed)} / {formatCount(row.total)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {row.total ? ((row.processed / row.total) * 100).toFixed(1) : "0.0"}%
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={
              row.total ? Math.min(100, (row.processed / row.total) * 100) : 0
            }
            sx={{ mt: 1 }}
          />
        </Box>
      ),
    },
    {
      field: "matched",
      headerName: "ISBN matches",
      type: "number",
      width: 116,
      valueGetter: (_, row) => row.counts.matched,
      valueFormatter: (value) => formatCount(value),
    },
    {
      field: "blocked",
      headerName: "Blocked",
      type: "number",
      width: 105,
      valueGetter: (_, row) => row.counts.blocked,
      renderCell: ({ value, row }) => (
        <Tooltip
          title={`${row.processed ? ((value / row.processed) * 100).toFixed(1) : "0.0"}% of processed records`}
        >
          <Typography
            variant="body2"
            sx={{
              fontWeight: value ? 600 : 400,
              color: value ? "error.main" : "text.secondary",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatCount(value)}
          </Typography>
        </Tooltip>
      ),
    },
    {
      field: "errors",
      headerName: "Errors",
      type: "number",
      width: 105,
      valueGetter: (_, row) => row.counts.errors,
      renderCell: ({ value, row }) => (
        <Tooltip
          title={`${row.processed ? ((value / row.processed) * 100).toFixed(1) : "0.0"}% of processed records`}
        >
          <Typography
            variant="body2"
            sx={{
              fontWeight: value ? 600 : 400,
              color: value ? "warning.main" : "text.secondary",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatCount(value)}
          </Typography>
        </Tooltip>
      ),
    },
    {
      field: "not_listed",
      headerName: "Not listed",
      type: "number",
      width: 110,
      valueGetter: (_, row) => row.counts.not_listed,
      valueFormatter: (value) => formatCount(value),
    },
    {
      field: "in_stock",
      headerName: "In stock",
      type: "number",
      width: 100,
      valueGetter: (_, row) => row.counts.in_stock,
      valueFormatter: (value) => formatCount(value),
    },
    {
      field: "last_updated",
      headerName: "Last output",
      width: 168,
      renderCell: ({ value }) => (
        <Typography variant="caption" color="text.secondary">
          {formatTimestamp(value)}
        </Typography>
      ),
    },
  ];
}

export function createBatchProcessColumns() {
  return [
    {
      field: "pid",
      headerName: "PID",
      type: "number",
      width: 96,
      align: "left",
      headerAlign: "left",
      renderCell: ({ value }) => <Typography variant="mono">{value}</Typography>,
    },
    {
      field: "name",
      headerName: "Process",
      flex: 1,
      minWidth: 155,
      renderCell: ({ row }) => (
        <Stack justifyContent="center" sx={{ height: "100%" }}>
          <Typography variant="subtitle2">{row.name}</Typography>
          <Typography variant="caption" color="text.secondary">
            {row.browser_type || "main process"}
          </Typography>
        </Stack>
      ),
    },
    {
      field: "scraper",
      headerName: "Scraper",
      minWidth: 130,
      flex: 1,
      valueFormatter: (value) => value || "Other / system",
    },
    {
      field: "rss_bytes",
      headerName: "RAM (RSS)",
      type: "number",
      width: 140,
      valueFormatter: (value) => formatMib(value),
    },
    {
      field: "memory_percent",
      headerName: "RAM %",
      type: "number",
      width: 100,
      valueFormatter: (value) =>
        value == null ? "—" : `${value.toFixed(1)}%`,
    },
    {
      field: "parent_pid",
      headerName: "Parent PID",
      type: "number",
      width: 110,
      renderCell: ({ value }) => <Typography variant="mono">{value}</Typography>,
    },
  ];
}
