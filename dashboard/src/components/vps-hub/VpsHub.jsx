import { useState } from "react";
import { Alert, Box, Button, Chip, Stack, Tab, Tabs, Typography } from "@mui/material";
import {
  AddRounded,
  CheckCircleOutlineRounded,
  DnsOutlined,
  FolderOpenOutlined,
  SettingsOutlined,
  SyncProblemRounded,
  TerminalRounded,
  TextSnippetOutlined,
} from "@mui/icons-material";
import { useVpsHub } from "../../lib/useVpsHub";
import EnrollVpsDialog from "./EnrollVpsDialog";
import HubAuthCard from "./HubAuthCard";
import HubSettingsDialog from "./HubSettingsDialog";
import VpsCommandConsole from "./VpsCommandConsole";
import VpsFileBrowser from "./VpsFileBrowser";
import VpsFleetOverview from "./VpsFleetOverview";
import VpsHubLogs from "./VpsHubLogs";

export default function VpsHub() {
  const hub = useVpsHub();
  const [tab, setTab] = useState("fleet");
  const [logTarget, setLogTarget] = useState(null);
  const [cmdServerId, setCmdServerId] = useState(null);
  const [fileServerId, setFileServerId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);

  const onlineCount = hub.servers.filter((s) => s.status === "online").length;

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ sm: "center" }}
        spacing={2}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="overline" color="text.secondary">
              Real-time agent fleet
            </Typography>
            <Chip
              size="small"
              color={
                hub.connectionState === "Live"
                  ? "success"
                  : hub.connectionState === "Auth required"
                    ? "warning"
                    : "error"
              }
              icon={
                hub.connectionState === "Live" ? (
                  <CheckCircleOutlineRounded />
                ) : (
                  <SyncProblemRounded />
                )
              }
              label={`${hub.connectionState} · ${onlineCount}/${hub.servers.length} online`}
            />
          </Stack>
          <Typography variant="h1" sx={{ mt: 0.5 }}>
            VPS Hub
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Sub-second logs, fleet command execution, live telemetry, and file
            sync over outbound WSS ({hub.hubUrl}).
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}
        >
          <Button
            variant="outlined"
            startIcon={<SettingsOutlined />}
            onClick={() => setSettingsOpen(true)}
          >
            Hub settings
          </Button>
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            disabled={hub.connectionState !== "Live"}
            onClick={() => setEnrollOpen(true)}
          >
            Enroll VPS
          </Button>
        </Stack>
      </Stack>

      {hub.error && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setSettingsOpen(true)}
            >
              Configure Hub
            </Button>
          }
        >
          {hub.error}
        </Alert>
      )}

      {hub.connectionState === "Auth required" && (
        <HubAuthCard
          hubUrl={hub.hubUrl}
          onLogin={async (password) => {
            await hub.login(password);
            setSettingsOpen(false);
          }}
        />
      )}

      {hub.connectionState !== "Auth required" && (
        <>
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            sx={{ borderBottom: 1, borderColor: "divider" }}
          >
            <Tab
              value="fleet"
              icon={<DnsOutlined fontSize="small" />}
              iconPosition="start"
              label={`Fleet (${hub.servers.length})`}
            />
            <Tab
              value="logs"
              icon={<TextSnippetOutlined fontSize="small" />}
              iconPosition="start"
              label="Live logs"
            />
            <Tab
              value="commands"
              icon={<TerminalRounded fontSize="small" />}
              iconPosition="start"
              label="Fleet commands"
            />
            <Tab
              value="files"
              icon={<FolderOpenOutlined fontSize="small" />}
              iconPosition="start"
              label="Files & sync"
            />
          </Tabs>

          {tab === "fleet" && (
            <VpsFleetOverview
              hub={hub}
              onOpenLogs={(serverId, extra = {}) => {
                setLogTarget({ serverId, ...extra });
                setTab("logs");
              }}
              onOpenCommand={(serverId) => {
                setCmdServerId(serverId);
                setTab("commands");
              }}
              onOpenFiles={(serverId) => {
                setFileServerId(serverId);
                setTab("files");
              }}
            />
          )}
          {tab === "logs" && (
            <VpsHubLogs hub={hub} initialTarget={logTarget} />
          )}
          {tab === "commands" && (
            <VpsCommandConsole hub={hub} initialServerId={cmdServerId} />
          )}
          {tab === "files" && (
            <VpsFileBrowser hub={hub} initialServerId={fileServerId} />
          )}
        </>
      )}

      <HubSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        hubUrl={hub.hubUrl}
        authState={hub.authState}
        onSaveUrl={hub.setHubUrl}
        onLogout={hub.logout}
      />

      <EnrollVpsDialog
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        onCreateEnrollToken={hub.createEnrollToken}
        onError={hub.setError}
      />
    </Stack>
  );
}
