import { Button, Chip, Stack, Typography } from "@mui/material";
import {
  DescriptionOutlined,
  DownloadOutlined,
  FolderOutlined,
} from "@mui/icons-material";
import { formatBytes } from "../../utils/vps";

export function createFileBrowserColumns({ onDownload, onOpenDir }) {
  return [
    {
      field: "name",
      headerName: "Name",
      flex: 1,
      minWidth: 240,
      renderCell: ({ row }) => (
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          sx={{ height: "100%" }}
        >
          {row.type === "dir" ? (
            <FolderOutlined fontSize="small" color="primary" />
          ) : (
            <DescriptionOutlined fontSize="small" color="action" />
          )}
          <Typography
            variant={row.type === "dir" ? "subtitle2" : "mono"}
            sx={{ fontSize: 13 }}
          >
            {row.name}
          </Typography>
        </Stack>
      ),
    },
    {
      field: "type",
      headerName: "Type",
      width: 90,
      renderCell: ({ value }) => (
        <Chip size="small" label={value} variant="outlined" />
      ),
    },
    {
      field: "size",
      headerName: "Size",
      width: 110,
      renderCell: ({ row }) => (
        <Typography variant="mono">
          {row.type === "dir" ? "—" : formatBytes(row.size)}
        </Typography>
      ),
    },
    {
      field: "mtimeMs",
      headerName: "Modified",
      width: 180,
      renderCell: ({ value }) => (
        <Typography variant="caption" color="text.secondary">
          {value ? new Date(value).toLocaleString() : "—"}
        </Typography>
      ),
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 130,
      sortable: false,
      renderCell: ({ row }) =>
        row.type === "file" ? (
          <Button
            size="small"
            startIcon={<DownloadOutlined />}
            onClick={(e) => {
              e.stopPropagation();
              onDownload(row.path);
            }}
          >
            Pull
          </Button>
        ) : (
          <Button
            size="small"
            variant="text"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDir(row.path);
            }}
          >
            Open
          </Button>
        ),
    },
  ];
}
