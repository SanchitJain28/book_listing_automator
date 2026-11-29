import { useCallback, useRef, useState } from "react";
import { Box, IconButton } from "@mui/material";
import { MenuRounded } from "@mui/icons-material";
import {
  ACCEPTED_FILE_TYPES,
  SIDEBAR_COLLAPSED,
  WORKSPACE_VIEWS,
} from "./constants/explorer";
import { useOutputExplorer } from "./hooks/useOutputExplorer";
import { useWorkspaceHash } from "./hooks/useWorkspaceHash";
import AppSidebar from "./components/layout/AppSidebar";
import FormatGuideDrawer from "./components/explorer/FormatGuideDrawer";
import OutputExplorerView from "./components/explorer/OutputExplorerView";
import RecordDrawer from "./components/explorer/RecordDrawer";
import ManualSearch from "./ManualSearch";
import ProjectFileDialog from "./ProjectFileDialog";
import VpsHub from "./components/vps-hub/VpsHub";
import VpsManager from "./components/vps-legacy/VpsManager";

export default function App() {
  const inputRef = useRef(null);
  const [workspaceView, setWorkspaceView] = useWorkspaceHash(
    WORKSPACE_VIEWS,
    "outputs",
  );
  const [mobileNav, setMobileNav] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [projectBrowserOpen, setProjectBrowserOpen] = useState(false);

  const handleFileOpened = useCallback(
    () => setWorkspaceView("outputs"),
    [setWorkspaceView],
  );
  const explorer = useOutputExplorer({ onFileOpened: handleFileOpened });

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
      }}
    >
      <AppSidebar
        mobileOpen={mobileNav}
        onCloseMobile={() => setMobileNav(false)}
        workspaceView={workspaceView}
        onSelectView={setWorkspaceView}
        onBrowseFiles={() => setProjectBrowserOpen(true)}
        recents={explorer.recents}
        activeFileId={explorer.file?.id}
        loading={explorer.loading}
        onOpenRecent={explorer.openRecent}
        onForgetRecent={explorer.forgetRecent}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <Box
        sx={{
          width: { xs: "100%", md: `calc(100% - ${SIDEBAR_COLLAPSED}px)` },
          ml: { md: `${SIDEBAR_COLLAPSED}px` },
          minWidth: 0,
        }}
      >
        <Box
          sx={{
            display: { xs: "flex", md: "none" },
            alignItems: "center",
            px: 2,
            pt: 1.5,
          }}
        >
          <IconButton
            aria-label="Open navigation"
            onClick={() => setMobileNav(true)}
          >
            <MenuRounded />
          </IconButton>
        </Box>

        <Box
          component="main"
          sx={{ p: { xs: 2, sm: 3, lg: 4 }, maxWidth: 1920, mx: "auto" }}
        >
          <Box
            component="input"
            ref={inputRef}
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            aria-label="Choose scraper output file"
            sx={{ display: "none" }}
            onChange={(event) => {
              explorer.importFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />

          {workspaceView === "vps-hub" ? (
            <VpsHub />
          ) : workspaceView === "vps" ? (
            <VpsManager />
          ) : workspaceView === "manual-search" ||
            workspaceView === "manual-search-stats" ? (
            <ManualSearch
              activeTab={
                workspaceView === "manual-search-stats" ? "stats" : "results"
              }
            />
          ) : (
            <OutputExplorerView
              explorer={explorer}
              onOpenBrowser={() => setProjectBrowserOpen(true)}
              onOpenHelp={() => setHelpOpen(true)}
            />
          )}
        </Box>
      </Box>

      <ProjectFileDialog
        open={projectBrowserOpen}
        onClose={() => setProjectBrowserOpen(false)}
        onOpen={explorer.openProjectFile}
        onUpload={() => inputRef.current?.click()}
        loading={explorer.loading}
      />
      <RecordDrawer
        key={explorer.selected?.id || "empty"}
        row={explorer.selected}
        onClose={() => explorer.setSelected(null)}
      />
      <FormatGuideDrawer open={helpOpen} onClose={() => setHelpOpen(false)} />
    </Box>
  );
}
