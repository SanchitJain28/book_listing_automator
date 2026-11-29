export function extractStores(data) {
  return [
    ...new Set([...data.books, ...data.offers].map((row) => row.store)),
  ].sort();
}

export function filterTableRows(records, query = "") {
  const needle = query.trim().toLowerCase();
  return records
    .map((raw, index) => ({
      id: `table-${index}`,
      table: true,
      title: `Row ${index + 1}`,
      raw,
      parent: raw,
    }))
    .filter((row) =>
      Object.values(row.raw).some((value) =>
        String(value).toLowerCase().includes(needle),
      ),
    );
}

export function filterScraperRows(
  rows,
  { query = "", status = "all", store = "all", match = "all" } = {},
) {
  const needle = query.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (status === "all" || row.status === status) &&
      (store === "all" || row.store === store) &&
      (match === "all" || row.match === match) &&
      (!needle ||
        [
          row.title,
          row.isbn,
          row.foundIsbn,
          row.author,
          row.seller,
          row.store,
        ].some((value) => value?.toLowerCase().includes(needle))),
  );
}

export function computeBookStats(books) {
  const matched = books.filter((row) => row.match === "Matched").length;
  const errors = books.filter((row) =>
    ["Error", "Blocked"].includes(row.status),
  ).length;
  const matchRate = books.length
    ? Math.round((matched / books.length) * 100)
    : 0;
  return { matched, errors, matchRate };
}

export function buildTableColumns(records) {
  return Object.keys(records[0] || {}).map((key, index) => ({
    field: `field-${index}`,
    headerName: key,
    minWidth: 160,
    flex: 1,
    valueGetter: (_, row) => row.raw[key] ?? "",
  }));
}

export function getColumnVisibilityModel(view) {
  return {
    currency: false,
    shipping: view === "offers",
    sellerAddress: false,
    foundIsbn: false,
    binding: false,
    publisher: false,
    date: false,
    offerCount: view === "books",
    seller: view === "offers",
  };
}

export function formatFileSizeKb(bytes) {
  if (bytes == null) return "";
  return `${(bytes / 1024).toLocaleString("en-US", {
    maximumFractionDigits: 1,
  })} KB`;
}

export function buildExportFileName(fileName, view) {
  return `${fileName.replace(/\.[^.]+$/, "")}-${view}`;
}
