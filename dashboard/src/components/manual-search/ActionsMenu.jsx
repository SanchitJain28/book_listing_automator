import { memo, useState } from "react";
import {
  Box,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
} from "@mui/material";
import {
  BlockRounded,
  DownloadRounded,
  FolderOpenOutlined,
  LanguageRounded,
  MoreVertRounded,
  RefreshRounded,
  TuneRounded,
} from "@mui/icons-material";
import { tokens } from "../../theme";

// Self-contained 3-dots menu: opening/closing NEVER re-renders the table
const ActionsMenu = memo(function ActionsMenu({
  hasFile,
  websitesCount,
  blockedCount,
  loading,
  canExport,
  onOpenSource,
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
          onClick={() => {
            setAnchorEl(null);
            onOpenSource();
          }}
        >
          <ListItemIcon>
            <TuneRounded fontSize="small" />
          </ListItemIcon>
          <ListItemText>File & VPS sync</ListItemText>
        </MenuItem>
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

export default ActionsMenu;
