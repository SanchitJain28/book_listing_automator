import { Link, Stack, Typography } from "@mui/material";
import { ArrowOutwardRounded } from "@mui/icons-material";
import MetricsGrid from "./MetricsGrid";
import OutputExplorerHeader from "./OutputExplorerHeader";
import ResultsPanel from "./ResultsPanel";

export default function OutputExplorerView({
  explorer,
  onOpenBrowser,
  onOpenHelp,
}) {
  return (
    <>
      <OutputExplorerHeader
        loading={explorer.loading}
        file={explorer.file}
        error={explorer.error}
        onClearError={explorer.clearError}
        storageWarning={explorer.storageWarning}
        onClearStorageWarning={explorer.clearStorageWarning}
        onOpenBrowser={onOpenBrowser}
      />

      <MetricsGrid
        file={explorer.file}
        isTable={explorer.isTable}
        recordCount={explorer.records.length}
        bookCount={explorer.data.books.length}
        offerCount={explorer.data.offers.length}
        stats={explorer.stats}
      />

      <ResultsPanel
        file={explorer.file}
        isTable={explorer.isTable}
        recordCount={explorer.records.length}
        data={explorer.data}
        view={explorer.view}
        onViewChange={explorer.changeView}
        rows={explorer.rows}
        tableColumns={explorer.tableColumns}
        loading={explorer.loading}
        pagination={explorer.pagination}
        onPaginationChange={explorer.setPagination}
        query={explorer.query}
        onQueryChange={explorer.updateQuery}
        status={explorer.status}
        onStatusChange={explorer.updateStatus}
        store={explorer.store}
        onStoreChange={explorer.updateStore}
        stores={explorer.stores}
        match={explorer.match}
        onMatchChange={explorer.updateMatch}
        onResetFilters={explorer.resetFilters}
        onSelectRow={explorer.setSelected}
        onDropFile={explorer.importFile}
        onDropError={explorer.setError}
        onOpenBrowser={onOpenBrowser}
        onExploreDemo={explorer.loadDemoData}
      />

      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        spacing={1}
        sx={{ mt: 2 }}
      >
        <Typography variant="caption" color="text.secondary">
          Prices stay in their source currency. Shipping is displayed
          separately.
        </Typography>
        <Link
          component="button"
          variant="caption"
          onClick={onOpenHelp}
          color="primary"
        >
          About output formats{" "}
          <ArrowOutwardRounded sx={{ fontSize: 12, verticalAlign: "middle" }} />
        </Link>
      </Stack>
    </>
  );
}
