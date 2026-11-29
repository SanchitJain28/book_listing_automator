import { Button, Chip, Stack, Typography } from "@mui/material";
import {
  vpsResumeStyle,
  vpsStateStyle,
  vpsStopStyle,
  vpsWarningActionStyle,
} from "../../lib/vpsStyles";
import { formatGib } from "../../utils/vps";

export function createJobColumns({
  busy,
  onSetControl,
  onControlJob,
  onViewLogs,
}) {
  return [
    { field: "scraper", headerName: "Scraper", width: 140 },
    {
      field: "state",
      headerName: "Session",
      width: 112,
      renderCell: ({ value }) => (
        <Chip variant="outlined" label={value} sx={vpsStateStyle(value)} />
      ),
    },
    {
      field: "controls",
      headerName: "VPS controls",
      width: 340,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          sx={{ height: "100%" }}
        >
          {row.can_stop && (
            <Button
              size="small"
              sx={vpsStopStyle}
              disabled={busy}
              onClick={() => onSetControl({ row, op: "stop" })}
            >
              {row.shared ? "Stop batch" : "Stop"}
            </Button>
          )}
          {row.can_resume && (
            <Button
              size="small"
              sx={vpsResumeStyle}
              disabled={busy}
              onClick={() => onSetControl({ row, op: "resume" })}
            >
              {row.shared ? "Resume batch" : "Resume"}
            </Button>
          )}
          {row.can_retry && (
            <Button
              size="small"
              sx={vpsResumeStyle}
              disabled={busy}
              onClick={() =>
                row.shared
                  ? onSetControl({ row, op: "retry" })
                  : onControlJob({ row, op: "retry" })
              }
            >
              Retry now
            </Button>
          )}
          {row.can_clear_pause && (
            <Button
              size="small"
              sx={vpsWarningActionStyle}
              disabled={busy}
              onClick={() => onControlJob({ row, op: "clear-pause" })}
            >
              Remove pause
            </Button>
          )}
          {!row.can_stop &&
            !row.can_resume &&
            !row.can_retry &&
            !row.can_clear_pause && (
              <Typography variant="caption" color="text.secondary">
                {row.state === "Finished"
                  ? "Completed"
                  : row.resume_after
                    ? "Cooldown"
                    : "—"}
              </Typography>
            )}
        </Stack>
      ),
    },
    {
      field: "logs",
      headerName: "Logs",
      width: 112,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Button size="small" variant="text" onClick={() => onViewLogs(row)}>
          View logs
        </Button>
      ),
    },
    {
      field: "failure",
      headerName: "Latest recorded failure",
      width: 270,
      renderCell: ({ row }) => (
        <Typography
          variant="caption"
          color={row.failure?.message ? "error.main" : "text.secondary"}
          title={row.failure?.message || ""}
          sx={{ overflow: "hidden", textOverflow: "ellipsis" }}
        >
          {row.failure?.message ||
            row.pause_reason ||
            (row.state === "Failed" ? "Reason unavailable" : "—")}
        </Typography>
      ),
    },
    { field: "input", headerName: "Input", minWidth: 200, flex: 1 },
    { field: "processed", headerName: "Processed", type: "number", width: 104 },
    { field: "total", headerName: "Input rows", type: "number", width: 104 },
    { field: "matched", headerName: "Matched", type: "number", width: 92 },
    { field: "blocked", headerName: "Blocked", type: "number", width: 88 },
    { field: "errors", headerName: "Errors", type: "number", width: 88 },
    { field: "output", headerName: "Output", minWidth: 220, flex: 1 },
  ];
}

export function createProcessColumns() {
  return [
    {
      field: "pid",
      headerName: "PID",
      width: 100,
      renderCell: ({ value }) => <Typography variant="mono">{value}</Typography>,
    },
    { field: "name", headerName: "Process", flex: 1 },
    {
      field: "rss_bytes",
      headerName: "RAM",
      width: 130,
      valueFormatter: (v) => formatGib(v),
    },
    {
      field: "parent_pid",
      headerName: "Parent PID",
      width: 120,
      renderCell: ({ value }) => <Typography variant="mono">{value}</Typography>,
    },
  ];
}
