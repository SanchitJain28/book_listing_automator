import { useState } from "react";
import { Box } from "@mui/material";
import { SIDEBAR, SIDEBAR_COLLAPSED } from "../../constants/explorer";
import { tokens } from "../../theme";

export default function DesktopHoverSidebar({ renderContent }) {
  const [hovered, setHovered] = useState(false);

  return (
    <Box
      component="nav"
      aria-label="Workspace navigation"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      sx={{
        width: hovered ? SIDEBAR : SIDEBAR_COLLAPSED,
        flexShrink: 0,
        display: { xs: "none", md: "block" },
        borderRight: 1,
        borderColor: hovered ? tokens.outlineHover : "divider",
        bgcolor: "background.paper",
        position: "fixed",
        inset: "0 auto 0 0",
        zIndex: 1200,
        overflow: "hidden",
        transition:
          "width 160ms cubic-bezier(0.2, 0, 0, 1), box-shadow 160ms ease, border-color 160ms ease",
        boxShadow: hovered ? "8px 0 28px rgba(0, 0, 0, 0.45)" : "none",
      }}
    >
      {renderContent(!hovered)}
    </Box>
  );
}
