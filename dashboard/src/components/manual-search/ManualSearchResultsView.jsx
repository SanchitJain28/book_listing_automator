import {
  Button,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { FolderOpenOutlined, TravelExploreRounded } from "@mui/icons-material";
import ManualSearchTable from "./ManualSearchTable";
import ManualSearchToolbar from "./ManualSearchToolbar";
import PaginationBar from "./PaginationBar";

export default function ManualSearchResultsView({
  hasFile,
  loading,
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  domainFilter,
  onDomainFilterChange,
  activeDomains,
  pageSize,
  onPageSizeChange,
  hideBlocked,
  onHideBlockedChange,
  onResetFilters,
  filteredCount,
  pageCount,
  safePage,
  onPageChange,
  pageEntries,
  blockedDomainSet,
  blockedBusy,
  onCopyIsbn,
  onSelectDomain,
  onBlockDomain,
  onUnblockDomain,
  onInspect,
  onOpenBrowser,
}) {
  const showPagination = hasFile && filteredCount > 0;

  return (
    <Paper
      variant="outlined"
      sx={{ overflow: "hidden", bgcolor: "background.paper" }}
    >
      {hasFile && (
        <ManualSearchToolbar
          query={query}
          onQueryChange={onQueryChange}
          statusFilter={statusFilter}
          onStatusFilterChange={onStatusFilterChange}
          domainFilter={domainFilter}
          onDomainFilterChange={onDomainFilterChange}
          activeDomains={activeDomains}
          pageSize={pageSize}
          onPageSizeChange={onPageSizeChange}
          hideBlocked={hideBlocked}
          onHideBlockedChange={onHideBlockedChange}
          onResetFilters={onResetFilters}
        />
      )}

      {showPagination && (
        <>
          <Divider />
          <PaginationBar
            totalCount={filteredCount}
            pageCount={pageCount}
            safePage={safePage}
            pageSize={pageSize}
            onPageChange={onPageChange}
          />
        </>
      )}

      <Divider />

      {loading && !hasFile ? (
        <Stack alignItems="center" justifyContent="center" sx={{ py: 8 }}>
          <CircularProgress size={28} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Loading output file…
          </Typography>
        </Stack>
      ) : !hasFile ? (
        <Stack alignItems="center" textAlign="center" sx={{ px: 3, py: 8 }}>
          <TravelExploreRounded
            sx={{ fontSize: 38, color: "text.secondary", mb: 1.5 }}
          />
          <Typography variant="h6" sx={{ mb: 0.75 }}>
            No manual search output selected
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ maxWidth: 420, mb: 2.5 }}
          >
            Pick a JSON/JSONL file from <code>output/google-links</code> or
            browse any project file to inspect formatted ISBN links.
          </Typography>
          <Button
            variant="outlined"
            startIcon={<FolderOpenOutlined />}
            onClick={onOpenBrowser}
          >
            Browse project files
          </Button>
        </Stack>
      ) : filteredCount === 0 ? (
        <Stack alignItems="center" textAlign="center" sx={{ px: 3, py: 7 }}>
          <Typography variant="body1" sx={{ mb: 1 }}>
            No ISBN records match your filters.
          </Typography>
          <Button size="small" variant="outlined" onClick={onResetFilters}>
            Clear filters
          </Button>
        </Stack>
      ) : (
        <ManualSearchTable
          entries={pageEntries}
          domainFilter={domainFilter}
          blockedDomainSet={blockedDomainSet}
          blockedBusy={blockedBusy}
          onCopyIsbn={onCopyIsbn}
          onSelectDomain={onSelectDomain}
          onBlockDomain={onBlockDomain}
          onUnblockDomain={onUnblockDomain}
          onInspect={onInspect}
        />
      )}

      {showPagination && (
        <>
          <Divider />
          <PaginationBar
            totalCount={filteredCount}
            pageCount={pageCount}
            safePage={safePage}
            pageSize={pageSize}
            onPageChange={onPageChange}
          />
        </>
      )}
    </Paper>
  );
}
