import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Snackbar } from "@mui/material";
import { buildManualSearchCsv } from "./lib/manualSearch";
import { downloadCsvFile } from "./utils/manualSearchApi";
import { useBlockedDomains } from "./hooks/useBlockedDomains";
import { useManualSearchFiles } from "./hooks/useManualSearchFiles";
import { useManualSearchFilters } from "./hooks/useManualSearchFilters";
import { useToast } from "./hooks/useToast";
import ProjectFileDialog from "./ProjectFileDialog";
import BlockedDrawer from "./components/manual-search/BlockedDrawer";
import InspectDrawer from "./components/manual-search/InspectDrawer";
import ManualSearchHeader from "./components/manual-search/ManualSearchHeader";
import ManualSearchResultsView from "./components/manual-search/ManualSearchResultsView";
import ManualSearchStatsView from "./components/manual-search/ManualSearchStatsView";
import SourceSyncDialog from "./components/manual-search/SourceSyncDialog";
import VpsLogsDrawer from "./components/manual-search/VpsLogsDrawer";
import WebsitesDrawer from "./components/manual-search/WebsitesDrawer";

export default function ManualSearch({ activeTab = "results" }) {
  const [browserOpen, setBrowserOpen] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [blockedDrawerOpen, setBlockedDrawerOpen] = useState(false);
  const [websitesDrawerOpen, setWebsitesDrawerOpen] = useState(false);
  const [vpsLogsOpen, setVpsLogsOpen] = useState(false);
  const [inspectEntry, setInspectEntry] = useState(null);

  const resetPageRef = useRef(null);
  const clearDomainFilterRef = useRef(null);

  const { toast, showToast, clearToast, copyText } = useToast();

  const files = useManualSearchFiles({
    onToast: showToast,
    onFileLoaded: () => resetPageRef.current?.(),
  });

  const blocked = useBlockedDomains({
    onError: files.setError,
    onToast: showToast,
    onDomainsBlocked: (domains) => clearDomainFilterRef.current?.(domains),
  });

  const filters = useManualSearchFilters({
    parsed: files.parsed,
    isDomainBlocked: blocked.isDomainBlocked,
  });

  resetPageRef.current = filters.resetPage;
  clearDomainFilterRef.current = filters.clearDomainFilterIfBlocked;

  const { loadBlockedList } = blocked;
  const {
    loadVpsServers,
    refreshDiscovery,
    loadFile,
    selectedPathRef,
    fileMetaRef,
  } = files;
  const { filteredEntriesRef } = filters;

  useEffect(() => {
    loadBlockedList();
    loadVpsServers();
    refreshDiscovery(true);
  }, [loadBlockedList, loadVpsServers, refreshDiscovery]);

  const copyIsbn = useCallback(
    (isbn) => copyText(isbn, `Copied ISBN ${isbn}`),
    [copyText],
  );

  const handleExportCsv = useCallback(() => {
    const rows = filteredEntriesRef.current;
    if (!rows.length) return;
    const fileName = `${(fileMetaRef.current?.name || "manual-search").replace(/\.[^.]+$/, "")}-links.csv`;
    downloadCsvFile(buildManualSearchCsv(rows), fileName);
    showToast(`Exported ${rows.length} ISBN rows to CSV`);
  }, [filteredEntriesRef, fileMetaRef, showToast]);

  const handleRefresh = useCallback(() => {
    loadBlockedList();
    if (selectedPathRef.current) loadFile(selectedPathRef.current);
    else refreshDiscovery(true);
  }, [loadBlockedList, loadFile, refreshDiscovery, selectedPathRef]);

  const handleOpenWebsites = useCallback(() => setWebsitesDrawerOpen(true), []);
  const handleCloseWebsites = useCallback(
    () => setWebsitesDrawerOpen(false),
    [],
  );
  const handleOpenBlocked = useCallback(() => setBlockedDrawerOpen(true), []);
  const handleCloseBlocked = useCallback(() => setBlockedDrawerOpen(false), []);
  const handleOpenBrowser = useCallback(() => setBrowserOpen(true), []);
  const handleCloseBrowser = useCallback(() => setBrowserOpen(false), []);
  const handleCloseInspect = useCallback(() => setInspectEntry(null), []);
  const handleOpenVpsLogs = useCallback(() => setVpsLogsOpen(true), []);
  const handleCloseVpsLogs = useCallback(() => setVpsLogsOpen(false), []);
  const handleOpenSource = useCallback(() => setSourceModalOpen(true), []);
  const handleCloseSource = useCallback(() => setSourceModalOpen(false), []);

  return (
    <Box>
      <ManualSearchHeader
        activeTab={activeTab}
        activeFileVpsTag={files.activeFileVpsTag}
        fileMeta={files.fileMeta}
        hasFile={Boolean(files.parsed)}
        websitesCount={filters.activeDomains.length}
        blockedCount={blocked.blockedDomains.length}
        loading={files.loading}
        canExport={filters.filteredEntries.length > 0}
        onOpenSource={handleOpenSource}
        onOpenWebsites={handleOpenWebsites}
        onOpenBlocked={handleOpenBlocked}
        onRefresh={handleRefresh}
        onExportCsv={handleExportCsv}
        onBrowseFile={handleOpenBrowser}
      />

      {files.error && (
        <Alert severity="error" onClose={files.clearError} sx={{ mb: 2.5 }}>
          {files.error}
        </Alert>
      )}

      {activeTab === "stats" ? (
        <ManualSearchStatsView
          hasFile={Boolean(files.parsed)}
          fileMeta={files.fileMeta}
          summary={filters.summary}
          activeDomainsCount={filters.activeDomains.length}
          workerStats={filters.workerStats}
          topAllowedDomains={filters.topAllowedDomains}
          topBlockedDomains={filters.topBlockedDomains}
        />
      ) : (
        <ManualSearchResultsView
          hasFile={Boolean(files.parsed)}
          loading={files.loading}
          query={filters.query}
          onQueryChange={filters.updateQuery}
          statusFilter={filters.statusFilter}
          onStatusFilterChange={filters.updateStatusFilter}
          domainFilter={filters.domainFilter}
          onDomainFilterChange={filters.selectDomain}
          activeDomains={filters.activeDomains}
          pageSize={filters.pageSize}
          onPageSizeChange={filters.updatePageSize}
          hideBlocked={filters.hideBlocked}
          onHideBlockedChange={filters.updateHideBlocked}
          onResetFilters={filters.resetFilters}
          filteredCount={filters.filteredEntries.length}
          pageCount={filters.pageCount}
          safePage={filters.safePage}
          onPageChange={filters.setPage}
          pageEntries={filters.pageEntries}
          blockedDomainSet={blocked.blockedDomainSet}
          blockedBusy={blocked.blockedBusy}
          onCopyIsbn={copyIsbn}
          onSelectDomain={filters.selectDomain}
          onBlockDomain={blocked.blockDomain}
          onUnblockDomain={blocked.unblockDomain}
          onInspect={setInspectEntry}
          onOpenBrowser={handleOpenBrowser}
        />
      )}

      <SourceSyncDialog
        open={sourceModalOpen}
        onClose={handleCloseSource}
        availableFiles={files.availableFiles}
        selectedPath={files.selectedPath}
        discovering={files.discovering}
        fileMeta={files.fileMeta}
        activeFileVpsTag={files.activeFileVpsTag}
        vpsServers={files.vpsServers}
        selectedVpsId={files.selectedVpsId}
        onSelectVpsId={files.setSelectedVpsId}
        selectedVps={files.selectedVps}
        vpsSyncing={files.vpsSyncing}
        vpsLastSync={files.vpsLastSync}
        onSelectFile={files.loadFile}
        onOpenBrowser={handleOpenBrowser}
        onSyncVps={files.syncVpsOutput}
        onOpenVpsLogs={handleOpenVpsLogs}
      />

      <ProjectFileDialog
        open={browserOpen}
        onClose={handleCloseBrowser}
        onOpen={async (item) => {
          await files.loadFile(item.path);
          handleCloseBrowser();
        }}
        loading={files.loading}
      />

      <WebsitesDrawer
        open={websitesDrawerOpen}
        onClose={handleCloseWebsites}
        activeDomains={filters.activeDomains}
        blockedDomainSet={blocked.blockedDomainSet}
        domainFilter={filters.domainFilter}
        blockedBusy={blocked.blockedBusy}
        onFilterDomain={filters.selectDomain}
        onBlockDomain={blocked.blockDomain}
        onUnblockDomain={blocked.unblockDomain}
        onBlockDomains={blocked.blockDomains}
        onUnblockDomains={blocked.unblockDomains}
      />

      <BlockedDrawer
        open={blockedDrawerOpen}
        onClose={handleCloseBlocked}
        blockedDomains={blocked.blockedDomains}
        systemDomains={blocked.systemDomains}
        blockedBusy={blocked.blockedBusy}
        onBlockDomain={blocked.blockDomain}
        onUnblockDomain={blocked.unblockDomain}
      />

      <VpsLogsDrawer
        open={vpsLogsOpen}
        onClose={handleCloseVpsLogs}
        serverId={files.selectedVps.id}
        serverName={files.selectedVps.name}
        vpsTag={files.selectedVps.tag}
        syncingOutput={files.vpsSyncing}
        onSyncOutput={() => files.syncVpsOutput(files.selectedVps.id)}
      />

      <InspectDrawer entry={inspectEntry} onClose={handleCloseInspect} />

      <Snackbar
        open={!!toast}
        autoHideDuration={toast?.undoDomains ? 5000 : 2200}
        onClose={clearToast}
        message={toast?.message}
        action={
          toast?.undoDomains ? (
            <Button
              size="small"
              onClick={() => {
                const domainsToRestore = toast.undoDomains;
                clearToast();
                blocked.unblockDomains(domainsToRestore);
              }}
            >
              Undo
            </Button>
          ) : null
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      />
    </Box>
  );
}
