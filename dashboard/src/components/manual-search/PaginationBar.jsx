import { Pagination, Stack, Typography } from "@mui/material";

export default function PaginationBar({
  totalCount,
  pageCount,
  safePage,
  pageSize,
  onPageChange,
}) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      justifyContent="space-between"
      alignItems="center"
      spacing={1.5}
      sx={{ px: 2, py: 1.5, bgcolor: "background.paper" }}
    >
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ fontVariantNumeric: "tabular-nums" }}
      >
        Showing {(safePage - 1) * pageSize + 1}–
        {Math.min(safePage * pageSize, totalCount)} of{" "}
        {totalCount.toLocaleString()} ISBNs (newest first)
      </Typography>
      <Pagination
        count={pageCount}
        page={safePage}
        onChange={(_, value) => onPageChange(value)}
        size="small"
        shape="rounded"
      />
    </Stack>
  );
}
