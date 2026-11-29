import {
  Avatar,
  Box,
  Button,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  BarChartRounded,
  CloseRounded,
  DescriptionOutlined,
  DnsOutlined,
  FolderOpenOutlined,
  GridViewRounded,
  HelpOutlineRounded,
  LibraryBooksOutlined,
  TravelExploreRounded,
} from "@mui/icons-material";
import { tokens } from "../../theme";

const NAV_ITEMS = [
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
];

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

export default function SidebarContent({
  collapsed = false,
  workspaceView,
  onSelectView,
  onBrowseFiles,
  recents,
  activeFileId,
  loading,
  onOpenRecent,
  onForgetRecent,
  onOpenHelp,
}) {
  return (
    <Stack
      sx={{
        height: "100%",
        px: collapsed ? 1 : 2,
        py: 2,
        overflowY: "auto",
        overflowX: "hidden",
      }}
    >
      <Stack
        direction="row"
        spacing={collapsed ? 0 : 1.5}
        alignItems="center"
        justifyContent={collapsed ? "center" : "flex-start"}
        sx={{ px: collapsed ? 0 : 1, py: 1.5, mb: 2, minHeight: 52 }}
      >
        <Avatar
          variant="rounded"
          sx={{ width: 36, height: 36, borderRadius: 1, flexShrink: 0 }}
        >
          <LibraryBooksOutlined fontSize="small" />
        </Avatar>
        {!collapsed && (
          <Box sx={{ minWidth: 0, whiteSpace: "nowrap" }}>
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
        )}
      </Stack>

      {!collapsed && (
        <Typography
          variant="overline"
          color="text.secondary"
          sx={{ px: 1.5, mb: 1, whiteSpace: "nowrap" }}
        >
          Workspace
        </Typography>
      )}
      <List
        disablePadding
        sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}
      >
        {NAV_ITEMS.map((item) => (
          <Box key={item.id}>
            <ListItemButton
              selected={workspaceView === item.id}
              onClick={() => onSelectView(item.id)}
              aria-label={item.label}
              sx={{
                ...navItemSx,
                px: collapsed ? 0 : 1.5,
                justifyContent: collapsed ? "center" : "flex-start",
                "& .MuiListItemIcon-root": {
                  minWidth: collapsed ? 0 : 32,
                  color: "text.secondary",
                  justifyContent: "center",
                },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              {!collapsed && (
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    variant: "body2",
                    fontWeight: 500,
                    noWrap: true,
                  }}
                />
              )}
            </ListItemButton>
            {item.id === "manual-search" && (
              <Box
                sx={
                  collapsed
                    ? { mt: 0.5 }
                    : {
                        ml: 2.5,
                        pl: 1,
                        mt: 0.5,
                        borderLeft: 1,
                        borderColor: "divider",
                      }
                }
              >
                <ListItemButton
                  selected={workspaceView === "manual-search-stats"}
                  onClick={() => onSelectView("manual-search-stats")}
                  aria-label="Stats"
                  sx={{
                    ...navItemSx,
                    py: collapsed ? 0.85 : 0.65,
                    px: collapsed ? 0 : 1.25,
                    justifyContent: collapsed ? "center" : "flex-start",
                    "& .MuiListItemIcon-root": {
                      minWidth: collapsed ? 0 : 26,
                      color: "text.secondary",
                      justifyContent: "center",
                    },
                  }}
                >
                  <ListItemIcon>
                    <BarChartRounded sx={{ fontSize: 16 }} />
                  </ListItemIcon>
                  {!collapsed && (
                    <ListItemText
                      primary="Stats"
                      primaryTypographyProps={{
                        variant: "body2",
                        fontSize: 13,
                        fontWeight: 500,
                        noWrap: true,
                      }}
                    />
                  )}
                </ListItemButton>
              </Box>
            )}
          </Box>
        ))}
      </List>

      {collapsed ? (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 1.5 }}>
          <IconButton
            size="small"
            aria-label="Browse project files"
            onClick={onBrowseFiles}
            sx={{ color: "text.secondary" }}
          >
            <FolderOpenOutlined fontSize="small" />
          </IconButton>
        </Box>
      ) : (
        <Button
          variant="text"
          size="small"
          startIcon={<FolderOpenOutlined fontSize="small" />}
          onClick={onBrowseFiles}
          sx={{
            mt: 1.5,
            justifyContent: "flex-start",
            color: "text.secondary",
            px: 1.5,
            whiteSpace: "nowrap",
          }}
        >
          Browse project files
        </Button>
      )}

      <Box sx={{ mt: 3, mb: 2, flex: 1, minHeight: 0 }}>
        {!collapsed && (
          <>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{ px: 1.5, whiteSpace: "nowrap" }}
            >
              Recent outputs
            </Typography>
            {recents.length ? (
              <List
                disablePadding
                aria-label="Recent outputs"
                sx={{
                  mt: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: 0.5,
                }}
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
                        selected={activeFileId === recent.id}
                        onClick={() => onOpenRecent(recent.id)}
                        aria-label={`Open recent output ${recent.name}`}
                        sx={{ minWidth: 0, px: 1.5, py: 0.75 }}
                      >
                        <ListItemIcon
                          sx={{
                            minWidth: 28,
                            color:
                              activeFileId === recent.id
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
                        onClick={() => onForgetRecent(recent.id)}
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
          </>
        )}
      </Box>

      <Divider />
      {collapsed ? (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 1.5 }}>
          <IconButton
            size="small"
            aria-label="Format guide"
            onClick={onOpenHelp}
            sx={{ color: "text.secondary" }}
          >
            <HelpOutlineRounded fontSize="small" />
          </IconButton>
        </Box>
      ) : (
        <Button
          variant="text"
          size="small"
          onClick={onOpenHelp}
          startIcon={<HelpOutlineRounded fontSize="small" />}
          sx={{
            mt: 1.5,
            justifyContent: "flex-start",
            color: "text.secondary",
            px: 1.5,
            whiteSpace: "nowrap",
          }}
        >
          Format guide
        </Button>
      )}
    </Stack>
  );
}
