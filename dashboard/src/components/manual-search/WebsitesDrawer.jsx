import { memo, useCallback, useDeferredValue, useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { BlockRounded, CloseRounded, SearchRounded } from "@mui/icons-material";
import { useMultiSelectList } from "../../hooks/useMultiSelectList";
import { tokens } from "../../theme";
import {
  computeWebsiteFilterCounts,
  filterWebsitesList,
} from "../../utils/manualSearchRecords";
import { DRAWER_LIST_SX } from "./styles";
import WebsiteRow from "./WebsiteRow";

const getDomainKey = (item) => item.domain;

const WebsitesDrawer = memo(function WebsitesDrawer({
  open,
  onClose,
  activeDomains,
  blockedDomainSet,
  domainFilter,
  blockedBusy,
  onFilterDomain,
  onBlockDomain,
  onUnblockDomain,
  onBlockDomains,
  onUnblockDomains,
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [sort, setSort] = useState("count");
  const [statusFilter, setStatusFilter] = useState("all");

  const activeDomainByName = useMemo(
    () => new Map(activeDomains.map((d) => [d.domain, d])),
    [activeDomains],
  );

  const filterCounts = useMemo(
    () => computeWebsiteFilterCounts(activeDomains, blockedDomainSet),
    [activeDomains, blockedDomainSet],
  );

  const filteredDomains = useMemo(() => {
    if (!open) return [];
    return filterWebsitesList(activeDomains, blockedDomainSet, {
      statusFilter,
      search: deferredSearch,
      sort,
    });
  }, [open, activeDomains, blockedDomainSet, statusFilter, deferredSearch, sort]);

  const visibleSelectable = useMemo(
    () =>
      filteredDomains.filter(
        (d) => !d.isBlocked || blockedDomainSet.has(d.domain),
      ),
    [filteredDomains, blockedDomainSet],
  );

  const {
    selectMode,
    setSelectMode,
    effectiveSelectedSet,
    visibleSelectedCount,
    selectAllInputRef,
    handleToggle,
    handleToggleAllVisible,
    removeKeys,
    clearSelection,
    exitSelectMode,
  } = useMultiSelectList({
    open,
    validKeyMap: activeDomainByName,
    visibleSelectable,
    getKey: getDomainKey,
  });

  const selectedBlockable = useMemo(() => {
    const out = [];
    for (const domain of effectiveSelectedSet) {
      const entry = activeDomainByName.get(domain);
      if (entry && !entry.isBlocked) out.push(domain);
    }
    return out;
  }, [effectiveSelectedSet, activeDomainByName]);

  const selectedUnblockable = useMemo(() => {
    const out = [];
    for (const domain of effectiveSelectedSet) {
      const entry = activeDomainByName.get(domain);
      if (entry && entry.isBlocked && blockedDomainSet.has(domain)) {
        out.push(domain);
      }
    }
    return out;
  }, [effectiveSelectedSet, activeDomainByName, blockedDomainSet]);

  const handleFilterAndClose = useCallback(
    (domain) => {
      onFilterDomain(domain);
      onClose();
    },
    [onFilterDomain, onClose],
  );

  const handleBulkBlock = async () => {
    await onBlockDomains(selectedBlockable);
    removeKeys(selectedBlockable);
  };

  const handleBulkUnblock = async () => {
    await onUnblockDomains(selectedUnblockable);
    removeKeys(selectedUnblockable);
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      ModalProps={{ disableScrollLock: true }}
      transitionDuration={160}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 500 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
          display: "flex",
          flexDirection: "column",
        },
      }}
    >
      {open && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1.5 }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary">
                Websites in file
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="h4">All websites</Typography>
                <Chip label={activeDomains.length} />
              </Stack>
            </Box>
            <IconButton aria-label="Close all websites" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>

          <Typography variant="caption" color="text.secondary" sx={{ mb: 2 }}>
            Select multiple websites to bulk-block (Shift+click for range),
            click a domain to filter the table, or click <strong>Block</strong>{" "}
            individually.
          </Typography>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ mb: 1.5 }}
          >
            <TextField
              size="small"
              fullWidth
              placeholder="Search websites…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 17 }} />
                  </InputAdornment>
                ),
              }}
            />
            <ToggleButtonGroup
              size="small"
              exclusive
              value={sort}
              onChange={(_, val) => {
                if (val) setSort(val);
              }}
              sx={{ flexShrink: 0 }}
            >
              <ToggleButton value="count" sx={{ px: 1.5 }}>
                Count
              </ToggleButton>
              <ToggleButton value="alpha" sx={{ px: 1.5 }}>
                A–Z
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>

          <ToggleButtonGroup
            size="small"
            exclusive
            fullWidth
            value={statusFilter}
            onChange={(_, val) => {
              if (val) setStatusFilter(val);
            }}
            sx={{ mb: 1.5 }}
          >
            <ToggleButton
              value="all"
              sx={{ px: 1, py: 0.6, fontSize: 12, textTransform: "none" }}
            >
              All ({filterCounts.all})
            </ToggleButton>
            <ToggleButton
              value="unblocked"
              sx={{ px: 1, py: 0.6, fontSize: 12, textTransform: "none" }}
            >
              Unblocked ({filterCounts.unblocked})
            </ToggleButton>
            <ToggleButton
              value="blocked"
              sx={{ px: 1, py: 0.6, fontSize: 12, textTransform: "none" }}
            >
              Blocked ({filterCounts.blocked})
            </ToggleButton>
            <ToggleButton
              value="auto_blocked"
              sx={{ px: 1, py: 0.6, fontSize: 12, textTransform: "none" }}
            >
              Auto ({filterCounts.autoBlocked})
            </ToggleButton>
          </ToggleButtonGroup>

          {visibleSelectable.length > 0 && (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{
                mb: 1.5,
                px: 1.5,
                py: 0.75,
                minHeight: 40,
                borderRadius: 1,
                bgcolor: "background.paper",
                border: 1,
                borderColor: selectMode ? alpha(tokens.blue, 0.45) : "divider",
              }}
            >
              {selectMode ? (
                <>
                  <Stack
                    component="label"
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{ cursor: "pointer", userSelect: "none" }}
                  >
                    <input
                      ref={selectAllInputRef}
                      type="checkbox"
                      checked={
                        visibleSelectable.length > 0 &&
                        visibleSelectedCount === visibleSelectable.length
                      }
                      onChange={handleToggleAllVisible}
                      style={{
                        width: 16,
                        height: 16,
                        margin: 0,
                        cursor: "pointer",
                        accentColor: tokens.blue,
                      }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {effectiveSelectedSet.size > 0
                        ? `${effectiveSelectedSet.size} selected (click cards or Shift+click)`
                        : `Select all (${visibleSelectable.length})`}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    {effectiveSelectedSet.size > 0 && (
                      <Button
                        size="small"
                        variant="text"
                        onClick={clearSelection}
                        sx={{ color: "text.secondary" }}
                      >
                        Clear
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={exitSelectMode}
                    >
                      Done
                    </Button>
                  </Stack>
                </>
              ) : (
                <>
                  <Typography variant="caption" color="text.secondary">
                    Click a domain to filter table
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setSelectMode(true)}
                  >
                    Select
                  </Button>
                </>
              )}
            </Stack>
          )}

          <Box sx={DRAWER_LIST_SX}>
            {filteredDomains.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ py: 4, textAlign: "center" }}
              >
                {search
                  ? `No websites match "${search}".`
                  : statusFilter !== "all"
                    ? `No ${statusFilter === "auto_blocked" ? "auto-blocked" : statusFilter} websites in this file.`
                    : "No websites found in this file."}
              </Typography>
            ) : (
              <div className="ms-dlist">
                {filteredDomains.map((item) => (
                  <WebsiteRow
                    key={item.domain}
                    domain={item.domain}
                    count={item.count}
                    isBlocked={item.isBlocked}
                    canUnblock={
                      item.isBlocked && blockedDomainSet.has(item.domain)
                    }
                    isSelectedDomain={domainFilter === item.domain}
                    selectMode={selectMode}
                    isChecked={
                      selectMode && effectiveSelectedSet.has(item.domain)
                    }
                    blockedBusy={blockedBusy}
                    onToggle={handleToggle}
                    onFilterDomain={handleFilterAndClose}
                    onBlock={onBlockDomain}
                    onUnblock={onUnblockDomain}
                  />
                ))}
              </div>
            )}
          </Box>

          {selectMode && effectiveSelectedSet.size > 0 && (
            <>
              <Divider sx={{ mt: 2, mb: 1.5 }} />
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                spacing={1}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 600 }}
                >
                  {effectiveSelectedSet.size} website
                  {effectiveSelectedSet.size === 1 ? "" : "s"} selected
                </Typography>
                <Stack direction="row" spacing={1}>
                  {selectedUnblockable.length > 0 && (
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={blockedBusy}
                      onClick={handleBulkUnblock}
                    >
                      Unblock ({selectedUnblockable.length})
                    </Button>
                  )}
                  {selectedBlockable.length > 0 && (
                    <Button
                      size="small"
                      variant="contained"
                      color="error"
                      startIcon={<BlockRounded fontSize="small" />}
                      disabled={blockedBusy}
                      onClick={handleBulkBlock}
                    >
                      Block selected ({selectedBlockable.length})
                    </Button>
                  )}
                </Stack>
              </Stack>
            </>
          )}
        </>
      )}
    </Drawer>
  );
});

export default WebsitesDrawer;
