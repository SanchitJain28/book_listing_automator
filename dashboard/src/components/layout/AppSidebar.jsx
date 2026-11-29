import { Drawer } from "@mui/material";
import { SIDEBAR } from "../../constants/explorer";
import DesktopHoverSidebar from "./DesktopHoverSidebar";
import SidebarContent from "./SidebarContent";

export default function AppSidebar({
  mobileOpen,
  onCloseMobile,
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
  const renderSidebar = (collapsed) => (
    <SidebarContent
      collapsed={collapsed}
      workspaceView={workspaceView}
      onSelectView={(id) => {
        onSelectView(id);
        onCloseMobile();
      }}
      onBrowseFiles={() => {
        onCloseMobile();
        onBrowseFiles();
      }}
      recents={recents}
      activeFileId={activeFileId}
      loading={loading}
      onOpenRecent={(id) => {
        onCloseMobile();
        onOpenRecent(id);
      }}
      onForgetRecent={onForgetRecent}
      onOpenHelp={() => {
        onOpenHelp();
        onCloseMobile();
      }}
    />
  );

  return (
    <>
      <DesktopHoverSidebar renderContent={renderSidebar} />
      <Drawer
        open={mobileOpen}
        onClose={onCloseMobile}
        PaperProps={{
          sx: {
            width: SIDEBAR,
            bgcolor: "background.paper",
            borderRight: 1,
            borderColor: "divider",
          },
        }}
      >
        {renderSidebar(false)}
      </Drawer>
    </>
  );
}
