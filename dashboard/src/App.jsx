import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Breadcrumbs,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  Link,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  ArrowForwardRounded,
  ArrowOutwardRounded,
  BlockRounded,
  CheckCircleOutlineRounded,
  CloseRounded,
  CloudUploadOutlined,
  DataObjectRounded,
  DescriptionOutlined,
  DnsOutlined,
  ErrorOutlineRounded,
  FilterAltOffRounded,
  FolderOpenOutlined,
  GridViewRounded,
  HelpOutlineRounded,
  LibraryBooksOutlined,
  MenuRounded,
  RemoveCircleOutlineRounded,
  SearchRounded,
  ShieldOutlined,
  ShoppingCartOutlined,
  StorefrontOutlined,
  TableRowsRounded,
  TravelExploreRounded,
  VerifiedOutlined,
  WarningAmberRounded,
} from "@mui/icons-material";
import DataGrid from "./DashboardDataGrid";
import { tokens } from "./theme";
import { formatMoney, normalizeRecords } from "./lib/output";
import { parseDataFile } from "./lib/dataFile";
import ProjectFileDialog from "./ProjectFileDialog";
import VpsManager from "./VpsManager";
import VpsHub from "./VpsHub";
import AmazonCart from "./AmazonCart";
import ManualSearch from "./ManualSearch";
import { demoRecords } from "./demo";
import {
  listRecentOutputs,
  saveRecentOutput,
  readRecentOutput,
  removeRecentOutput,
} from "./lib/recentOutputs";

const SIDEBAR = 240;
const statuses = [
  "In stock",
  "Out of stock",
  "Not found",
  "Unknown",
  "Blocked",
  "Error",
];
const statusMeta = {
  "In stock": { color: "success", icon: <CheckCircleOutlineRounded /> },
  "Out of stock": { color: "error", icon: <RemoveCircleOutlineRounded /> },
  "Not found": { color: "default", icon: <HelpOutlineRounded /> },
  Unknown: { color: "warning", icon: <HelpOutlineRounded /> },
  Blocked: { color: "warning", icon: <BlockRounded /> },
  Error: { color: "error", icon: <ErrorOutlineRounded /> },
};

function StatusChip({ value }) {
  const meta = statusMeta[value] || { color: "default" };
  return <Chip label={value} color={meta.color} icon={meta.icon} />;
}

function MatchChip({ value }) {
  const color =
    value === "Matched"
      ? "success"
      : value === "Mismatch"
        ? "warning"
        : "default";
  const icon =
    value === "Matched" ? (
      <CheckCircleOutlineRounded />
    ) : value === "Mismatch" ? (
      <WarningAmberRounded />
    ) : undefined;
  return <Chip label={value} icon={icon} color={color} />;
}

