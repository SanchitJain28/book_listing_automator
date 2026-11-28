import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Snackbar,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  AddRounded,
  BlockRounded,
  CheckCircleOutlineRounded,
  CloseRounded,
  CloudDownloadRounded,
  DownloadRounded,
  ErrorOutlineRounded,
  FilterAltOffRounded,
  FolderOpenOutlined,
  LanguageRounded,
  LinkRounded,
  MoreVertRounded,
  PauseRounded,
  PlayArrowRounded,
  RefreshRounded,
  SearchRounded,
  TerminalRounded,
  TravelExploreRounded,
} from "@mui/icons-material";
import { alpha } from "@mui/material/styles";
import { tokens } from "./theme";
import ProjectFileDialog from "./ProjectFileDialog";
import {
  buildManualSearchCsv,
  parseManualSearchContent,
} from "./lib/manualSearch";

const mono = {
  fontFamily: tokens.font.mono,
  fontSize: 13,
};
const SCAN_DIRS = ["output/google-links", "output/manual-search/test"];
const PAGE_SIZES = [50, 100, 200, 500];
const SELECT_MENU_PROPS = {
  disableScrollLock: true,
  transitionDuration: 100,
};

function extractVpsTagFromPath(filePath) {
  if (!filePath || typeof filePath !== "string") return null;
  const match = filePath.match(/\b(VPS-\d+)\b/i);
  return match ? match[1].toUpperCase() : null;
}

const ACADEMIC_OR_GOV_RE =
  /\.edu(?:\.[a-z]{2,3})?$|\.gov(?:\.[a-z]{2,3})?$|\.ac\.[a-z]{2,3}$/i;
const ACADEMIC_KEYWORDS_RE =
  /(?:university|universit|college|campusstore|campus-store|campusbook|campus-book|univstore|univbook|polytechnic|seminary|schoolstore|studentstore)/i;
const ACADEMIC_SUBDOMAIN_TOKEN_RE =
  /(?:^|[.-])(?:univ|uni|campus|college|university|academia|faculty)(?:[.-]|$)/i;

function createDomainBlockMatcher(blockedDomains, systemDomains) {
  const exactSet = new Set();
  const prefixes = [];
  for (const d of blockedDomains) {
    if (!d) continue;
    const lower = d.toLowerCase();
    if (lower.endsWith(".")) prefixes.push(lower);
    else exactSet.add(lower);
  }
  for (const d of systemDomains) {
    if (!d) continue;
    const lower = d.toLowerCase();
    if (lower.endsWith(".")) prefixes.push(lower);
    else exactSet.add(lower);
  }

  return function isBlocked(domain) {
    if (!domain) return false;
    const host = domain.toLowerCase().replace(/^www\./, "");
    if (
      ACADEMIC_OR_GOV_RE.test(host) ||
      ACADEMIC_KEYWORDS_RE.test(host) ||
      ACADEMIC_SUBDOMAIN_TOKEN_RE.test(host)
    ) {
      return true;
    }
    if (exactSet.has(host)) return true;
    let dot = host.indexOf(".");
    while (dot !== -1) {
      const parent = host.slice(dot + 1);
      if (exactSet.has(parent)) return true;
      dot = host.indexOf(".", dot + 1);
    }
    for (let i = 0; i < prefixes.length; i++) {
      if (host.includes(prefixes[i])) return true;
    }
    return false;
  };
}

function IconCopy() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z" />
    </svg>
  );
}

function IconBlock({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.902 7.902 0 0 1 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.902 7.902 0 0 1 20 12c0 4.42-3.58 8-8 8z" />
    </svg>
  );
}

function IconDelete() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM8 9h8v10H8V9zm7.5-5-1-1h-5l-1 1H5v2h14V4h-3.5z" />
    </svg>
  );
}

function IconExternal({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z" />
    </svg>
  );
}

function IconJson() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M4 7.25c0-1.79 1.46-3.25 3.25-3.25H9v2H7.25C6.56 6 6 6.56 6 7.25v2.5c0 1.04-.6 1.94-1.48 2.25.88.31 1.48 1.21 1.48 2.25v2.5c0 .69.56 1.25 1.25 1.25H9v2H7.25A3.25 3.25 0 0 1 4 16.75v-2.5c0-.69-.56-1.25-1.25-1.25H2v-2h.75C3.44 11 4 10.44 4 9.75v-2.5zm16 9.5c0 1.79-1.46 3.25-3.25 3.25H15v-2h1.75c.69 0 1.25-.56 1.25-1.25v-2.5c0-1.04.6-1.94 1.48-2.25-.88-.31-1.48-1.21-1.48-2.25v-2.5C18 6.56 17.44 6 16.75 6H15V4h1.75A3.25 3.25 0 0 1 20 7.25v2.5c0 .69.56 1.25 1.25 1.25H22v2h-.75c-.69 0-1.25.56-1.25 1.25v2.5z" />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm4.59-12.42L10 14.17l-2.59-2.58L6 13l4 4 8-8-1.41-1.42z" />
    </svg>
  );
}

function IconError() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M11 15h2v2h-2v-2zm0-8h2v6h-2V7zm.99-5C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z" />
    </svg>
  );
}

function IconLinkOff() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17 7h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1 0 1.43-.98 2.63-2.31 2.98l1.46 1.46C20.88 15.61 22 13.95 22 12c0-2.76-2.24-5-5-5zm-1 4h-2.19l2 2H16v-2zM2 4.27l3.11 3.11A4.991 4.991 0 0 0 2 12c0 2.76 2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1 0-1.59 1.21-2.9 2.76-3.07L8.73 11H8v2h2.73L13 15.27V17h1.73l4.01 4.01 1.41-1.41L3.41 2.86 2 4.27z" />
    </svg>
  );
}

function StatusBadge({ status, count, blockedCount = 0 }) {
  if (status === "Error") {
    return (
      <span className="ms-status ms-status-error">
        <IconError />
        Error / Blocked
      </span>
    );
  }
  if (count === 0) {
    return (
      <span className="ms-status ms-status-empty">
        <IconLinkOff />
        {blockedCount > 0 ? `0 links · ${blockedCount} blk` : "0 links"}
      </span>
    );
  }
  return (
    <span className="ms-status ms-status-ok">
      <IconCheck />
      {count} link{count === 1 ? "" : "s"}
      {blockedCount > 0 ? ` · ${blockedCount} blk` : ""}
    </span>
  );
}

const MetricCard = memo(function MetricCard({ label, value, caption, icon }) {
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
        sx={{
          mt: 1,
          fontVariantNumeric: "tabular-nums",
        }}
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
});

// Self-contained 3-dots menu: opening/closing NEVER re-renders the table
const ActionsMenu = memo(function ActionsMenu({
  hasFile,
  websitesCount,
  blockedCount,
  loading,
  canExport,
  onOpenWebsites,
  onOpenBlocked,
  onRefresh,
  onExportCsv,
  onBrowseFile,
}) {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  return (
    <Box sx={{ flexShrink: 0 }}>
      <Tooltip title="Actions">
        <IconButton
          aria-label="Actions menu"
          aria-controls={open ? "manual-search-actions-menu" : undefined}
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          onClick={(e) => setAnchorEl(e.currentTarget)}
          sx={{
            border: 1,
            borderColor: tokens.outline,
            bgcolor: "background.paper",
            "&:hover": {
              bgcolor: "action.hover",
              borderColor: tokens.outlineHover,
            },
          }}
        >
          <MoreVertRounded />
        </IconButton>
      </Tooltip>
      <Menu
        id="manual-search-actions-menu"
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        disableScrollLock
        transitionDuration={100}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{
          sx: {
            mt: 1,
            minWidth: 230,
          },
        }}
      >
        <MenuItem
          disabled={!hasFile}
          onClick={() => {
            setAnchorEl(null);
            onOpenWebsites();
          }}
        >
          <ListItemIcon>
            <LanguageRounded fontSize="small" />
          </ListItemIcon>
          <ListItemText>All websites</ListItemText>
          <Chip label={websitesCount} sx={{ ml: 1.5 }} />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            onOpenBlocked();
          }}
        >
          <ListItemIcon>
            <BlockRounded fontSize="small" sx={{ color: "error.main" }} />
          </ListItemIcon>
          <ListItemText sx={{ color: "error.main" }}>Blocked list</ListItemText>
          <Chip color="error" label={blockedCount} sx={{ ml: 1.5 }} />
        </MenuItem>
        <Divider sx={{ my: 0.5 }} />
        <MenuItem
          disabled={loading}
          onClick={() => {
            setAnchorEl(null);
            onRefresh();
          }}
        >
          <ListItemIcon>
            {loading ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <RefreshRounded fontSize="small" />
            )}
          </ListItemIcon>
          <ListItemText>Refresh</ListItemText>
        </MenuItem>
        <MenuItem
          disabled={!canExport}
          onClick={() => {
            setAnchorEl(null);
            onExportCsv();
          }}
        >
          <ListItemIcon>
            <DownloadRounded fontSize="small" />
          </ListItemIcon>
          <ListItemText>Export CSV</ListItemText>
        </MenuItem>
        <MenuItem
          disabled={loading}
          onClick={() => {
            setAnchorEl(null);
            onBrowseFile();
          }}
        >
          <ListItemIcon>
            <FolderOpenOutlined fontSize="small" />
          </ListItemIcon>
          <ListItemText>Browse file</ListItemText>
        </MenuItem>
      </Menu>
    </Box>
  );
});

