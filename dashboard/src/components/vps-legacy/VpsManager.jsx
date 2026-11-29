import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useVpsManager } from "../../hooks/useVpsManager";
import VpsLogs, { VpsActivity } from "./VpsLogs";
import VpsManagerDialogs from "./VpsManagerDialogs";
import VpsRecentCards from "./VpsRecentCards";
import VpsServerSheet from "./VpsServerSheet";

export default function VpsManager() {
  const manager = useVpsManager();

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ sm: "center" }}
        spacing={2}
      >
        <Box>
          <Typography variant="overline" color="text.secondary">
            Remote workspace
          </Typography>
          <Typography variant="h1" sx={{ mt: 0.5 }}>
            VPS management
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Open a server to inspect scraper jobs and processes.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          onClick={manager.chooseServer}
          disabled={manager.busy || !manager.servers.length}
          sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}
        >
          Choose VPS
        </Button>
      </Stack>

      <VpsRecentCards
        workspace={manager.workspace}
        servers={manager.servers}
        selected={manager.sheetOpen ? manager.server : null}
        disabled={manager.busy}
        onOpen={manager.openServer}
      />

      {!manager.sheetOpen && manager.error && (
        <Alert severity="error">{manager.error}</Alert>
      )}

      <VpsServerSheet
        open={manager.sheetOpen}
        onClose={manager.closeSheet}
        server={manager.server}
        status={manager.status}
        busy={manager.busy}
        error={manager.error}
        message={manager.message}
        connection={manager.connection}
        streamState={manager.workspace.streamState}
        showProcesses={manager.showProcesses}
        onToggleProcesses={() => manager.setShowProcesses((value) => !value)}
        onOpenSetup={() => manager.setSetupOpen(true)}
        onRefresh={manager.refresh}
        onChooseServer={manager.chooseServer}
        onOpenSync={() => manager.setDialog("sync")}
        onOpenActivity={() => manager.setActivityOpen(true)}
        onOpenLegacy={() => manager.setDialog("legacy")}
        onSetControl={manager.setControl}
        onControlJob={manager.controlJob}
        onViewLogs={(row) => {
          manager.workspace.setLogPaused(false);
          manager.workspace.setLogJob(row);
        }}
      />

      <VpsLogs workspace={manager.workspace} server={manager.server} />
      <VpsActivity
        open={manager.activityOpen}
        onClose={() => manager.setActivityOpen(false)}
        entries={manager.workspace.activity}
        server={manager.server}
      />

      <VpsManagerDialogs manager={manager} />
    </Stack>
  );
}
