import { Button, Chip, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import {
  CheckCircleOutlineRounded,
  FolderOpenOutlined,
  RadioButtonUncheckedRounded,
  TerminalRounded,
  TextSnippetOutlined,
} from "@mui/icons-material";
import { formatGib } from "../../utils/vps";
import PercentBar from "../common/PercentBar";

export function createFleetColumns({
  onOpenLogs,
  onOpenCommand,
  onOpenFiles,
  onInspect,
}) {
  return [
    {
      field: "name",
      headerName: "VPS",
      minWidth: 180,
      flex: 1,
      renderCell: ({ row }) => (
        <Stack justifyContent="center" sx={{ height: "100%" }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="subtitle2">{row.name}</Typography>
            {(row.tags || []).slice(0, 2).map((tag) => (
              <Chip
                key={tag}
                label={tag}
                size="small"
                sx={{ height: 20, fontSize: 11 }}
              />
            ))}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {row.id}
            {row.ip ? ` · ${row.ip}` : ""}
          </Typography>
        </Stack>
      ),
    },
    {
      field: "status",
      headerName: "Status",
      width: 120,
      renderCell: ({ row }) => (
        <Chip
          size="small"
          color={row.status === "online" ? "success" : "default"}
          icon={
            row.status === "online" ? (
              <CheckCircleOutlineRounded />
            ) : (
              <RadioButtonUncheckedRounded />
            )
          }
          label={row.status === "online" ? "Online" : "Offline"}
        />
      ),
    },
    {
      field: "rttMs",
      headerName: "Latency",
      width: 96,
      renderCell: ({ row }) => (
        <Typography
          variant="mono"
          color={row.status === "online" ? "text.primary" : "text.secondary"}
        >
          {row.status === "online" && row.rttMs != null
            ? `${row.rttMs} ms`
            : "—"}
        </Typography>
      ),
    },
    {
      field: "cpu",
      headerName: "CPU",
      width: 130,
      valueGetter: (_, row) => row.telemetry?.cpu?.percent ?? -1,
      renderCell: ({ row }) => (
        <PercentBar
          value={row.status === "online" ? row.telemetry?.cpu?.percent : null}
          label={row.telemetry?.cpu?.cores ? `${row.telemetry.cpu.cores}c` : ""}
        />
      ),
    },
    {
      field: "memory",
      headerName: "RAM",
      width: 145,
      valueGetter: (_, row) => row.telemetry?.memory?.usedPercent ?? -1,
      renderCell: ({ row }) => (
        <PercentBar
          value={
            row.status === "online" ? row.telemetry?.memory?.usedPercent : null
          }
          label={
            row.telemetry?.memory?.totalBytes
              ? formatGib(row.telemetry.memory.usedBytes)
              : ""
          }
        />
      ),
    },
    {
      field: "disk",
      headerName: "Disk",
      width: 130,
      valueGetter: (_, row) => row.telemetry?.disk?.usedPercent ?? -1,
      renderCell: ({ row }) => (
        <PercentBar
          value={
            row.status === "online" ? row.telemetry?.disk?.usedPercent : null
          }
          label={
            row.telemetry?.disk?.freeBytes
              ? `${formatGib(row.telemetry.disk.freeBytes)} free`
              : ""
          }
        />
      ),
    },
    {
      field: "tmux",
      headerName: "Tmux",
      width: 84,
      valueGetter: (_, row) => row.telemetry?.tmuxSessions?.length ?? 0,
      renderCell: ({ row }) => (
        <Typography variant="mono">
          {row.telemetry?.tmuxSessions?.length ?? 0}
        </Typography>
      ),
    },
    {
      field: "gitCommit",
      headerName: "Commit",
      width: 96,
      renderCell: ({ value }) => (
        <Typography variant="mono" color="text.secondary">
          {value || "—"}
        </Typography>
      ),
    },
    {
      field: "actions",
      headerName: "Quick actions",
      width: 185,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          sx={{ height: "100%" }}
        >
          <Tooltip title="Live logs">
            <span>
              <IconButton
                size="small"
                disabled={row.status !== "online"}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenLogs(row.id);
                }}
              >
                <TextSnippetOutlined fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Run command">
            <span>
              <IconButton
                size="small"
                disabled={row.status !== "online"}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCommand(row.id);
                }}
              >
                <TerminalRounded fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Browse & sync files">
            <span>
              <IconButton
                size="small"
                disabled={row.status !== "online"}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenFiles(row.id);
                }}
              >
                <FolderOpenOutlined fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Button
            size="small"
            variant="text"
            onClick={(e) => {
              e.stopPropagation();
              onInspect(row);
            }}
          >
            Inspect
          </Button>
        </Stack>
      ),
    },
  ];
}