function Metric({ label, value, caption, icon }) {
  return (
    <Card sx={{ p: 3, minWidth: 0, flex: 1 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
      >
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Box
          sx={{
            color: "text.secondary",
            display: "flex",
            p: 0.75,
            borderRadius: 1,
            bgcolor: tokens.raised,
            border: 1,
            borderColor: "divider",
          }}
        >
          {icon}
        </Box>
      </Stack>
      <Typography
        variant="h2"
        sx={{ mt: 1, fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </Typography>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: "block", mt: 0.5 }}
      >
        {caption}
      </Typography>
    </Card>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <FormControl size="small" sx={{ minWidth: 144 }}>
      <InputLabel>{label}</InputLabel>
      <Select
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <MenuItem value="all">All {label.toLowerCase()}</MenuItem>
        {options.map((option) => (
          <MenuItem key={option} value={option}>
            {option}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function DetailField({ label, mono = false, children }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="overline" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant={mono ? "mono" : "body2"}
        sx={{ display: "block", overflowWrap: "anywhere", mt: 0.5 }}
      >
        {children ?? "—"}
      </Typography>
    </Box>
  );
}

function RecordDrawer({ row, onClose }) {
  const [tab, setTab] = useState(0);
  return (
    <Drawer
      anchor="right"
      open={!!row}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 560 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
        },
      }}
    >
      {row && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <Typography variant="overline" color="text.secondary">
              Record inspector
            </Typography>
            <IconButton aria-label="Close record inspector" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>
          <Typography variant="h4" sx={{ mt: 1.5 }}>
            {row.title}
          </Typography>
          {!row.table && (
            <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
              {row.author || "Author not provided"}
            </Typography>
          )}
          {!row.table && (
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <StatusChip value={row.status} />
              <MatchChip value={row.match} />
            </Stack>
          )}
          <Tabs
            value={row.table ? 1 : tab}
            onChange={(_, value) => setTab(value)}
            sx={{ mt: 2, mb: 3 }}
          >
            <Tab label="Overview" disabled={row.table} />
            <Tab label="Raw JSON" />
          </Tabs>
          {tab === 0 && !row.table ? (
            <>
              {row.error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                  {row.error}
                </Alert>
              )}
              <Box
                sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}
              >
                <DetailField label="Searched ISBN" mono>
                  {row.isbn}
                </DetailField>
                <DetailField label="Found ISBN" mono>
                  {row.foundIsbn}
                </DetailField>
                <DetailField label="Item price">
                  {formatMoney(row.price, row.currency)}
                </DetailField>
                <DetailField label="Shipping">{row.shipping}</DetailField>
                <DetailField label="Platform">{row.store}</DetailField>
                <DetailField label="Seller">{row.seller}</DetailField>
                <DetailField label="Seller location">
                  {row.sellerAddress}
                </DetailField>
                <DetailField label="Binding">{row.binding}</DetailField>
                <DetailField label="Publisher">{row.publisher}</DetailField>
                <DetailField label="Scraped at">
                  {row.date ? new Date(row.date).toLocaleString() : null}
                </DetailField>
              </Box>
              <Alert
                severity="info"
                icon={<ShieldOutlined fontSize="small" />}
                sx={{ mt: 3 }}
              >
                Match and availability labels reflect the scraper output. They
                have not been independently verified.
              </Alert>
              {row.url && (
                <Button
                  component="a"
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<ArrowOutwardRounded />}
                  variant="outlined"
                  sx={{ mt: 3, alignSelf: "flex-start" }}
                >
                  Open source page
                </Button>
              )}
              {row.offerIndex === null && row.parent.listings?.length > 0 && (
                <Box sx={{ mt: 4 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Seller listings{" "}
                    <Typography
                      component="span"
                      variant="body2"
                      color="text.secondary"
                    >
                      ({row.offerCount})
                    </Typography>
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    Switch to Seller offers in the main table to compare and
                    filter every listing.
                  </Typography>
                  {normalizeRecords([row.parent]).offers.map((offer) => (
                    <Paper
                      key={offer.id}
                      variant="outlined"
                      sx={{ p: 2, mb: 1, bgcolor: "background.paper" }}
                    >
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        spacing={1}
                      >
                        <Typography variant="body2">
                          {offer.seller || "Seller not provided"}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 500,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {formatMoney(offer.price, offer.currency)}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {offer.shipping || "Shipping not provided"} ·{" "}
                        {offer.match}
                      </Typography>
                    </Paper>
                  ))}
                </Box>
              )}
            </>
          ) : (
            <Box
              component="pre"
              sx={{
                fontFamily: tokens.font.mono,
                fontSize: 13,
                lineHeight: "20px",
                m: 0,
                p: 2,
                bgcolor: "background.default",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              }}
            >
              {JSON.stringify(row.raw, null, 2)}
            </Box>
          )}
        </>
      )}
    </Drawer>
  );
}

const navItemSx = {
  borderRadius: 1,
  px: 1.5,
  py: 1,
  color: "text.secondary",
  "& .MuiListItemIcon-root": { minWidth: 32, color: "text.secondary" },
  "&:hover": { bgcolor: "action.hover", color: "text.primary" },
  "&.Mui-selected": {
    bgcolor: alpha(tokens.blue, 0.12),
    color: "text.primary",
    "& .MuiListItemIcon-root": { color: "primary.main" },
    "&:hover": { bgcolor: alpha(tokens.blue, 0.16) },
  },
};

export default function App() {
  const inputRef = useRef(null);
  const loadId = useRef(0);
  const [workspaceView, setWorkspaceView] = useState(() =>
    ["amazon", "vps", "manual-search"].includes(window.location.hash.slice(1))
      ? window.location.hash.slice(1)
      : "outputs",
  );
  useEffect(() => {
    window.history.replaceState(null, "", `#${workspaceView}`);
  }, [workspaceView]);
  const [records, setRecords] = useState([]);
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recents, setRecents] = useState([]);
  const [storageWarning, setStorageWarning] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState("books");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [store, setStore] = useState("all");
  const [match, setMatch] = useState("all");
  const [selected, setSelected] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [projectBrowserOpen, setProjectBrowserOpen] = useState(false);
  const [pagination, setPagination] = useState({ page: 0, pageSize: 25 });
  useEffect(() => {
    let active = true;
    listRecentOutputs()
      .then((items) => {
        if (active) setRecents(items);
      })
      .catch(() => {
        if (active)
          setStorageWarning(
            "Recent outputs could not be loaded from browser storage. You can still open files.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const isTable = file?.kind === "table";
  const data = useMemo(
    () => (isTable ? { books: [], offers: [] } : normalizeRecords(records)),
    [records, isTable],
  );
  const stores = useMemo(
    () =>
      [
        ...new Set([...data.books, ...data.offers].map((row) => row.store)),
      ].sort(),
    [data],
  );
  const rows = useMemo(
    () =>
      isTable
        ? records
            .map((raw, index) => ({
              id: `table-${index}`,
              table: true,
              title: `Row ${index + 1}`,
              raw,
              parent: raw,
            }))
            .filter((row) =>
              Object.values(row.raw).some((value) =>
                String(value)
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              ),
            )
        : data[view].filter((row) => {
            const needle = query.trim().toLowerCase();
            return (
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
                ].some((value) => value?.toLowerCase().includes(needle)))
            );
          }),
    [data, view, status, store, match, query, isTable, records],
  );
  const matched = data.books.filter((row) => row.match === "Matched").length;
  const errors = data.books.filter((row) =>
    ["Error", "Blocked"].includes(row.status),
  ).length;
  const resetFilters = () => {
    setQuery("");
    setStatus("all");
    setStore("all");
    setMatch("all");
    setPagination((previous) => ({ ...previous, page: 0 }));
  };
  const installRecords = (next, metadata) => {
    setWorkspaceView("outputs");
    setRecords(next);
    setFile(metadata);
    setError(null);
    setSelected(null);
    resetFilters();
  };
  const updateFilter = (setter) => (value) => {
    setter(value);
    setPagination((previous) => ({ ...previous, page: 0 }));
  };

  async function loadContent(content, metadata, id) {
    const { records: next, kind } = parseDataFile(content, metadata.name);
    if (id !== loadId.current) return;
    installRecords(next, { ...metadata, kind, demo: false });
    try {
      const saved = await saveRecentOutput(
        { ...metadata, kind },
        content,
        next.length,
      );
      setRecents(await listRecentOutputs());
      if (id === loadId.current) setFile({ ...saved, demo: false });
    } catch {
      setStorageWarning(
        "This output is open, but could not be saved to recents. Browser storage may be full or unavailable.",
      );
    }
  }

  async function openProjectFile(item) {
    const id = ++loadId.current;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/project-file?path=${encodeURIComponent(item.path)}`,
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      await loadContent(
        result.content,
        {
          name: result.name,
          size: result.size,
          projectPath: result.projectPath,
        },
        id,
      );
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }

  async function importFile(picked) {
    if (!picked) return;
    const id = ++loadId.current;
    setLoading(true);
    setError(null);
    try {
      if (picked.size > 50 * 1024 * 1024)
        throw new Error(
          "Choose a file smaller than 50 MB. Split larger scraper outputs into smaller files.",
        );
      const content = await picked.text();
      await loadContent(content, { name: picked.name, size: picked.size }, id);
    } catch (err) {
      if (id === loadId.current) setError(err.message);
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }

  async function openRecent(id) {
    const requestId = ++loadId.current;
    setLoading(true);
    setError(null);
    setMobileNav(false);
    try {
      const saved = await readRecentOutput(id);
      if (!saved)
        throw new Error(
          "This saved output is no longer available. Open the original file again.",
        );
      const { records: next, kind } = parseDataFile(
        saved.content,
        saved.metadata.name,
      );
      if (requestId === loadId.current)
        installRecords(next, { ...saved.metadata, kind, demo: false });
      setRecents(await listRecentOutputs());
    } catch (err) {
      if (requestId === loadId.current) setError(err.message);
    } finally {
      if (requestId === loadId.current) setLoading(false);
    }
  }

  async function forgetRecent(id) {
    try {
      await removeRecentOutput(id);
      setRecents(await listRecentOutputs());
    } catch {
      setStorageWarning(
        "Could not remove this output from browser storage. Try again.",
      );
    }
  }

  const columns = useMemo(
    () => [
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
              onClick={() => setSelected(row)}
            >
              <ArrowForwardRounded sx={{ fontSize: 17 }} />
            </IconButton>
          </Tooltip>
        ),
      },
    ],
    [],
  );
  const tableColumns = useMemo(
    () =>
      isTable
        ? Object.keys(records[0] || {}).map((key, index) => ({
            field: `field-${index}`,
            headerName: key,
            minWidth: 160,
            flex: 1,
            valueGetter: (_, row) => row.raw[key] ?? "",
          }))
        : [],
    [isTable, records],
  );

  const navItems = [
    {
      id: "outputs",
      label: "Output explorer",
      icon: <GridViewRounded fontSize="small" />,
    },
    {
      id: "manual-search",
      label: "Manual search",
      icon: <TravelExploreRounded fontSize="small" />,
    },
    {
      id: "vps-hub",
      label: "VPS Hub (Live)",
      icon: <DnsOutlined fontSize="small" />,
    },
    {
      id: "vps",
      label: "VPS (SSH Legacy)",
      icon: <DnsOutlined fontSize="small" />,
    },
    {
      id: "amazon",
      label: "Amazon",
      icon: <ShoppingCartOutlined fontSize="small" />,
    },
  ];

  const sidebar = (
    <Stack sx={{ height: "100%", p: 2, overflowY: "auto" }}>
      <Stack
        direction="row"
        spacing={1.5}
        alignItems="center"
        sx={{ px: 1, py: 2, mb: 2 }}
      >
        <Avatar
          variant="rounded"
          sx={{ width: 36, height: 36, borderRadius: 1 }}
        >
          <LibraryBooksOutlined fontSize="small" />
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
            Book Listing
          </Typography>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ display: "block", lineHeight: 1.2 }}
          >
            Scraper workspace
          </Typography>
        </Box>
      </Stack>

      <Typography
        variant="overline"
        color="text.secondary"
        sx={{ px: 1.5, mb: 1 }}
      >
        Workspace
      </Typography>
      <List
        disablePadding
        sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}
      >
        {navItems.map((item) => (
          <ListItemButton
            key={item.id}
            selected={workspaceView === item.id}
            onClick={() => {
              setWorkspaceView(item.id);
              setMobileNav(false);
            }}
            sx={navItemSx}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText
              primary={item.label}
              primaryTypographyProps={{ variant: "body2", fontWeight: 500 }}
            />
          </ListItemButton>
        ))}
      </List>

      <Button
        variant="text"
        size="small"
        startIcon={<FolderOpenOutlined fontSize="small" />}
        onClick={() => {
          setMobileNav(false);
          setProjectBrowserOpen(true);
        }}
        sx={{
          mt: 1.5,
          justifyContent: "flex-start",
          color: "text.secondary",
          px: 1.5,
        }}
      >
        Browse project files
      </Button>

      <Box sx={{ mt: 3, mb: 2, flex: 1 }}>
        <Typography variant="overline" color="text.secondary" sx={{ px: 1.5 }}>
          Recent outputs
        </Typography>
        {recents.length ? (
          <List
            disablePadding
            aria-label="Recent outputs"
            sx={{ mt: 1, display: "flex", flexDirection: "column", gap: 0.5 }}
          >
            {recents.map((recent) => (
              <Stack
                direction="row"
                key={recent.id}
                alignItems="center"
                sx={{ borderRadius: 1 }}
              >
                <Tooltip
                  title={`${recent.projectPath || recent.name} · ${new Date(recent.openedAt).toLocaleString()}`}
                >
                  <ListItemButton
                    disabled={loading}
                    selected={file?.id === recent.id}
                    onClick={() => openRecent(recent.id)}
                    aria-label={`Open recent output ${recent.name}`}
                    sx={{ minWidth: 0, px: 1.5, py: 0.75 }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 28,
                        color:
                          file?.id === recent.id
                            ? "primary.main"
                            : "text.secondary",
                      }}
                    >
                      <DescriptionOutlined sx={{ fontSize: 16 }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={recent.name}
                      secondary={`${recent.count.toLocaleString()} records`}
                      primaryTypographyProps={{
                        noWrap: true,
                        variant: "body2",
                        fontWeight: 500,
                      }}
                      secondaryTypographyProps={{ variant: "caption" }}
                    />
                  </ListItemButton>
                </Tooltip>
                <Tooltip title="Remove from recents">
                  <IconButton
                    size="small"
                    disabled={loading}
                    aria-label={`Remove recent output ${recent.name}`}
                    onClick={() => forgetRecent(recent.id)}
                  >
                    <CloseRounded sx={{ fontSize: 14 }} />
                  </IconButton>
                </Tooltip>
              </Stack>
            ))}
          </List>
        ) : (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", px: 1.5, mt: 1 }}
          >
            Files you open will appear here.
          </Typography>
        )}
      </Box>

      <Divider />
      <Button
        variant="text"
        size="small"
        onClick={() => {
          setHelpOpen(true);
          setMobileNav(false);
        }}
        startIcon={<HelpOutlineRounded fontSize="small" />}
        sx={{
          mt: 1.5,
          justifyContent: "flex-start",
          color: "text.secondary",
          px: 1.5,
        }}
      >
        Format guide
      </Button>
    </Stack>
  );

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      <Box
        component="nav"
        aria-label="Workspace navigation"
        sx={{
          width: SIDEBAR,
          flexShrink: 0,
          display: { xs: "none", md: "block" },
          borderRight: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          position: "fixed",
          inset: "0 auto 0 0",
        }}
      >
        {sidebar}
      </Box>
      <Drawer
        open={mobileNav}
        onClose={() => setMobileNav(false)}
        PaperProps={{
          sx: {
            width: SIDEBAR,
            bgcolor: "background.paper",
            borderRight: 1,
            borderColor: "divider",
          },
        }}
      >
        {sidebar}
      </Drawer>
      <Box
        sx={{
          width: { xs: "100%", md: `calc(100% - ${SIDEBAR}px)` },
          ml: { md: `${SIDEBAR}px` },
          minWidth: 0,
        }}
      >
        <Box
          component="header"
          sx={{
            height: 64,
            px: { xs: 2, lg: 4 },
            bgcolor: "background.paper",
            borderBottom: 1,
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton
              aria-label="Open navigation"
              onClick={() => setMobileNav(true)}
              sx={{ display: { md: "none" } }}
            >
              <MenuRounded />
            </IconButton>
            <Breadcrumbs>
              <Typography variant="body2" color="text.secondary">
                Workspace
              </Typography>
              <Typography
                variant="body2"
                color="text.primary"
                sx={{ fontWeight: 500 }}
              >
                {workspaceView === "amazon"
                  ? "Amazon"
                  : workspaceView === "vps-hub"
                    ? "VPS Hub (Live)"
                    : workspaceView === "vps"
                      ? "VPS (SSH Legacy)"
                      : workspaceView === "manual-search"
                        ? "Manual search"
                        : "Output explorer"}
              </Typography>
            </Breadcrumbs>
          </Stack>
          <Chip label="Local workspace" />
        </Box>
        <Box
          component="main"
          sx={{ p: { xs: 2, sm: 3, lg: 4 }, maxWidth: 1920, mx: "auto" }}
        >
          <Box
            component="input"
            ref={inputRef}
            type="file"
            accept=".json,.jsonl,.ndjson,.csv,.tsv,.txt,application/json,text/csv,text/plain"
            aria-label="Choose scraper output file"
            sx={{ display: "none" }}
            onChange={(event) => {
              importFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {workspaceView === "amazon" ? (
            <AmazonCart />
          ) : workspaceView === "vps-hub" ? (
            <VpsHub />
          ) : workspaceView === "vps" ? (
            <VpsManager />
          ) : workspaceView === "manual-search" ? (
            <ManualSearch />
          ) : (
            <>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ sm: "center" }}
                spacing={2}
                sx={{ mb: 4 }}
              >
                <Box>
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{ mb: 1 }}
                  >
                    <Typography variant="overline" color="text.secondary">
                      Data workspace
                    </Typography>
                    <Chip label="v0.1" />
                  </Stack>
                  <Typography variant="h1">
                    A clearer view of every result.
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 1 }}
                  >
                    Explore book listings, compare sellers, and check what your
                    scraper found.
                  </Typography>
                </Box>
                <Button
                  variant="contained"
                  startIcon={
                    loading ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <FolderOpenOutlined />
                    )
                  }
                  onClick={() => setProjectBrowserOpen(true)}
                  disabled={loading}
                  sx={{
                    flexShrink: 0,
                    alignSelf: { xs: "flex-start", sm: "center" },
                  }}
                >
                  Open output file
                </Button>
              </Stack>

              {error && (
                <Alert
                  severity="error"
                  onClose={() => setError(null)}
                  sx={{ mb: 2 }}
                >
                  {error}
                  {file && " Your previous file is still open."}
                </Alert>
              )}
              {storageWarning && (
                <Alert
                  severity="warning"
                  onClose={() => setStorageWarning(null)}
                  sx={{ mb: 2 }}
                >
                  {storageWarning}
                </Alert>
              )}
              {file?.demo && (
                <Alert
                  severity="info"
                  sx={{ mb: 2 }}
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      onClick={() => setProjectBrowserOpen(true)}
                    >
                      Open real output
                    </Button>
                  }
                >
                  Sample data · These synthetic examples demonstrate the
                  interface and are not live scraper results.
                </Alert>
              )}

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, minmax(0, 1fr))",
                    lg: "repeat(4, minmax(0, 1fr))",
                  },
                  gap: 2,
                  mb: 4,
                }}
              >
                <Metric
                  label={isTable ? "Data rows" : "Book records"}
                  value={
                    file
                      ? (isTable
                          ? records.length
                          : data.books.length
                        ).toLocaleString()
                      : "—"
                  }
                  caption={
                    isTable
                      ? "Rows in this data file"
                      : "One record per input item"
                  }
                  icon={<LibraryBooksOutlined fontSize="small" />}
                />
                <Metric
                  label="Seller offers"
                  value={
                    file && !isTable ? data.offers.length.toLocaleString() : "—"
                  }
                  caption="Including unavailable listings"
                  icon={<StorefrontOutlined fontSize="small" />}
                />
                <Metric
                  label="Reported ISBN matches"
                  value={file && !isTable ? matched.toLocaleString() : "—"}
                  caption={
                    file && !isTable
                      ? `${data.books.length ? Math.round((matched / data.books.length) * 100) : 0}% of book records`
                      : "As reported by the scraper"
                  }
                  icon={<VerifiedOutlined fontSize="small" />}
                />
                <Metric
                  label="Errors & blocks"
                  value={file && !isTable ? errors.toLocaleString() : "—"}
                  caption="Records that need attention"
                  icon={<WarningAmberRounded fontSize="small" />}
                />
              </Box>

              <Paper
                id="results"
                variant="outlined"
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    setDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (event.dataTransfer.files.length !== 1)
                    setError("Drop one output file at a time.");
                  else importFile(event.dataTransfer.files[0]);
                }}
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
                            ? (isTable
                                ? records.length
                                : data[view].length
                              ).toLocaleString()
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
                      onChange={(_, value) => {
                        setView(value);
                        setPagination((previous) => ({ ...previous, page: 0 }));
                      }}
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
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    sx={{ p: 2, flexWrap: "wrap", rowGap: 1.5 }}
                  >
                    <TextField
                      size="small"
                      placeholder="Search title, ISBN, or seller…"
                      value={query}
                      onChange={(event) =>
                        updateFilter(setQuery)(event.target.value)
                      }
                      inputProps={{ "aria-label": "Search results" }}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchRounded sx={{ fontSize: 18 }} />
                          </InputAdornment>
                        ),
                      }}
                      sx={{ flex: 1, minWidth: 220 }}
                    />
                    {!isTable && (
                      <>
                        <FilterSelect
                          label="Availability"
                          value={status}
                          onChange={updateFilter(setStatus)}
                          options={statuses}
                        />
                        <FilterSelect
                          label="Platforms"
                          value={store}
                          onChange={updateFilter(setStore)}
                          options={stores}
                        />
                        <FilterSelect
                          label="ISBN checks"
                          value={match}
                          onChange={updateFilter(setMatch)}
                          options={["Matched", "Mismatch", "Unverified"]}
                        />
                      </>
                    )}
                    <Tooltip title="Reset filters">
                      <IconButton
                        aria-label="Reset filters"
                        onClick={resetFilters}
                      >
                        <FilterAltOffRounded fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                )}
                {!file ? (
                  <Stack
                    alignItems="center"
                    textAlign="center"
                    sx={{ px: 3, py: 8, bgcolor: "background.paper" }}
                  >
                    <Box sx={{ position: "relative", mb: 3 }}>
                      <Paper
                        variant="outlined"
                        sx={{
                          width: 72,
                          height: 84,
                          transform: "rotate(-9deg)",
                          bgcolor: "background.paper",
                          position: "absolute",
                          left: -8,
                          top: 0,
                        }}
                      />
                      <Paper
                        variant="outlined"
                        sx={{
                          width: 72,
                          height: 84,
                          position: "relative",
                          display: "grid",
                          placeItems: "center",
                          bgcolor: tokens.raised,
                        }}
                      >
                        <DataObjectRounded
                          sx={{ fontSize: 32, color: "text.secondary" }}
                        />
                      </Paper>
                    </Box>
                    <Typography variant="h4" sx={{ mb: 1 }}>
                      Good data deserves a better view.
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ maxWidth: 400 }}
                    >
                      Drop a scraper output here, or choose a file to explore
                      books, seller prices, and ISBN matches in one place.
                    </Typography>
                    <Button
                      variant="outlined"
                      startIcon={<CloudUploadOutlined />}
                      onClick={() => setProjectBrowserOpen(true)}
                      disabled={loading}
                      sx={{ mt: 3 }}
                    >
                      Choose output file
                    </Button>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ mt: 1.5 }}
                    >
                      JSON · JSONL · CSV · TSV · TXT · Up to 50 MB
                    </Typography>
                    <Button
                      size="small"
                      variant="text"
                      endIcon={<ArrowForwardRounded sx={{ fontSize: 14 }} />}
                      onClick={() => {
                        loadId.current++;
                        setLoading(false);
                        installRecords(demoRecords, {
                          name: "sample-abebooks.jsonl",
                          demo: true,
                        });
                      }}
                      sx={{ mt: 2, color: "text.secondary" }}
                    >
                      Explore sample data
                    </Button>
                  </Stack>
                ) : (
                  <Box sx={{ height: 560, width: "100%" }}>
                    <DataGrid
                      key={`${file.name}-${view}-${file.kind || "books"}`}
                      rows={rows}
                      columns={isTable ? tableColumns : columns}
                      loading={loading}
                      showToolbar
                      disableRowSelectionOnClick
                      onRowClick={({ row }) => setSelected(row)}
                      paginationModel={pagination}
                      onPaginationModelChange={setPagination}
                      pageSizeOptions={[25, 50, 100]}
                      rowHeight={64}
                      initialState={{
                        columns: {
                          columnVisibilityModel: {
                            currency: false,
                            shipping: view === "offers",
                            sellerAddress: false,
                            foundIsbn: false,
                            binding: false,
                            publisher: false,
                            date: false,
                            offerCount: view === "books",
                            seller: view === "offers",
                          },
                        },
                      }}
                      slotProps={{
                        toolbar: {
                          csvOptions: {
                            fileName:
                              file.name.replace(/\.[^.]+$/, "") + "-" + view,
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
                      {file
                        ? file.projectPath || file.name
                        : "No output file selected"}
                      {file?.size != null
                        ? ` · ${(file.size / 1024).toLocaleString("en-US", { maximumFractionDigits: 1 })} KB`
                        : ""}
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
                  onClick={() => setHelpOpen(true)}
                  color="primary"
                >
                  About output formats{" "}
                  <ArrowOutwardRounded
                    sx={{ fontSize: 12, verticalAlign: "middle" }}
                  />
                </Link>
              </Stack>
            </>
          )}
        </Box>
      </Box>

      <ProjectFileDialog
        open={projectBrowserOpen}
        onClose={() => setProjectBrowserOpen(false)}
        onOpen={openProjectFile}
        onUpload={() => inputRef.current?.click()}
        loading={loading}
      />
      <RecordDrawer
        key={selected?.id || "empty"}
        row={selected}
        onClose={() => setSelected(null)}
      />
      <Drawer
        anchor="right"
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: "100%", sm: 440 },
            p: 3,
            borderLeft: 1,
            borderColor: "divider",
          },
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Typography variant="h4">Output format guide</Typography>
          <IconButton
            aria-label="Close format guide"
            onClick={() => setHelpOpen(false)}
          >
            <CloseRounded />
          </IconButton>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
          Choose a file from the project’s output folder. The explorer accepts a
          JSON array, a single result object, or JSON Lines (.json, .jsonl,
          .ndjson). The project’s .json files often contain one object per line.
        </Typography>
        <Divider sx={{ my: 3 }} />
        <Typography variant="h5">Two ways to inspect</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          Books shows one row per input record. Seller offers expands each
          nested listings array into individual rows. Records without nested
          listings appear as a single offer when a price or seller is provided.
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Use the grid toolbar for column visibility, column filters, and CSV
          export. Select any row to inspect metadata and the original JSON.
          Search and filters apply to the active view; summary cards describe
          the whole file.
        </Typography>
        <Alert severity="warning" sx={{ mt: 3 }}>
          AbeBooks verification is pending. This dashboard displays existing
          data and does not start scrapers, validate live stock, or convert
          currencies.
        </Alert>
      </Drawer>
    </Box>
  );
}
