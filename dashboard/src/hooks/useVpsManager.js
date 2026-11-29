import { useCallback, useEffect, useState } from "react";
import { initialVps, useVpsWorkspace } from "../lib/useVpsWorkspace";

async function vpsManagerApi(body) {
  const response = await fetch(
    "/api/vps-manager",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

export function useVpsManager() {
  const [servers, setServers] = useState([]);
  const [server, setServer] = useState(initialVps);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [folder, setFolder] = useState("input-data");
  const [items, setItems] = useState([]);
  const [input, setInput] = useState("");
  const [scraper, setScraper] = useState("atlanticbooks");
  const [dialog, setDialog] = useState("");
  const [control, setControl] = useState(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [chosenServer, setChosenServer] = useState(server);
  const [showProcesses, setShowProcesses] = useState(false);

  const workspace = useVpsWorkspace(servers, server, setStatus);

  useEffect(() => {
    vpsManagerApi()
      .then((data) => {
        setServers(data.servers);
        if (data.servers.length && !data.servers.some((s) => s.id === server)) {
          setServer(data.servers[0].id);
        }
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    setInput("");
    setItems([]);
    setFolder("input-data");
    setSetupOpen(false);
    setControl(null);
    setError("");
    setMessage("");
  }, [server]);

  const operation = useCallback(
    async (op, extra = {}) => {
      setBusy(true);
      setError("");
      if (!["status", "files"].includes(op)) setMessage("");
      try {
        return await vpsManagerApi({ server, op, ...extra });
      } catch (e) {
        setError(e.message);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [server],
  );

  const refresh = useCallback(async () => {
    const data = await operation("status", { reconnect: true });
    if (data) setStatus(data);
  }, [operation]);

  const browse = useCallback(
    async (dir) => {
      const data = await operation("files", { folder: dir });
      if (data) {
        setFolder(dir);
        setItems(data.items);
        setDialog("files");
      }
    },
    [operation],
  );

  const sync = useCallback(async () => {
    setDialog("");
    const data = await operation("sync");
    if (data) {
      setMessage(`${data.message} ${data.commit.slice(0, 12)}`);
      await refresh();
    }
  }, [operation, refresh]);

  const launch = useCallback(async () => {
    setDialog("");
    setSetupOpen(false);
    const data = await operation("launch", { input, scraper });
    if (data) {
      setMessage(
        `Started ${data.scraper} in ${data.session}. Output: ${data.output}`,
      );
      await refresh();
    }
  }, [operation, input, scraper, refresh]);

  const controlJob = useCallback(
    async (selected = control) => {
      setControl(null);
      const extra = { job: selected.row.control_id };
      if (["retry", "clear-pause"].includes(selected.op)) {
        extra.scraper = selected.row.scraper;
      }
      const data = await operation(selected.op, extra);
      if (data) {
        await refresh();
        setMessage(data.message);
      }
    },
    [control, operation, refresh],
  );

  const openServer = useCallback(
    (id) => {
      setShowProcesses(false);
      workspace.touch(id);
      setServer(id);
      setSheetOpen(true);
      setDialog("");
    },
    [workspace],
  );

  const chooseServer = useCallback(() => {
    setChosenServer(server);
    setDialog("servers");
  }, [server]);

  const closeSheet = useCallback(() => {
    if (!busy) {
      setSheetOpen(false);
      workspace.setLogJob(null);
      setControl(null);
    }
  }, [busy, workspace]);

  return {
    servers,
    server,
    status,
    busy,
    error,
    message,
    folder,
    items,
    input,
    setInput,
    scraper,
    setScraper,
    dialog,
    setDialog,
    control,
    setControl,
    activityOpen,
    setActivityOpen,
    sheetOpen,
    setupOpen,
    setSetupOpen,
    chosenServer,
    setChosenServer,
    showProcesses,
    setShowProcesses,
    workspace,
    connection: workspace.connections[server],
    refresh,
    browse,
    sync,
    launch,
    controlJob,
    openServer,
    chooseServer,
    closeSheet,
  };
}
