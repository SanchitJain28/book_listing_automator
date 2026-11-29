import { useMemo } from "react";
import {
  Box,
  Chip,
  Divider,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import {
  DescriptionOutlined,
  LibraryBooksOutlined,
  TableRowsRounded,
} from "@mui/icons-material";
import DataGrid from "../../DashboardDataGrid";
import { useFileDrop } from "../../hooks/useFileDrop";
import { tokens } from "../../theme";
import {
  buildExportFileName,
  formatFileSizeKb,
  getColumnVisibilityModel,
} from "../../utils/explorerRecords";
import EmptyResultsState from "./EmptyResultsState";
import { createBookColumns } from "./outputColumns";
import ResultsToolbar from "./ResultsToolbar";

export default function ResultsPanel({
  file,
  isTable,
  recordCount,
  data,
  view,
  onViewChange,
  rows,
  tableColumns,
  loading,
  pagination,
  onPaginationChange,
  query,
  onQueryChange,
  status,
  onStatusChange,
  store,
  onStoreChange,
  stores,
  match,
  onMatchChange,
  onResetFilters,
  onSelectRow,
  onDropFile,
  onDropError,
  onOpenBrowser,
  onExploreDemo,
}) {
  const { dragging, dropProps } = useFileDrop({
    onDropFile,
    onError: onDropError,
  });

  const bookColumns = useMemo(
    () => createBookColumns(onSelectRow),
    [onSelectRow],
  );

  const fileSizeLabel = formatFileSizeKb(file?.size);

  return (
    <Paper
      id="results"
      variant="outlined"
      {...dropProps}
      sx={{
        overflow: "hidden",
        borderColor: dragging ? "primary.main" : "divider",
        outline: dragging ? `2px solid ${tokens.blue}` : "none",
        outlineOffset: 2,
        transition: "border-color 150ms",
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        spacing={1}
        alignItems={{ sm: "center" }}
        sx={{ px: 3, pt: 2.5, pb: 1.5 }}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h4">Scraper results</Typography>
            <Chip
              label={
                file
                  ? (isTable ? recordCount : data[view].length).toLocaleString()
                  : "No file"
              }
            />
          </Stack>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 0.5 }}
          >
            {file
              ? "Click a row to inspect the full record and its source."
              : "Your output, organized and ready to inspect."}
          </Typography>
        </Box>
        {!isTable && (
          <Tabs
            value={view}
            onChange={(_, value) => onViewChange(value)}
            sx={{
              borderBottom: 0,
              minHeight: 40,
              "& .MuiTab-root": { minHeight: 40 },
            }}
          >
            <Tab
              icon={<LibraryBooksOutlined sx={{ fontSize: 16 }} />}
              iconPosition="start"
              value="books"
              label="Books"
            />
            <Tab
              icon={<TableRowsRounded sx={{ fontSize: 16 }} />}
              iconPosition="start"
              value="offers"
              label="Seller offers"
            />
          </Tabs>
        )}
      </Stack>
      <Divider />
      {file && (
        <ResultsToolbar
          isTable={isTable}
          query={query}
          onQueryChange={onQueryChange}
          status={status}
          onStatusChange={onStatusChange}
          store={store}
          onStoreChange={onStoreChange}
          stores={stores}
          match={match}
          onMatchChange={onMatchChange}
          onResetFilters={onResetFilters}
        />
      )}
      {!file ? (
        <EmptyResultsState
          loading={loading}
          onOpenBrowser={onOpenBrowser}
          onExploreDemo={onExploreDemo}
        />
      ) : (
        <Box sx={{ height: 560, width: "100%" }}>
          <DataGrid
            key={`${file.name}-${view}-${file.kind || "books"}`}
            rows={rows}
            columns={isTable ? tableColumns : bookColumns}
            loading={loading}
            showToolbar
            disableRowSelectionOnClick
            onRowClick={({ row }) => onSelectRow(row)}
            paginationModel={pagination}
            onPaginationModelChange={onPaginationChange}
            pageSizeOptions={[25, 50, 100]}
            rowHeight={64}
            initialState={{
              columns: {
                columnVisibilityModel: getColumnVisibilityModel(view),
              },
            }}
            slotProps={{
              toolbar: {
                csvOptions: {
                  fileName: buildExportFileName(file.name, view),
                },
                printOptions: { disableToolbarButton: true },
              },
            }}
            sx={{
              "& .MuiDataGrid-row": { cursor: "pointer" },
              "& .MuiDataGrid-toolbar": { px: 2 },
            }}
          />
        </Box>
      )}
      <Divider />
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={2}
        sx={{ px: 3, py: 1.5 }}
      >
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          sx={{ minWidth: 0 }}
        >
          <DescriptionOutlined
            sx={{ fontSize: 16, color: "text.secondary" }}
          />
          <Typography variant="caption" color="text.secondary" noWrap>
            {file ? file.projectPath || file.name : "No output file selected"}
            {fileSizeLabel ? ` · ${fileSizeLabel}` : ""}
          </Typography>
        </Stack>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}
        >
          {file
            ? `${rows.length.toLocaleString()} ${isTable ? "rows" : view === "books" ? "books" : "offers"} in view`
            : "Read-only explorer"}
        </Typography>
      </Stack>
    </Paper>
  );
}