const ManualSearchRow = memo(function ManualSearchRow({
  entry,
  domainFilter,
  blockedDomainSet,
  blockedBusy,
  onCopyIsbn,
  onSelectDomain,
  onBlockDomain,
  onUnblockDomain,
  onInspect,
}) {
  const visibleLinks =
    domainFilter === "all"
      ? entry.links
      : entry.links.filter((l) => l.domain === domainFilter);

  return (
    <tr>
      <td className="ms-col-idx">{entry.index}</td>
      <td>
        <div className="ms-isbn-cell">
          <span className="ms-isbn">{entry.isbn || "—"}</span>
          {entry.isbn && (
            <button
              type="button"
              className="ms-icon-btn ms-icon-sm"
              title="Copy ISBN"
              aria-label={`Copy ISBN ${entry.isbn}`}
              onClick={() => onCopyIsbn(entry.isbn)}
            >
              <IconCopy />
            </button>
          )}
        </div>
        {entry.vpsTag && (
          <span className="ms-row-vps-tag">{entry.vpsTag}</span>
        )}
      </td>
      <td>
        <StatusBadge
          status={entry.status}
          count={entry.allowedCount}
          blockedCount={entry.blockedCount}
        />
      </td>
      <td>
        {entry.error ? (
          <div className="ms-error-text" title={entry.error}>
            {entry.error}
          </div>
        ) : visibleLinks.length === 0 ? (
          <span className="ms-muted">
            No links
            {entry.hiddenCount > 0
              ? ` (${entry.hiddenCount} blocked hidden)`
              : ""}
          </span>
        ) : (
          <div className="ms-links-stack">
            {visibleLinks.map((link) => {
              const canUnblock =
                link.isBlocked && blockedDomainSet.has(link.domain);
              return (
                <div
                  key={link.url}
                  className={
                    link.isBlocked
                      ? "ms-link-row ms-link-row-blocked"
                      : "ms-link-row"
                  }
                >
                  <button
                    type="button"
                    className={
                      domainFilter === link.domain
                        ? "ms-domain-pill is-active"
                        : "ms-domain-pill"
                    }
                    title={`Filter by ${link.domain || "link"}`}
                    onClick={() => onSelectDomain(link.domain)}
                  >
                    {link.domain || "link"}
                  </button>
                  {link.isBlocked && (
                    <span className="ms-blocked-tag">Blocked</span>
                  )}
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ms-link"
                    title={
                      link.title ? `${link.title} — ${link.url}` : link.url
                    }
                  >
                    {link.title || link.url}
                  </a>
                  <span className="ms-row-action-slot">
                    {link.domain &&
                      (canUnblock ? (
                        <button
                          type="button"
                          className="ms-icon-btn ms-unblock"
                          disabled={blockedBusy}
                          title={`Unblock ${link.domain}`}
                          aria-label={`Unblock ${link.domain}`}
                          onClick={() => onUnblockDomain(link.domain)}
                        >
                          <IconDelete />
                        </button>
                      ) : !link.isBlocked ? (
                        <button
                          type="button"
                          className="ms-icon-btn ms-block"
                          disabled={blockedBusy}
                          title={`Block ${link.domain}`}
                          aria-label={`Block ${link.domain}`}
                          onClick={() => onBlockDomain(link.domain)}
                        >
                          <IconBlock size={14} />
                        </button>
                      ) : null)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </td>
      <td>
        <div className="ms-actions-cell">
          {entry.googleUrl && (
            <a
              className="ms-icon-btn"
              href={entry.googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Google SERP"
              aria-label="Open Google SERP"
            >
              <IconExternal size={15} />
            </a>
          )}
          <button
            type="button"
            className="ms-icon-btn"
            title="Inspect JSON"
            aria-label="Inspect JSON"
            onClick={() => onInspect(entry)}
          >
            <IconJson />
          </button>
        </div>
      </td>
    </tr>
  );
});

const TABLE_SX = {
  overflowX: "auto",
  "& table": {
    width: "100%",
    tableLayout: "fixed",
    borderCollapse: "collapse",
    fontSize: 13,
    fontVariantNumeric: "tabular-nums",
  },
  "& th, & td": {
    px: 2,
    py: 1.5,
    borderBottom: `1px solid ${tokens.divider}`,
    verticalAlign: "top",
    textAlign: "left",
    overflow: "hidden",
  },
  "& th": {
    height: 40,
    py: 1,
    bgcolor: tokens.paper,
    color: tokens.textSecondary,
    fontSize: 13,
    fontWeight: 500,
  },
  "& tbody tr": {
    contentVisibility: "auto",
    containIntrinsicSize: "auto 48px",
  },
  "& tbody tr:hover": { bgcolor: tokens.hover },
  "& .ms-col-idx": { color: tokens.textSecondary },
  "& .ms-isbn-cell": {
    display: "flex",
    alignItems: "center",
    gap: "4px",
  },
  "& .ms-isbn": {
    ...mono,
    color: tokens.text,
  },
  "& .ms-row-vps-tag": {
    display: "inline-block",
    marginTop: "4px",
    padding: "1px 6px",
    borderRadius: `${tokens.radius.sm}px`,
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: "0.03em",
    color: tokens.blueLight,
    bgcolor: alpha(tokens.blue, 0.14),
    border: `1px solid ${alpha(tokens.blue, 0.28)}`,
  },
  "& .ms-status": {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    height: 24,
    padding: "0 8px",
    borderRadius: `${tokens.radius.sm}px`,
    border: "1px solid",
    fontSize: 12,
    fontWeight: 500,
    whiteSpace: "nowrap",
  },
  "& .ms-status-ok": {
    color: tokens.success,
    borderColor: alpha(tokens.success, 0.28),
    bgcolor: alpha(tokens.success, 0.12),
  },
  "& .ms-status-empty": {
    color: tokens.textSecondary,
    borderColor: tokens.outline,
    bgcolor: "rgba(255,255,255,0.06)",
  },
  "& .ms-status-error": {
    color: tokens.error,
    borderColor: alpha(tokens.error, 0.28),
    bgcolor: alpha(tokens.error, 0.12),
  },
  "& .ms-error-text": {
    fontSize: 13,
    color: tokens.error,
    width: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .ms-muted": {
    fontSize: 13,
    color: tokens.textSecondary,
  },
  "& .ms-links-stack": {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    minWidth: 0,
    width: "100%",
  },
  "& .ms-link-row": {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: 0,
    width: "100%",
  },
  "& .ms-link-row-blocked": {
    opacity: 0.65,
  },
  "& .ms-domain-pill": {
    display: "inline-flex",
    alignItems: "center",
    height: 22,
    padding: "0 8px",
    borderRadius: `${tokens.radius.sm}px`,
    border: `1px solid ${tokens.outline}`,
    backgroundColor: "rgba(255,255,255,0.06)",
    color: tokens.textSecondary,
    fontSize: 12,
    fontWeight: 500,
    fontFamily: "inherit",
    lineHeight: 1,
    flexShrink: 0,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  "& .ms-domain-pill:hover": {
    borderColor: tokens.outlineHover,
    color: tokens.text,
  },
  "& .ms-domain-pill.is-active": {
    backgroundColor: alpha(tokens.blue, 0.12),
    borderColor: alpha(tokens.blue, 0.28),
    color: tokens.blue,
  },
  "& .ms-domain-pill:focus-visible": {
    outline: `2px solid ${tokens.blue}`,
    outlineOffset: 2,
  },
  "& .ms-blocked-tag": {
    display: "inline-flex",
    alignItems: "center",
    height: 22,
    padding: "0 8px",
    borderRadius: `${tokens.radius.sm}px`,
    border: `1px solid ${alpha(tokens.error, 0.28)}`,
    fontSize: 12,
    fontWeight: 500,
    flexShrink: 0,
    bgcolor: alpha(tokens.error, 0.12),
    color: tokens.error,
  },
  "& .ms-link": {
    color: tokens.text,
    fontSize: 13,
    textDecoration: "none",
    display: "block",
    minWidth: 0,
    flex: "1 1 0",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .ms-link:hover": {
    color: tokens.blueLight,
    textDecoration: "underline",
  },
  "& .ms-link:focus-visible": {
    outline: `2px solid ${tokens.blue}`,
    outlineOffset: 2,
    borderRadius: `${tokens.radius.sm}px`,
  },
  "& .ms-row-action-slot": {
    width: 24,
    flexShrink: 0,
    display: "flex",
    justifyContent: "flex-end",
  },
  "& .ms-actions-cell": {
    display: "flex",
    alignItems: "center",
    gap: "4px",
  },
  "& .ms-icon-btn": {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 28,
    height: 28,
    padding: 0,
    border: 0,
    borderRadius: `${tokens.radius.md}px`,
    background: "transparent",
    color: tokens.textSecondary,
    cursor: "pointer",
    textDecoration: "none",
    flexShrink: 0,
  },
  "& .ms-icon-btn.ms-icon-sm": {
    width: 22,
    height: 22,
  },
  "& .ms-icon-btn:hover": {
    background: tokens.hover,
    color: tokens.text,
  },
  "& .ms-icon-btn:focus-visible": {
    outline: `2px solid ${tokens.blue}`,
    outlineOffset: 2,
  },
  "& .ms-icon-btn.ms-block": {
    width: 24,
    height: 24,
    color: tokens.textSecondary,
  },
  "& .ms-icon-btn.ms-block:hover": {
    color: tokens.error,
    background: alpha(tokens.error, 0.12),
  },
  "& .ms-icon-btn.ms-unblock": {
    width: 24,
    height: 24,
    color: tokens.success,
  },
  "& .ms-icon-btn.ms-unblock:hover": {
    color: tokens.success,
    background: alpha(tokens.success, 0.12),
  },
  "& .ms-icon-btn:disabled": {
    opacity: 0.4,
    pointerEvents: "none",
  },
};

const ManualSearchTable = memo(function ManualSearchTable({
  entries,
  domainFilter,
  blockedDomainSet,
  blockedBusy,
  onCopyIsbn,
  onSelectDomain,
  onBlockDomain,
  onUnblockDomain,
  onInspect,
}) {
  return (
    <Box sx={TABLE_SX}>
      <table>
        <thead>
          <tr>
            <th style={{ width: 56 }}>#</th>
            <th style={{ width: 175 }}>ISBN</th>
            <th style={{ width: 135 }}>Status</th>
            <th>Extracted Links</th>
            <th style={{ width: 96 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <ManualSearchRow
              key={entry.id}
              entry={entry}
              domainFilter={domainFilter}
              blockedDomainSet={blockedDomainSet}
              blockedBusy={blockedBusy}
              onCopyIsbn={onCopyIsbn}
              onSelectDomain={onSelectDomain}
              onBlockDomain={onBlockDomain}
              onUnblockDomain={onUnblockDomain}
              onInspect={onInspect}
            />
          ))}
        </tbody>
      </table>
    </Box>
  );
});

const DRAWER_LIST_SX = {
  flex: 1,
  overflowY: "auto",
  pr: 0.5,
  "& .ms-dlist": {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  "& .ms-drow": {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    padding: "8px 12px",
    borderRadius: `${tokens.radius.md}px`,
    border: `1px solid ${tokens.divider}`,
    background: tokens.paper,
    contentVisibility: "auto",
    containIntrinsicSize: "auto 40px",
  },
  "& .ms-drow.is-selected": {
    background: alpha(tokens.blue, 0.1),
    borderColor: alpha(tokens.blue, 0.35),
  },
  "& .ms-drow.is-checked": {
    background: alpha(tokens.blue, 0.12),
    borderColor: alpha(tokens.blue, 0.45),
  },
  "& .ms-drow-left": {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: 0,
    flex: 1,
  },
  "& .ms-drow-right": {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexShrink: 0,
  },
  "& .ms-checkbox": {
    width: 16,
    height: 16,
    margin: 0,
    cursor: "pointer",
    accentColor: tokens.blue,
    flexShrink: 0,
  },
  "& .ms-checkbox:disabled": {
    opacity: 0.35,
    cursor: "default",
  },
  "& .ms-dname": {
    ...mono,
    color: tokens.text,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    cursor: "pointer",
    background: "none",
    border: 0,
    padding: 0,
    textAlign: "left",
    minWidth: 0,
  },
  "& .ms-dname:hover": {
    textDecoration: "underline",
    color: tokens.blueLight,
  },
  "& .ms-dname.is-muted": {
    color: tokens.textSecondary,
  },
  "& .ms-dcount": {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    height: 20,
    padding: "0 6px",
    borderRadius: `${tokens.radius.sm}px`,
    fontSize: 12,
    fontVariantNumeric: "tabular-nums",
    background: "rgba(255,255,255,0.06)",
    border: `1px solid ${tokens.outline}`,
    color: tokens.textSecondary,
    flexShrink: 0,
  },
  "& .ms-dext": {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 28,
    height: 28,
    borderRadius: `${tokens.radius.md}px`,
    color: tokens.textSecondary,
    textDecoration: "none",
    flexShrink: 0,
  },
  "& .ms-dext:hover": {
    background: tokens.hover,
    color: tokens.text,
  },
  "& .ms-dbtn": {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    height: 28,
    padding: "0 10px",
    borderRadius: `${tokens.radius.md}px`,
    border: "1px solid",
    background: "transparent",
    fontSize: 12,
    fontWeight: 500,
    fontFamily: "inherit",
    cursor: "pointer",
    flexShrink: 0,
  },
  "& .ms-dbtn:disabled": {
    opacity: 0.45,
    pointerEvents: "none",
  },
  "& .ms-dbtn-block": {
    color: tokens.error,
    borderColor: alpha(tokens.error, 0.35),
  },
  "& .ms-dbtn-block:hover": {
    borderColor: tokens.error,
    background: alpha(tokens.error, 0.12),
  },
  "& .ms-dbtn-unblock": {
    color: tokens.success,
    borderColor: alpha(tokens.success, 0.35),
  },
  "& .ms-dbtn-unblock:hover": {
    borderColor: tokens.success,
    background: alpha(tokens.success, 0.12),
  },
  "& .ms-dauto": {
    display: "inline-flex",
    alignItems: "center",
    height: 24,
    padding: "0 8px",
    borderRadius: `${tokens.radius.sm}px`,
    border: `1px solid ${alpha(tokens.error, 0.28)}`,
    fontSize: 12,
    fontWeight: 500,
    background: alpha(tokens.error, 0.12),
    color: tokens.error,
  },
};

const WebsiteRow = memo(function WebsiteRow({
  domain,
  count,
  isBlocked,
  canUnblock,
  isSelectedDomain,
  isChecked,
  blockedBusy,
  onToggle,
  onFilterDomain,
  onBlock,
  onUnblock,
}) {
  const isSelectable = !isBlocked || canUnblock;
  const rowClass = isChecked
    ? "ms-drow is-checked"
    : isSelectedDomain
      ? "ms-drow is-selected"
      : "ms-drow";

  return (
    <div className={rowClass}>
      <div className="ms-drow-left">
        <input
          type="checkbox"
          className="ms-checkbox"
          checked={isChecked}
          disabled={!isSelectable || blockedBusy}
          aria-label={`Select ${domain}`}
          onChange={(e) => onToggle(domain, Boolean(e.nativeEvent?.shiftKey))}
        />
        <button
          type="button"
          className={isBlocked ? "ms-dname is-muted" : "ms-dname"}
          title={`Filter table by ${domain}`}
          onClick={() => onFilterDomain(domain)}
        >
          {domain}
        </button>
        <span className="ms-dcount">{count}</span>
      </div>
      <div className="ms-drow-right">
        <a
          className="ms-dext"
          href={`https://${domain}`}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open https://${domain}`}
          aria-label={`Open https://${domain}`}
        >
          <IconExternal size={14} />
        </a>
        {canUnblock ? (
          <button
            type="button"
            className="ms-dbtn ms-dbtn-unblock"
            disabled={blockedBusy}
            onClick={() => onUnblock(domain)}
          >
            Unblock
          </button>
        ) : isBlocked ? (
          <span className="ms-dauto">Auto-blocked</span>
        ) : (
          <button
            type="button"
            className="ms-dbtn ms-dbtn-block"
            disabled={blockedBusy}
            onClick={() => onBlock(domain)}
          >
            <IconBlock size={13} />
            Block
          </button>
        )}
      </div>
    </div>
  );
});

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
  const [selectedSet, setSelectedSet] = useState(() => new Set());
  const lastCheckedRef = useRef(null);
  const selectAllInputRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setSelectedSet(new Set());
      lastCheckedRef.current = null;
    }
  }, [open]);

  const activeDomainByName = useMemo(
    () => new Map(activeDomains.map((d) => [d.domain, d])),
    [activeDomains],
  );

  // Prune selections that vanished after blocking or switching files
  const effectiveSelectedSet = useMemo(() => {
    if (selectedSet.size === 0) return selectedSet;
    let changed = false;
    const pruned = new Set();
    for (const d of selectedSet) {
      if (activeDomainByName.has(d)) pruned.add(d);
      else changed = true;
    }
    return changed ? pruned : selectedSet;
  }, [selectedSet, activeDomainByName]);

  const filterCounts = useMemo(() => {
    let unblocked = 0;
    let blocked = 0;
    let autoBlocked = 0;
    for (const d of activeDomains) {
      if (!d.isBlocked) unblocked++;
      else if (blockedDomainSet.has(d.domain)) blocked++;
      else autoBlocked++;
    }
    return {
      all: activeDomains.length,
      unblocked,
      blocked,
      autoBlocked,
    };
  }, [activeDomains, blockedDomainSet]);

  const filteredDomains = useMemo(() => {
    if (!open) return [];
    const needle = deferredSearch.trim().toLowerCase();
    const list = activeDomains.filter((d) => {
      if (statusFilter === "unblocked" && d.isBlocked) return false;
      if (
        statusFilter === "blocked" &&
        (!d.isBlocked || !blockedDomainSet.has(d.domain))
      )
        return false;
      if (
        statusFilter === "auto_blocked" &&
        (!d.isBlocked || blockedDomainSet.has(d.domain))
      )
        return false;
      if (needle && !d.domain.toLowerCase().includes(needle)) return false;
      return true;
    });
    if (sort === "alpha") {
      return [...list].sort((a, b) => a.domain.localeCompare(b.domain));
    }
    return list;
  }, [open, activeDomains, blockedDomainSet, statusFilter, deferredSearch, sort]);

  const visibleSelectable = useMemo(
    () =>
      filteredDomains.filter(
        (d) => !d.isBlocked || blockedDomainSet.has(d.domain),
      ),
    [filteredDomains, blockedDomainSet],
  );

  const visibleSelectableRef = useRef(visibleSelectable);
  visibleSelectableRef.current = visibleSelectable;
  const activeDomainByNameRef = useRef(activeDomainByName);
  activeDomainByNameRef.current = activeDomainByName;

  const visibleSelectedCount = useMemo(() => {
    if (effectiveSelectedSet.size === 0) return 0;
    let count = 0;
    for (const d of visibleSelectable) {
      if (effectiveSelectedSet.has(d.domain)) count++;
    }
    return count;
  }, [visibleSelectable, effectiveSelectedSet]);

  useEffect(() => {
    if (selectAllInputRef.current) {
      selectAllInputRef.current.indeterminate =
        visibleSelectedCount > 0 &&
        visibleSelectedCount < visibleSelectable.length;
    }
  }, [visibleSelectedCount, visibleSelectable.length]);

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

  // 100% stable toggle handler so unchecked rows skip re-render via memo
  const handleToggle = useCallback((domain, shiftKey) => {
    setSelectedSet((prev) => {
      const validMap = activeDomainByNameRef.current;
      const next = new Set();
      for (const d of prev) {
        if (validMap.has(d)) next.add(d);
      }
      const shouldSelect = !next.has(domain);

      if (shiftKey && lastCheckedRef.current) {
        const ordered = visibleSelectableRef.current;
        let fromIdx = -1;
        let toIdx = -1;
        for (let i = 0; i < ordered.length; i++) {
          if (ordered[i].domain === lastCheckedRef.current) fromIdx = i;
          if (ordered[i].domain === domain) toIdx = i;
        }
        if (fromIdx !== -1 && toIdx !== -1) {
          const [start, end] =
            fromIdx <= toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
          for (let i = start; i <= end; i++) {
            if (shouldSelect) next.add(ordered[i].domain);
            else next.delete(ordered[i].domain);
          }
          lastCheckedRef.current = domain;
          return next;
        }
      }

      if (shouldSelect) next.add(domain);
      else next.delete(domain);
      lastCheckedRef.current = domain;
      return next;
    });
  }, []);

  const handleToggleAllVisible = useCallback(() => {
    const visible = visibleSelectableRef.current;
    if (!visible.length) return;
    setSelectedSet((prev) => {
      const validMap = activeDomainByNameRef.current;
      const next = new Set();
      for (const d of prev) {
        if (validMap.has(d)) next.add(d);
      }
      const allSelected = visible.every((d) => next.has(d.domain));
      for (const item of visible) {
        if (allSelected) next.delete(item.domain);
        else next.add(item.domain);
      }
      return next;
    });
  }, []);

  const handleFilterAndClose = useCallback(
    (domain) => {
      onFilterDomain(domain);
      onClose();
    },
    [onFilterDomain, onClose],
  );

  const handleBulkBlock = async () => {
    await onBlockDomains(selectedBlockable);
    setSelectedSet((prev) => {
      const next = new Set(prev);
      for (const d of selectedBlockable) next.delete(d);
      return next;
    });
  };

  const handleBulkUnblock = async () => {
    await onUnblockDomains(selectedUnblockable);
    setSelectedSet((prev) => {
      const next = new Set(prev);
      for (const d of selectedUnblockable) next.delete(d);
      return next;
    });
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
                py: 1,
                borderRadius: 1,
                bgcolor: "background.paper",
                border: 1,
                borderColor: "divider",
              }}
            >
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
                    ? `${effectiveSelectedSet.size} selected`
                    : `Select all (${visibleSelectable.length})`}
                </Typography>
              </Stack>
              {effectiveSelectedSet.size > 0 && (
                <Button
                  size="small"
                  variant="text"
                  onClick={() => {
                    setSelectedSet(new Set());
                    lastCheckedRef.current = null;
                  }}
                  sx={{ color: "text.secondary" }}
                >
                  Clear
                </Button>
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
                    isChecked={effectiveSelectedSet.has(item.domain)}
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

          {effectiveSelectedSet.size > 0 && (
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

const BlockedRow = memo(function BlockedRow({
  domain,
  blockedBusy,
  onUnblock,
}) {
  return (
    <div className="ms-drow">
      <span className="ms-dname" style={{ cursor: "default" }}>
        {domain}
      </span>
      <button
        type="button"
        className="ms-dbtn ms-dbtn-unblock"
        disabled={blockedBusy}
        onClick={() => onUnblock(domain)}
      >
        Unblock
      </button>
    </div>
  );
});

const BlockedDrawer = memo(function BlockedDrawer({
  open,
  onClose,
  blockedDomains,
  systemDomains,
  blockedBusy,
  onBlockDomain,
  onUnblockDomain,
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [newBlockInput, setNewBlockInput] = useState("");

  const filtered = useMemo(() => {
    if (!open) return [];
    const needle = deferredSearch.trim().toLowerCase();
    if (!needle) return blockedDomains;
    return blockedDomains.filter((d) => d.toLowerCase().includes(needle));
  }, [open, blockedDomains, deferredSearch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const val = newBlockInput.trim();
    if (!val) return;
    const ok = await onBlockDomain(val);
    if (ok) setNewBlockInput("");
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
          width: { xs: "100%", sm: 480 },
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
                Blocked base URLs
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="h4">Blocked domains</Typography>
                <Chip label={blockedDomains.length} />
              </Stack>
            </Box>
            <IconButton aria-label="Close blocked domains" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ mb: 2, lineHeight: 1.6 }}
          >
            Changes save directly to{" "}
            <code>scrapers/google-links/urlFilter.js</code> and apply to all
            future scrapes immediately.
          </Typography>

          <Stack
            component="form"
            direction="row"
            spacing={1}
            onSubmit={handleSubmit}
            sx={{ mb: 2 }}
          >
            <TextField
              size="small"
              fullWidth
              placeholder="Paste URL or domain (e.g. exlibris.ch)…"
              value={newBlockInput}
              onChange={(e) => setNewBlockInput(e.target.value)}
              disabled={blockedBusy}
            />
            <Button
              type="submit"
              variant="contained"
              startIcon={<AddRounded />}
              disabled={blockedBusy || !newBlockInput.trim()}
              sx={{ flexShrink: 0 }}
            >
              Block
            </Button>
          </Stack>

          <TextField
            size="small"
            fullWidth
            placeholder="Search blocked list…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded sx={{ fontSize: 17 }} />
                </InputAdornment>
              ),
            }}
            sx={{ mb: 1.5 }}
          />

          <Box sx={DRAWER_LIST_SX}>
            {filtered.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ py: 4, textAlign: "center" }}
              >
                No blocked domains match "{search}".
              </Typography>
            ) : (
              <div className="ms-dlist">
                {filtered.map((domain) => (
                  <BlockedRow
                    key={domain}
                    domain={domain}
                    blockedBusy={blockedBusy}
                    onUnblock={onUnblockDomain}
                  />
                ))}
              </div>
            )}
          </Box>

          <Divider sx={{ my: 2 }} />
          <Box>
            <Typography variant="overline" color="text.secondary">
              Automatic Rules (Always Ignored)
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block", mt: 0.5, lineHeight: 1.6 }}
            >
              All <code>.edu</code>, <code>.gov</code>, <code>.ac.*</code>,
              college/university domains, and system hosts (
              {systemDomains.join(", ")}).
            </Typography>
          </Box>
        </>
      )}
    </Drawer>
  );
});

