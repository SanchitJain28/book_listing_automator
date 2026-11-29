import { useCallback, useMemo, useState } from "react";
import { normalizeRecords } from "../lib/output";
import {
  buildTableColumns,
  computeBookStats,
  extractStores,
  filterScraperRows,
  filterTableRows,
} from "../utils/explorerRecords";

export function useOutputFilters(records, file) {
  const [view, setView] = useState("books");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [store, setStore] = useState("all");
  const [match, setMatch] = useState("all");
  const [pagination, setPagination] = useState({ page: 0, pageSize: 25 });

  const isTable = file?.kind === "table";

  const data = useMemo(
    () => (isTable ? { books: [], offers: [] } : normalizeRecords(records)),
    [records, isTable],
  );

  const stores = useMemo(() => extractStores(data), [data]);

  const rows = useMemo(
    () =>
      isTable
        ? filterTableRows(records, query)
        : filterScraperRows(data[view], { query, status, store, match }),
    [data, view, status, store, match, query, isTable, records],
  );

  const stats = useMemo(() => computeBookStats(data.books), [data.books]);

  const tableColumns = useMemo(
    () => (isTable ? buildTableColumns(records) : []),
    [isTable, records],
  );

  const resetPage = useCallback(() => {
    setPagination((previous) => ({ ...previous, page: 0 }));
  }, []);

  const changeView = useCallback(
    (nextView) => {
      setView(nextView);
      resetPage();
    },
    [resetPage],
  );

  const updateQuery = useCallback(
    (value) => {
      setQuery(value);
      resetPage();
    },
    [resetPage],
  );

  const updateStatus = useCallback(
    (value) => {
      setStatus(value);
      resetPage();
    },
    [resetPage],
  );

  const updateStore = useCallback(
    (value) => {
      setStore(value);
      resetPage();
    },
    [resetPage],
  );

  const updateMatch = useCallback(
    (value) => {
      setMatch(value);
      resetPage();
    },
    [resetPage],
  );

  const resetFilters = useCallback(() => {
    setQuery("");
    setStatus("all");
    setStore("all");
    setMatch("all");
    resetPage();
  }, [resetPage]);

  return {
    isTable,
    data,
    stores,
    rows,
    stats,
    tableColumns,
    view,
    changeView,
    query,
    updateQuery,
    status,
    updateStatus,
    store,
    updateStore,
    match,
    updateMatch,
    pagination,
    setPagination,
    resetFilters,
  };
}
