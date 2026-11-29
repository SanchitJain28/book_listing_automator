import {
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  computeActiveDomains,
  computeManualSearchSummary,
  computeWorkerStats,
  filterManualSearchEntries,
  processManualSearchEntries,
} from "../utils/manualSearchRecords";

export function useManualSearchFilters({ parsed, isDomainBlocked }) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [statusFilter, setStatusFilter] = useState("all");
  const [domainFilter, setDomainFilter] = useState("all");
  const [hideBlocked, setHideBlocked] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);

  const domainFilterRef = useRef(domainFilter);
  domainFilterRef.current = domainFilter;
  const hideBlockedRef = useRef(hideBlocked);
  hideBlockedRef.current = hideBlocked;

  const processedEntries = useMemo(
    () =>
      parsed
        ? processManualSearchEntries(parsed.entries, isDomainBlocked, hideBlocked)
        : [],
    [parsed, isDomainBlocked, hideBlocked],
  );

  const activeDomains = useMemo(
    () => computeActiveDomains(processedEntries, isDomainBlocked),
    [processedEntries, isDomainBlocked],
  );

  const summary = useMemo(
    () => (parsed ? computeManualSearchSummary(processedEntries) : null),
    [parsed, processedEntries],
  );

  const filteredEntries = useMemo(
    () =>
      filterManualSearchEntries(processedEntries, {
        query: deferredQuery,
        statusFilter,
        domainFilter,
      }),
    [processedEntries, deferredQuery, statusFilter, domainFilter],
  );

  const filteredEntriesRef = useRef(filteredEntries);
  filteredEntriesRef.current = filteredEntries;

  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const safePage = Math.min(page, pageCount);

  const pageEntries = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredEntries.slice(start, start + pageSize);
  }, [filteredEntries, safePage, pageSize]);

  const workerStats = useMemo(
    () => computeWorkerStats(processedEntries),
    [processedEntries],
  );

  const topAllowedDomains = useMemo(
    () => activeDomains.filter((d) => !d.isBlocked).slice(0, 12),
    [activeDomains],
  );

  const topBlockedDomains = useMemo(
    () => activeDomains.filter((d) => d.isBlocked).slice(0, 12),
    [activeDomains],
  );

  const updateQuery = useCallback((value) => {
    setQuery(value);
    setPage(1);
  }, []);

  const updateStatusFilter = useCallback((value) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const selectDomain = useCallback((domain) => {
    setDomainFilter(domain);
    setPage(1);
  }, []);

  const updatePageSize = useCallback((size) => {
    setPageSize(Number(size));
    setPage(1);
  }, []);

  const updateHideBlocked = useCallback((checked) => {
    setHideBlocked(checked);
    setPage(1);
  }, []);

  const resetPage = useCallback(() => setPage(1), []);

  const resetFilters = useCallback(() => {
    setQuery("");
    setStatusFilter("all");
    setDomainFilter("all");
    setPage(1);
  }, []);

  const clearDomainFilterIfBlocked = useCallback((blockedList) => {
    const currentFilter = domainFilterRef.current;
    if (
      hideBlockedRef.current &&
      currentFilter !== "all" &&
      blockedList.some(
        (d) => currentFilter === d || currentFilter.endsWith(`.${d}`),
      )
    ) {
      setDomainFilter("all");
      setPage(1);
    }
  }, []);

  return {
    query,
    updateQuery,
    statusFilter,
    updateStatusFilter,
    domainFilter,
    selectDomain,
    hideBlocked,
    updateHideBlocked,
    page,
    setPage,
    resetPage,
    pageSize,
    updatePageSize,
    pageCount,
    safePage,
    processedEntries,
    activeDomains,
    summary,
    filteredEntries,
    filteredEntriesRef,
    pageEntries,
    workerStats,
    topAllowedDomains,
    topBlockedDomains,
    resetFilters,
    clearDomainFilterIfBlocked,
  };
}
