import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import { ArrowForwardRounded } from "@mui/icons-material";
import { formatMoney } from "../../lib/output";
import MatchChip from "../common/MatchChip";
import StatusChip from "../common/StatusChip";

export function createBookColumns(onInspect) {
  return [
    {
      field: "isbn",
      headerName: "Searched ISBN",
      width: 168,
      renderCell: ({ value }) => (
        <Typography variant="mono">{value || "—"}</Typography>
      ),
    },
    {
      field: "title",
      headerName: "Book / title",
      flex: 1,
      minWidth: 290,
      renderCell: ({ row }) => (
        <Box sx={{ py: 1, overflow: "hidden", width: "100%" }}>
          <Tooltip title={row.title}>
            <Typography noWrap variant="subtitle2">
              {row.title}
            </Typography>
          </Tooltip>
          <Typography
            noWrap
            variant="caption"
            color="text.secondary"
            sx={{ display: "block" }}
          >
            {row.author || "Author not provided"}
          </Typography>
        </Box>
      ),
    },
    {
      field: "price",
      headerName: "Item price",
      type: "number",
      width: 148,
      align: "left",
      headerAlign: "left",
      valueFormatter: (value, row) => formatMoney(value, row.currency),
      renderCell: ({ row }) => (
        <Typography
          variant="body2"
          sx={{
            fontVariantNumeric: "tabular-nums",
            color: row.price === null ? "text.secondary" : "text.primary",
          }}
        >
          {formatMoney(row.price, row.currency)}
        </Typography>
      ),
    },
    { field: "currency", headerName: "Currency", width: 90 },
    {
      field: "status",
      headerName: "Availability",
      width: 144,
      renderCell: ({ value }) => <StatusChip value={value} />,
    },
    {
      field: "match",
      headerName: "ISBN check",
      width: 136,
      renderCell: ({ value }) => <MatchChip value={value} />,
    },
    { field: "store", headerName: "Platform", width: 140 },
    { field: "seller", headerName: "Seller", width: 180 },
    {
      field: "offerCount",
      headerName: "Listings",
      type: "number",
      width: 88,
    },
    { field: "shipping", headerName: "Shipping", width: 170 },
    {
      field: "foundIsbn",
      headerName: "Found ISBN",
      width: 164,
      renderCell: ({ value }) => (
        <Typography variant="mono">{value || "—"}</Typography>
      ),
    },
    { field: "sellerAddress", headerName: "Seller location", width: 170 },
    { field: "binding", headerName: "Binding", width: 125 },
    { field: "publisher", headerName: "Publisher", width: 180 },
    { field: "date", headerName: "Scraped at", width: 200 },
    {
      field: "inspect",
      headerName: "",
      width: 48,
      sortable: false,
      filterable: false,
      disableExport: true,
      disableColumnMenu: true,
      renderCell: ({ row }) => (
        <Tooltip title="Inspect record">
          <IconButton
            size="small"
            aria-label={`Inspect ${row.isbn || row.title}`}
            onClick={() => onInspect(row)}
          >
            <ArrowForwardRounded sx={{ fontSize: 17 }} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];
}