const VpsLogsDrawer = memo(function VpsLogsDrawer({
  open,
  onClose,
  serverId,
  serverName,
  vpsTag,
  syncingOutput,
  onSyncOutput,
}) {
  const [logs, setLogs] = useState("");
  const [logSource, setLogSource] = useState("");
  const [running, setRunning] = useState(false);
  const [latestOutput, setLatestOutput] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [logError, setLogError] = useState(null);
  const [live, setLive] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const preRef = useRef(null);
  const inFlightRef = useRef(false);

  const fetchLogs = useCallback(
    async (silent = false) => {
      if (!serverId || inFlightRef.current) return;
      inFlightRef.current = true;
      if (!silent) setFetching(true);
      try {
        const res = await fetch(
          `/api/manual-search/vps/logs?server=${encodeURIComponent(serverId)}&lines=300`,
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load VPS logs");
        setLogs(data.logs || "");
        setLogSource(data.logSource || "");
        setRunning(Boolean(data.running));
        setLatestOutput(data.latestOutput || null);
        setLogError(null);
        setLastUpdated(new Date().toISOString());
      } catch (err) {
        setLogError(err.message);
      } finally {
        inFlightRef.current = false;
        setFetching(false);
      }
    },
    [serverId],
  );

  useEffect(() => {
    if (!open || !serverId) return;
    fetchLogs(false);
    if (!live) return;
    const timer = setInterval(() => fetchLogs(true), 2500);
    return () => clearInterval(timer);
  }, [open, serverId, live, fetchLogs]);

  useEffect(() => {
    if (open && autoScroll && preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight;
    }
  }, [open, autoScroll, logs]);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      ModalProps={{ disableScrollLock: true }}
      transitionDuration={160}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 680 },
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
                Live google-links-isbn logs
              </Typography>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography variant="h4">{serverName || `VPS ${serverId}`}</Typography>
                <Chip
                  size="small"
                  label={vpsTag || `VPS-${serverId}`}
                  sx={{
                    bgcolor: alpha(tokens.blue, 0.14),
                    color: tokens.blueLight,
                    border: `1px solid ${alpha(tokens.blue, 0.35)}`,
                    fontWeight: 600,
                  }}
                />
                <Chip
                  size="small"
                  label={running ? "Running" : "Idle"}
                  sx={
                    running
                      ? {
                          bgcolor: alpha(tokens.success, 0.14),
                          color: tokens.success,
                          border: `1px solid ${alpha(tokens.success, 0.35)}`,
                        }
                      : {
                          bgcolor: "rgba(255,255,255,0.06)",
                          color: tokens.textSecondary,
                        }
                  }
                />
                {latestOutput && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${latestOutput.lineCount} ISBNs saved`}
                  />
                )}
              </Stack>
            </Box>
            <IconButton aria-label="Close live logs" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
            useFlexGap
            sx={{ mb: 1.5 }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <Button
                size="small"
                variant="outlined"
                startIcon={
                  live ? (
                    <PauseRounded fontSize="small" />
                  ) : (
                    <PlayArrowRounded fontSize="small" />
                  )
                }
                onClick={() => setLive((v) => !v)}
              >
                {live ? "Live (2.5s)" : "Paused"}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={
                  fetching ? (
                    <CircularProgress size={14} color="inherit" />
                  ) : (
                    <RefreshRounded fontSize="small" />
                  )
                }
                disabled={fetching}
                onClick={() => fetchLogs(false)}
              >
                Poll now
              </Button>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={autoScroll}
                    onChange={(e) => setAutoScroll(e.target.checked)}
                  />
                }
                label={
                  <Typography variant="caption" color="text.secondary">
                    Auto-scroll
                  </Typography>
                }
                sx={{ ml: 0.5 }}
              />
            </Stack>

            <Button
              size="small"
              variant="contained"
              startIcon={
                syncingOutput ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <CloudDownloadRounded fontSize="small" />
                )
              }
              disabled={syncingOutput}
              onClick={onSyncOutput}
            >
              Refresh {serverName || `VPS ${serverId}`} output
            </Button>
          </Stack>

          {logError && (
            <Alert
              severity="error"
              onClose={() => setLogError(null)}
              sx={{ mb: 1.5 }}
            >
              {logError}
            </Alert>
          )}

          <Box
            ref={preRef}
            component="pre"
            sx={{
              ...mono,
              fontSize: 12,
              m: 0,
              p: 2,
              bgcolor: "background.default",
              border: 1,
              borderColor: "divider",
              borderRadius: 1.5,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: 1.65,
              flex: 1,
              overflowY: "auto",
              color: "#d8dee9",
            }}
          >
            {logs
              ? logs
              : fetching
                ? `Connecting to ${serverName || `VPS ${serverId}`}…`
                : `No live logs found yet on ${serverName || `VPS ${serverId}`}.\n\nStart google-links-isbn.js on ${serverName || `VPS ${serverId}`} in tmux (writing to logs/google-links-${vpsTag || `VPS-${serverId}`}.log) to stream logs here.`}
          </Box>

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mt: 1.25 }}
          >
            <Typography variant="caption" color="text.secondary">
              Source: <code>{logSource || "none"}</code>
            </Typography>
            {lastUpdated && (
              <Typography variant="caption" color="text.secondary">
                Polled {new Date(lastUpdated).toLocaleTimeString()}
              </Typography>
            )}
          </Stack>
        </>
      )}
    </Drawer>
  );
});

const InspectDrawer = memo(function InspectDrawer({ entry, onClose }) {
  return (
    <Drawer
      anchor="right"
      open={!!entry}
      onClose={onClose}
      ModalProps={{ disableScrollLock: true }}
      transitionDuration={160}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 540 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
        },
      }}
    >
      {entry && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary">
                Raw record
              </Typography>
              <Typography variant="h4" sx={{ fontFamily: tokens.font.mono }}>
                {entry.isbn || `Row #${entry.index}`}
              </Typography>
            </Box>
            <IconButton aria-label="Close inspector" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>
          <Box
            component="pre"
            sx={{
              ...mono,
              m: 0,
              p: 2,
              bgcolor: "background.default",
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: "20px",
              flex: 1,
              overflowY: "auto",
            }}
          >
            {JSON.stringify(entry.raw, null, 2)}
          </Box>
        </>
      )}
    </Drawer>
  );
});

