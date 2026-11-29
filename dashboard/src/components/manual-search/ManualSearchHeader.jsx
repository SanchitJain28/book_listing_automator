import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { TuneRounded } from "@mui/icons-material";
import { tokens } from "../../theme";
import ActionsMenu from "./ActionsMenu";
import { VPS_TAG_CHIP_SX } from "./styles";

export default function ManualSearchHeader({
  activeTab,
  activeFileVpsTag,
  fileMeta,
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
  return (
    <Stack
      direction={{ xs: "column", md: "row" }}
      justifyContent="space-between"
      alignItems={{ md: "center" }}
      spacing={2}
      sx={{ mb: 2.5 }}
    >
      <Box>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
          <Typography variant="overline" color="text.secondary">
            {activeTab === "stats" ? "Manual search · Stats" : "Manual search"}
          </Typography>
          <Chip label="Google links viewer" />
          {activeFileVpsTag && (
            <Chip size="small" label={activeFileVpsTag} sx={VPS_TAG_CHIP_SX} />
          )}
        </Stack>
        <Typography variant="h1">
          {activeTab === "stats"
            ? "Manual search stats."
            : "ISBN Google search results."}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {activeTab === "stats" ? (
            "Overview of ISBN hit rate, allowed vs blocked links, node breakdown, and top domains."
          ) : (
            <>
              Inspect bookstore links per ISBN (newest first), block unwanted
              domains straight into <code>urlFilter.js</code>, or export to CSV.
            </>
          )}
        </Typography>
      </Box>
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ flexShrink: 0 }}
      >
        <Button
          size="small"
          variant="outlined"
          startIcon={<TuneRounded fontSize="small" />}
          onClick={onOpenSource}
          sx={{
            height: 38,
            px: 1.5,
            maxWidth: 280,
            textTransform: "none",
            borderColor: tokens.outline,
            bgcolor: "background.paper",
            "&:hover": {
              borderColor: tokens.outlineHover,
              bgcolor: "action.hover",
            },
          }}
        >
          <Typography noWrap variant="body2" sx={{ fontWeight: 500 }}>
            {fileMeta ? fileMeta.name : "Select file / VPS"}
          </Typography>
        </Button>
        <ActionsMenu
          hasFile={hasFile}
          websitesCount={websitesCount}
          blockedCount={blockedCount}
          loading={loading}
          canExport={canExport}
          onOpenSource={onOpenSource}
          onOpenWebsites={onOpenWebsites}
          onOpenBlocked={onOpenBlocked}
          onRefresh={onRefresh}
          onExportCsv={onExportCsv}
          onBrowseFile={onBrowseFile}
        />
      </Stack>
    </Stack>
  );
}
