import { Alert, Stack } from "@mui/material";
import { useVpsCommandConsole } from "../../hooks/useVpsCommandConsole";
import CommandComposerCard from "./CommandComposerCard";
import { DangerousCommandDialog, SavePresetDialog } from "./CommandDialogs";
import CommandRunViewer from "./CommandRunViewer";

export default function VpsCommandConsole({ hub, initialServerId }) {
  const consoleState = useVpsCommandConsole(hub, initialServerId);

  return (
    <Stack spacing={2.5}>
      <CommandComposerCard
        servers={hub.servers}
        onlineServers={consoleState.onlineServers}
        selectedIds={consoleState.selectedIds}
        onToggleServer={consoleState.toggleServer}
        onSelectAllOnline={consoleState.selectAllOnline}
        onClearSelected={consoleState.clearSelected}
        savedCommands={hub.savedCommands}
        onApplyPreset={consoleState.applyPreset}
        onDeletePreset={hub.deleteSavedCommand}
        command={consoleState.command}
        onCommandChange={consoleState.setCommand}
        cwd={consoleState.cwd}
        onCwdChange={consoleState.setCwd}
        timeoutSec={consoleState.timeoutSec}
        onTimeoutChange={consoleState.setTimeoutSec}
        submitting={consoleState.submitting}
        onOpenSaveDialog={consoleState.openSaveDialog}
        onRunCommand={consoleState.runCommand}
      />

      {consoleState.err && (
        <Alert severity="error" onClose={consoleState.clearErr}>
          {consoleState.err}
        </Alert>
      )}

      <CommandRunViewer
        recentRuns={hub.recentRuns}
        serversMap={hub.serversMap}
        activeRun={consoleState.activeRun}
        onSelectRun={consoleState.setActiveRunId}
        activeTargetId={consoleState.activeTargetId}
        onSelectTarget={consoleState.setActiveTargetId}
        activeTarget={consoleState.activeTarget}
        renderedOutput={consoleState.renderedOutput}
        onCancelRun={consoleState.cancelRun}
      />

      <DangerousCommandDialog
        prompt={consoleState.dangerPrompt}
        selectedIds={consoleState.selectedIds}
        command={consoleState.command}
        onClose={consoleState.closeDangerPrompt}
        onConfirm={() => consoleState.runCommand(true)}
      />

      <SavePresetDialog
        open={consoleState.saveDialogOpen}
        command={consoleState.command}
        presetName={consoleState.presetName}
        onPresetNameChange={consoleState.setPresetName}
        presetDesc={consoleState.presetDesc}
        onPresetDescChange={consoleState.setPresetDesc}
        onClose={consoleState.closeSaveDialog}
        onSave={consoleState.saveTemplate}
      />
    </Stack>
  );
}