async function discoverOutputFiles() {
  const found = [];
  async function walk(dirPath, depth = 0) {
    if (depth > 3) return;
    try {
      const res = await fetch(
        `/api/project-files?path=${encodeURIComponent(dirPath)}`,
      );
      if (!res.ok) return;
      const data = await res.json();
      for (const item of data.items || []) {
        if (
          item.type === "file" &&
          /\.(?:json|jsonl|ndjson)$/i.test(item.name) &&
          !item.name.endsWith(".report.json") &&
          !item.name.endsWith(".state.json")
        ) {
          found.push(item);
        } else if (item.type === "folder" && depth < 3) {
          await walk(item.path, depth + 1);
        }
      }
    } catch {}
  }
  await Promise.all(SCAN_DIRS.map((dir) => walk(dir)));
  return found.sort(
    (a, b) => new Date(b.modifiedAt || 0) - new Date(a.modifiedAt || 0),
  );
}

export default function ManualSearch() {
  const [availableFiles, setAvailableFiles] = useState([]);
  const [selectedPath, setSelectedPath] = useState("");
  const [fileMeta, setFileMeta] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [loading, setLoading] = useState(false);
  const [discovering, setDiscovering] = useState(true);
  const [error, setError] = useState(null);
  const [browserOpen, setBrowserOpen] = useState(false);

  const [blockedDomains, setBlockedDomains] = useState([]);
  const [systemDomains, setSystemDomains] = useState([]);
  const [blockedBusy, setBlockedBusy] = useState(false);
  const [blockedDrawerOpen, setBlockedDrawerOpen] = useState(false);
  const [websitesDrawerOpen, setWebsitesDrawerOpen] = useState(false);
  const [hideBlocked, setHideBlocked] = useState(false);

  const [vpsServers, setVpsServers] = useState([]);
  const [selectedVpsId, setSelectedVpsId] = useState("6");
  const [vpsSyncing, setVpsSyncing] = useState(false);
  const [vpsLastSync, setVpsLastSync] = useState(null);
  const [vpsLogsOpen, setVpsLogsOpen] = useState(false);

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [statusFilter, setStatusFilter] = useState("all");
  const [domainFilter, setDomainFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [inspectEntry, setInspectEntry] = useState(null);
  const [toast, setToast] = useState(null);

  const domainFilterRef = useRef(domainFilter);
  domainFilterRef.current = domainFilter;
  const hideBlockedRef = useRef(hideBlocked);
  hideBlockedRef.current = hideBlocked;
  const selectedPathRef = useRef(selectedPath);
  selectedPathRef.current = selectedPath;

  const showToast = useCallback((message, undoDomains = null) => {
    const list = Array.isArray(undoDomains)
      ? undoDomains.filter(Boolean)
      : undoDomains
        ? [undoDomains]
        : null;
    setToast({ message, undoDomains: list && list.length ? list : null });
  }, []);

  const copyIsbn = useCallback(
    async (isbn) => {
      try {
        await navigator.clipboard.writeText(isbn);
        showToast(`Copied ISBN ${isbn}`);
      } catch {
        showToast("Could not access clipboard");
      }
    },
    [showToast],
  );

  const loadBlockedList = useCallback(async () => {
    try {
      const res = await fetch("/api/manual-search/blocked");
      if (!res.ok) return;
      const data = await res.json();
      setBlockedDomains(data.blockedDomains || []);
      setSystemDomains(data.systemDomains || []);
    } catch {}
  }, []);

  const blockDomain = useCallback(
    async (urlOrDomain) => {
      if (!urlOrDomain) return false;
      setBlockedBusy(true);
      try {
        const res = await fetch("/api/manual-search/blocked", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add", urlOrDomain }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not block domain");
        setBlockedDomains(data.blockedDomains || []);
        setSystemDomains(data.systemDomains || []);
        const currentFilter = domainFilterRef.current;
        if (
          hideBlockedRef.current &&
          currentFilter !== "all" &&
          data.domain &&
          (currentFilter === data.domain ||
            currentFilter.endsWith(`.${data.domain}`))
        ) {
          setDomainFilter("all");
          setPage(1);
        }
        showToast(
          data.alreadyBlocked
            ? `${data.domain} is already blocked`
            : `Blocked ${data.domain} in urlFilter.js`,
          data.alreadyBlocked ? null : data.domain,
        );
        return true;
      } catch (err) {
        setError(err.message);
        return false;
      } finally {
        setBlockedBusy(false);
      }
    },
    [showToast],
  );

  const unblockDomain = useCallback(
    async (domain) => {
      if (!domain) return;
      setBlockedBusy(true);
      try {
        const res = await fetch("/api/manual-search/blocked", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove", domain }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not unblock domain");
        setBlockedDomains(data.blockedDomains || []);
        setSystemDomains(data.systemDomains || []);
        showToast(`Unblocked ${data.domain}`);
      } catch (err) {
        setError(err.message);
      } finally {
        setBlockedBusy(false);
      }
    },
    [showToast],
  );

  const blockDomains = useCallback(
    async (domains) => {
      const list = [...new Set((domains || []).filter(Boolean))];
      if (!list.length) return;
      if (list.length === 1) return blockDomain(list[0]);
      setBlockedBusy(true);
      try {
        const res = await fetch("/api/manual-search/blocked", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add", domains: list }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not block domains");
        setBlockedDomains(data.blockedDomains || []);
        setSystemDomains(data.systemDomains || []);
        const added = data.added || [];
        const currentFilter = domainFilterRef.current;
        if (
          hideBlockedRef.current &&
          currentFilter !== "all" &&
          added.some(
            (d) => currentFilter === d || currentFilter.endsWith(`.${d}`),
          )
        ) {
          setDomainFilter("all");
          setPage(1);
        }
        showToast(
          added.length
            ? `Blocked ${added.length} website${added.length === 1 ? "" : "s"} in urlFilter.js`
            : "Selected websites are already blocked",
          added.length ? added : null,
        );
      } catch (err) {
        setError(err.message);
      } finally {
        setBlockedBusy(false);
      }
    },
    [blockDomain, showToast],
  );

  const unblockDomains = useCallback(
    async (domains) => {
      const list = [...new Set((domains || []).filter(Boolean))];
      if (!list.length) return;
      if (list.length === 1) return unblockDomain(list[0]);
      setBlockedBusy(true);
      try {
        const res = await fetch("/api/manual-search/blocked", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove", domains: list }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not unblock domains");
        setBlockedDomains(data.blockedDomains || []);
        setSystemDomains(data.systemDomains || []);
        const removed = data.removed || [];
        showToast(
          `Unblocked ${removed.length} website${removed.length === 1 ? "" : "s"}`,
        );
      } catch (err) {
        setError(err.message);
      } finally {
        setBlockedBusy(false);
      }
    },
    [unblockDomain, showToast],
  );

  const loadFile = useCallback(async (filePath) => {
    if (!filePath) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/project-file?path=${encodeURIComponent(filePath)}`,
      );
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to load file");
      const data = parseManualSearchContent(result.content);
      setParsed(data);
      setFileMeta({
        name: result.name,
        projectPath: result.projectPath,
        size: result.size,
        loadedAt: new Date().toISOString(),
      });
      setSelectedPath(result.projectPath);
      setPage(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshDiscovery = useCallback(
    async (autoOpenLatest = false) => {
      setDiscovering(true);
      try {
        const files = await discoverOutputFiles();
        setAvailableFiles(files);
        if (autoOpenLatest && files.length > 0) {
          await loadFile(files[0].path);
        }
      } finally {
        setDiscovering(false);
      }
    },
    [loadFile],
  );

  const loadVpsServers = useCallback(async () => {
    try {
      const res = await fetch("/api/manual-search/vps/servers");
      if (!res.ok) return;
      const data = await res.json();
      const list = data.servers || [];
      setVpsServers(list);
      if (list.length > 0 && !list.some((s) => s.id === "6")) {
        setSelectedVpsId(list[0].id);
      }
    } catch {}
  }, []);

  const syncVpsOutput = useCallback(
    async (serverId) => {
      const targetId = String(serverId || selectedVpsId || "6");
      setVpsSyncing(true);
      setError(null);
      try {
        const res = await fetch("/api/manual-search/vps/sync-output", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ server: targetId }),
        });
        const data = await res.json();
        if (!res.ok)
          throw new Error(data.error || `Failed to sync VPS ${targetId} output`);
        const parsedData = parseManualSearchContent(data.content || "");
        setParsed(parsedData);
        setFileMeta({
          name: data.name,
          projectPath: data.localPath,
          size: data.size,
          loadedAt: data.syncedAt,
          vpsTag: data.tag,
          remotePath: data.remotePath,
        });
        setSelectedPath(data.localPath);
        setVpsLastSync({
          server: data.server,
          tag: data.tag,
          lineCount: data.lineCount,
          syncedAt: data.syncedAt,
          localPath: data.localPath,
        });
        setPage(1);
        discoverOutputFiles()
          .then((files) => setAvailableFiles(files))
          .catch(() => {});
        showToast(
          `Refreshed ${data.tag} output (${parsedData.summary.totalIsbns.toLocaleString()} ISBNs)`,
        );
      } catch (err) {
        setError(err.message);
      } finally {
        setVpsSyncing(false);
      }
    },
    [selectedVpsId, showToast],
  );

  useEffect(() => {
    loadBlockedList();
    loadVpsServers();
    refreshDiscovery(true);
  }, [loadBlockedList, loadVpsServers, refreshDiscovery]);

  const blockedDomainSet = useMemo(
    () => new Set(blockedDomains),
    [blockedDomains],
  );

  const isDomainBlocked = useMemo(
    () => createDomainBlockMatcher(blockedDomains, systemDomains),
    [blockedDomains, systemDomains],
  );

  // LIFO / LIFS order: most recent (last-in) ISBN appears first at the top
  const processedEntries = useMemo(() => {
    if (!parsed) return [];
    const list = parsed.entries.map((entry) => {
      const decorated = entry.links.map((link) => ({
        ...link,
        isBlocked: isDomainBlocked(link.domain),
      }));
      const activeLinks = hideBlocked
        ? decorated.filter((l) => !l.isBlocked)
        : decorated;
      const hiddenCount = decorated.length - activeLinks.length;
      const blockedCount = decorated.filter((l) => l.isBlocked).length;
      const allowedCount = decorated.length - blockedCount;
      const effectiveStatus = entry.error
        ? "Error"
        : allowedCount > 0
          ? "With links"
          : "No links";
      return {
        ...entry,
        links: activeLinks,
        linkCount: activeLinks.length,
        allowedCount,
        blockedCount,
        hiddenCount,
        status: effectiveStatus,
      };
    });
    return list.reverse();
  }, [parsed, isDomainBlocked, hideBlocked]);

  const activeDomains = useMemo(() => {
    const counts = new Map();
    const blockedFlags = new Map();
    for (const entry of processedEntries) {
      for (const link of entry.links) {
        if (link.domain) {
          counts.set(link.domain, (counts.get(link.domain) || 0) + 1);
          if (link.isBlocked) blockedFlags.set(link.domain, true);
        }
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([domain, count]) => ({
        domain,
        count,
        isBlocked: Boolean(blockedFlags.get(domain) || isDomainBlocked(domain)),
      }));
  }, [processedEntries, isDomainBlocked]);

  const summary = useMemo(() => {
    if (!parsed) return null;
    let withLinks = 0;
    let noLinks = 0;
    let errorCount = 0;
    let totalLinks = 0;
    let blockedLinks = 0;
    let hiddenLinks = 0;
    for (const entry of processedEntries) {
      totalLinks += entry.allowedCount;
      blockedLinks += entry.blockedCount;
      hiddenLinks += entry.hiddenCount;
      if (entry.status === "Error") errorCount++;
      else if (entry.allowedCount > 0) withLinks++;
      else noLinks++;
    }
    const totalIsbns = processedEntries.length;
    return {
      totalIsbns,
      withLinks,
      noLinks,
      errorCount,
      totalLinks,
      blockedLinks,
      hiddenLinks,
      avgLinks: totalIsbns ? Number((totalLinks / totalIsbns).toFixed(1)) : 0,
      hitRate: totalIsbns ? Math.round((withLinks / totalIsbns) * 100) : 0,
    };
  }, [parsed, processedEntries]);

  const filteredEntries = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return processedEntries.filter((entry) => {
      if (statusFilter !== "all" && entry.status !== statusFilter) return false;
      if (
        domainFilter !== "all" &&
        !entry.links.some((l) => l.domain === domainFilter)
      )
        return false;
      if (!needle) return true;
      if (entry.isbn.toLowerCase().includes(needle)) return true;
      if (entry.error?.toLowerCase().includes(needle)) return true;
      return entry.links.some(
        (l) =>
          l.url.toLowerCase().includes(needle) ||
          l.domain.toLowerCase().includes(needle) ||
          (l.title && l.title.toLowerCase().includes(needle)),
      );
    });
  }, [processedEntries, deferredQuery, statusFilter, domainFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageEntries = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredEntries.slice(start, start + pageSize);
  }, [filteredEntries, safePage, pageSize]);

  const handleSelectDomain = useCallback((domain) => {
    setDomainFilter(domain);
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setQuery("");
    setStatusFilter("all");
    setDomainFilter("all");
    setPage(1);
  }, []);

  const filteredEntriesRef = useRef(filteredEntries);
  filteredEntriesRef.current = filteredEntries;
  const fileMetaRef = useRef(fileMeta);
  fileMetaRef.current = fileMeta;

  const handleExportCsv = useCallback(() => {
    const rows = filteredEntriesRef.current;
    if (!rows.length) return;
    const csv = buildManualSearchCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(fileMetaRef.current?.name || "manual-search").replace(/\.[^.]+$/, "")}-links.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} ISBN rows to CSV`);
  }, [showToast]);

  const handleRefresh = useCallback(() => {
    loadBlockedList();
    if (selectedPathRef.current) loadFile(selectedPathRef.current);
    else refreshDiscovery(true);
  }, [loadBlockedList, loadFile, refreshDiscovery]);

  const handleOpenWebsites = useCallback(() => setWebsitesDrawerOpen(true), []);
  const handleCloseWebsites = useCallback(
    () => setWebsitesDrawerOpen(false),
    [],
  );
  const handleOpenBlocked = useCallback(() => setBlockedDrawerOpen(true), []);
  const handleCloseBlocked = useCallback(() => setBlockedDrawerOpen(false), []);
  const handleOpenBrowser = useCallback(() => setBrowserOpen(true), []);
  const handleCloseInspect = useCallback(() => setInspectEntry(null), []);
  const handleOpenVpsLogs = useCallback(() => setVpsLogsOpen(true), []);
  const handleCloseVpsLogs = useCallback(() => setVpsLogsOpen(false), []);

  const selectedVps = useMemo(
    () =>
      vpsServers.find((s) => s.id === selectedVpsId) || {
        id: selectedVpsId,
        name: `VPS ${selectedVpsId}`,
        tag: `VPS-${selectedVpsId}`,
      },
    [vpsServers, selectedVpsId],
  );

  const activeFileVpsTag = useMemo(() => {
    if (fileMeta?.vpsTag) return fileMeta.vpsTag;
    if (parsed?.vpsTags?.length) return parsed.vpsTags.join(", ");
    return extractVpsTagFromPath(fileMeta?.projectPath || selectedPath);
  }, [fileMeta, parsed, selectedPath]);

  const paginationBar = parsed && filteredEntries.length > 0 && (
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
        {Math.min(safePage * pageSize, filteredEntries.length)} of{" "}
        {filteredEntries.length.toLocaleString()} ISBNs (newest first)
      </Typography>
      <Pagination
        count={pageCount}
        page={safePage}
        onChange={(_, value) => setPage(value)}
        size="small"
        shape="rounded"
      />
    </Stack>
  );

  return (
    <Box>
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ md: "center" }}
        spacing={2}
        sx={{ mb: 4 }}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="overline" color="text.secondary">
              Manual search
            </Typography>
            <Chip label="Google links viewer" />
          </Stack>
          <Typography variant="h1">ISBN Google search results.</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Inspect bookstore links per ISBN (newest first), block unwanted
            domains straight into <code>urlFilter.js</code>, or export to CSV.
          </Typography>
        </Box>
        <ActionsMenu
          hasFile={!!parsed}
          websitesCount={activeDomains.length}
          blockedCount={blockedDomains.length}
          loading={loading}
          canExport={filteredEntries.length > 0}
          onOpenWebsites={handleOpenWebsites}
          onOpenBlocked={handleOpenBlocked}
          onRefresh={handleRefresh}
          onExportCsv={handleExportCsv}
          onBrowseFile={handleOpenBrowser}
        />
      </Stack>

      <Paper
        variant="outlined"
        sx={{ p: 2, mb: 3, bgcolor: "background.paper" }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ sm: "center" }}
        >
          <FormControl
            size="small"
            sx={{ minWidth: { xs: "100%", sm: 360 }, flex: 1 }}
          >
            <InputLabel>Manual search output file</InputLabel>
            <Select
              label="Manual search output file"
              MenuProps={SELECT_MENU_PROPS}
              value={
                availableFiles.some((f) => f.path === selectedPath)
                  ? selectedPath
                  : ""
              }
              onChange={(e) => loadFile(e.target.value)}
              disabled={discovering && !availableFiles.length}
            >
              {availableFiles.map((item) => {
                const fileVpsTag = extractVpsTagFromPath(item.path);
                return (
                  <MenuItem key={item.path} value={item.path}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={2}
                      sx={{ width: "100%" }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        {fileVpsTag && (
                          <Chip
                            size="small"
                            label={fileVpsTag}
                            sx={{
                              height: 18,
                              fontSize: 11,
                              fontWeight: 600,
                              bgcolor: alpha(tokens.blue, 0.14),
                              color: tokens.blueLight,
                            }}
                          />
                        )}
                        <Typography sx={{ fontSize: "0.82rem" }}>
                          {item.path}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {(item.size / 1024).toFixed(1)} KB
                      </Typography>
                    </Stack>
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>
          {fileMeta && (
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ flexShrink: 0 }}
            >
              {activeFileVpsTag && (
                <Chip
                  size="small"
                  label={activeFileVpsTag}
                  sx={{
                    bgcolor: alpha(tokens.blue, 0.14),
                    color: tokens.blueLight,
                    border: `1px solid ${alpha(tokens.blue, 0.35)}`,
                    fontWeight: 600,
                  }}
                />
              )}
              <Chip
                size="small"
                variant="outlined"
                label={`${(fileMeta.size / 1024).toLocaleString("en-US", { maximumFractionDigits: 1 })} KB`}
              />
              <Typography variant="caption" color="text.secondary">
                Updated {new Date(fileMeta.loadedAt).toLocaleTimeString()}
              </Typography>
            </Stack>
          )}
        </Stack>

        <Divider sx={{ my: 1.5 }} />

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.25}
          alignItems={{ sm: "center" }}
          justifyContent="space-between"
        >
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>VPS</InputLabel>
              <Select
                label="VPS"
                MenuProps={SELECT_MENU_PROPS}
                value={selectedVpsId}
                onChange={(e) => setSelectedVpsId(e.target.value)}
              >
                {(vpsServers.length
                  ? vpsServers
                  : [{ id: "6", name: "VPS 6", tag: "VPS-6" }]
                ).map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button
              size="small"
              variant="contained"
              startIcon={
                vpsSyncing ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <CloudDownloadRounded fontSize="small" />
                )
              }
              disabled={vpsSyncing}
              onClick={() => syncVpsOutput(selectedVpsId)}
            >
              Refresh {selectedVps.name} output
            </Button>

            <Button
              size="small"
              variant="outlined"
              startIcon={<TerminalRounded fontSize="small" />}
              onClick={handleOpenVpsLogs}
            >
              Live logs ({selectedVps.tag})
            </Button>
          </Stack>

          {vpsLastSync && (
            <Typography variant="caption" color="text.secondary">
              Synced <strong>{vpsLastSync.tag}</strong> ·{" "}
              {vpsLastSync.lineCount.toLocaleString()} rows at{" "}
              {new Date(vpsLastSync.syncedAt).toLocaleTimeString()}
            </Typography>
          )}
        </Stack>
      </Paper>

      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2.5 }}>
          {error}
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
          mb: 3,
        }}
      >
        <MetricCard
          label="Total ISBNs"
          value={summary ? summary.totalIsbns.toLocaleString() : "—"}
          caption={fileMeta ? fileMeta.name : "Select an output file"}
          icon={<TravelExploreRounded fontSize="small" />}
        />
        <MetricCard
          label="ISBNs with links"
          value={summary ? summary.withLinks.toLocaleString() : "—"}
          caption={
            summary ? `${summary.hitRate}% hit rate` : "Non-empty results"
          }
          icon={<CheckCircleOutlineRounded fontSize="small" />}
        />
        <MetricCard
          label="Allowed links"
          value={summary ? summary.totalLinks.toLocaleString() : "—"}
          caption={
            summary
              ? `Avg ${summary.avgLinks}/ISBN · ${activeDomains.length} domains${summary.blockedLinks ? ` · ${summary.blockedLinks} blocked${summary.hiddenLinks ? " hidden" : " shown"}` : ""}`
              : "Cleaned unique links"
          }
          icon={<LinkRounded fontSize="small" />}
        />
        <MetricCard
          label="No links / Errors"
          value={
            summary
              ? (summary.noLinks + summary.errorCount).toLocaleString()
              : "—"
          }
          caption={
            summary
              ? `${summary.noLinks} empty · ${summary.errorCount} errors/CAPTCHA`
              : "Items to review"
          }
          icon={<ErrorOutlineRounded fontSize="small" />}
        />
      </Box>

      <Paper
        variant="outlined"
        sx={{ overflow: "hidden", bgcolor: "background.paper" }}
      >
        {parsed && (
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            sx={{ p: 2, flexWrap: "wrap", rowGap: 1.5 }}
          >
            <TextField
              size="small"
              placeholder="Search ISBN, book title, URL, or domain…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 18 }} />
                  </InputAdornment>
                ),
              }}
              sx={{ flex: 1, minWidth: 220 }}
            />
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                MenuProps={SELECT_MENU_PROPS}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <MenuItem value="all">All statuses</MenuItem>
                <MenuItem value="With links">With links</MenuItem>
                <MenuItem value="No links">No links</MenuItem>
                <MenuItem value="Error">Errors</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 195 }}>
              <InputLabel>Domain</InputLabel>
              <Select
                label="Domain"
                MenuProps={SELECT_MENU_PROPS}
                value={
                  domainFilter === "all" ||
                  activeDomains.some((d) => d.domain === domainFilter)
                    ? domainFilter
                    : "all"
                }
                onChange={(e) => {
                  setDomainFilter(e.target.value);
                  setPage(1);
                }}
              >
                <MenuItem value="all">
                  All domains ({activeDomains.length})
                </MenuItem>
                {activeDomains.map((d) => (
                  <MenuItem key={d.domain} value={d.domain}>
                    {d.domain} ({d.count})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 100 }}>
              <InputLabel>Per page</InputLabel>
              <Select
                label="Per page"
                MenuProps={SELECT_MENU_PROPS}
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {PAGE_SIZES.map((sz) => (
                  <MenuItem key={sz} value={sz}>
                    {sz}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={hideBlocked}
                  onChange={(e) => {
                    setHideBlocked(e.target.checked);
                    setPage(1);
                  }}
                />
              }
              label={
                <Typography variant="caption" color="text.secondary">
                  Hide blocked
                </Typography>
              }
              sx={{ ml: 0.5 }}
            />
            <Tooltip title="Reset filters">
              <IconButton aria-label="Reset filters" onClick={resetFilters}>
                <FilterAltOffRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        )}

        {paginationBar && (
          <>
            <Divider />
            {paginationBar}
          </>
        )}

        <Divider />

        {loading && !parsed ? (
          <Stack alignItems="center" justifyContent="center" sx={{ py: 8 }}>
            <CircularProgress size={28} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              Loading output file…
            </Typography>
          </Stack>
        ) : !parsed ? (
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
              onClick={handleOpenBrowser}
            >
              Browse project files
            </Button>
          </Stack>
        ) : filteredEntries.length === 0 ? (
          <Stack alignItems="center" textAlign="center" sx={{ px: 3, py: 7 }}>
            <Typography variant="body1" sx={{ mb: 1 }}>
              No ISBN records match your filters.
            </Typography>
            <Button size="small" variant="outlined" onClick={resetFilters}>
              Clear filters
            </Button>
          </Stack>
        ) : (
          <ManualSearchTable
            entries={pageEntries}
            domainFilter={domainFilter}
            blockedDomainSet={blockedDomainSet}
            blockedBusy={blockedBusy}
            onCopyIsbn={copyIsbn}
            onSelectDomain={handleSelectDomain}
            onBlockDomain={blockDomain}
            onUnblockDomain={unblockDomain}
            onInspect={setInspectEntry}
          />
        )}

        {paginationBar && (
          <>
            <Divider />
            {paginationBar}
          </>
        )}
      </Paper>

      <ProjectFileDialog
        open={browserOpen}
        onClose={() => setBrowserOpen(false)}
        onOpen={async (item) => {
          await loadFile(item.path);
          setBrowserOpen(false);
        }}
        loading={loading}
      />

      <WebsitesDrawer
        open={websitesDrawerOpen}
        onClose={handleCloseWebsites}
        activeDomains={activeDomains}
        blockedDomainSet={blockedDomainSet}
        domainFilter={domainFilter}
        blockedBusy={blockedBusy}
        onFilterDomain={handleSelectDomain}
        onBlockDomain={blockDomain}
        onUnblockDomain={unblockDomain}
        onBlockDomains={blockDomains}
        onUnblockDomains={unblockDomains}
      />

      <BlockedDrawer
        open={blockedDrawerOpen}
        onClose={handleCloseBlocked}
        blockedDomains={blockedDomains}
        systemDomains={systemDomains}
        blockedBusy={blockedBusy}
        onBlockDomain={blockDomain}
        onUnblockDomain={unblockDomain}
      />

      <VpsLogsDrawer
        open={vpsLogsOpen}
        onClose={handleCloseVpsLogs}
        serverId={selectedVps.id}
        serverName={selectedVps.name}
        vpsTag={selectedVps.tag}
        syncingOutput={vpsSyncing}
        onSyncOutput={() => syncVpsOutput(selectedVps.id)}
      />

      <InspectDrawer entry={inspectEntry} onClose={handleCloseInspect} />

      <Snackbar
        open={!!toast}
        autoHideDuration={toast?.undoDomains ? 5000 : 2200}
        onClose={() => setToast(null)}
        message={toast?.message}
        action={
          toast?.undoDomains ? (
            <Button
              size="small"
              onClick={() => {
                const domainsToRestore = toast.undoDomains;
                setToast(null);
                unblockDomains(domainsToRestore);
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
