import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  downloadBlobFile,
  formatBytes,
  resolveRemoteDestPath,
} from "../utils/vps";

export function useVpsFileBrowser(hub, initialServerId) {
  const onlineServers = useMemo(
    () => hub.servers.filter((s) => s.status === "online"),
    [hub.servers],
  );
  const [serverId, setServerId] = useState(initialServerId || "");
  const [currentDir, setCurrentDir] = useState("output");
  const [listing, setListing] = useState({
    path: "",
    parentPath: null,
    items: [],
  });
  const [loading, setLoading] = useState(false);
  const [busyMsg, setBusyMsg] = useState("");
  const [err, setErr] = useState("");
  const [pushTargets, setPushTargets] = useState([]);
  const [pushDestPath, setPushDestPath] = useState("input-data/");
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (initialServerId) setServerId(initialServerId);
  }, [initialServerId]);

  useEffect(() => {
    if (!serverId && onlineServers.length) {
      setServerId(onlineServers[0].id);
    }
  }, [onlineServers, serverId]);

  const loadDir = useCallback(
    async (dir = currentDir, id = serverId) => {
      if (!id) return;
      setLoading(true);
      setErr("");
      try {
        const data = await hub.listFiles(id, dir);
        setListing({
          path: data.path || "",
          parentPath: data.parentPath,
          items: data.items || [],
        });
        setCurrentDir(data.path || "");
      } catch (e) {
        // Fall back to project root if default "output" folder doesn't exist
        if (dir === "output") {
          try {
            const rootData = await hub.listFiles(id, "");
            setListing({
              path: rootData.path || "",
              parentPath: rootData.parentPath,
              items: rootData.items || [],
            });
            setCurrentDir(rootData.path || "");
            return;
          } catch {}
        }
        setErr(e.message);
      } finally {
        setLoading(false);
      }
    },
    [currentDir, serverId, hub],
  );

  useEffect(() => {
    if (serverId && hub.serversMap[serverId]?.status === "online") {
      void loadDir(currentDir, serverId);
    }
  }, [serverId]);

  const handleDownload = useCallback(
    async (remotePath) => {
      setBusyMsg(`Streaming ${remotePath} from ${serverId}…`);
      setErr("");
      try {
        const { blob, name } = await hub.downloadFile(serverId, remotePath);
        downloadBlobFile(blob, `${serverId}-${name}`);
        setBusyMsg(`Downloaded ${name} (${formatBytes(blob.size)})`);
      } catch (e) {
        setErr(e.message);
        setBusyMsg("");
      }
    },
    [hub, serverId],
  );

  const handleUploadFile = useCallback(
    async (file) => {
      if (!file) return;
      const targets = pushTargets.length
        ? pushTargets
        : serverId
          ? [serverId]
          : [];
      if (!targets.length) {
        setErr("Choose at least one online VPS to upload to.");
        return;
      }
      const dest = resolveRemoteDestPath(pushDestPath, file.name);
      setBusyMsg(`Uploading ${file.name} to ${targets.length} VPS(es)…`);
      setErr("");
      const results = await Promise.allSettled(
        targets.map((id) => hub.uploadFile(id, dest, file)),
      );
      const okCount = results.filter((r) => r.status === "fulfilled").length;
      const failed = results
        .map((r, i) =>
          r.status === "rejected"
            ? `${targets[i]}: ${r.reason?.message}`
            : null,
        )
        .filter(Boolean);
      if (failed.length) {
        setErr(
          `Uploaded to ${okCount}/${targets.length}. Failures: ${failed.join(" | ")}`,
        );
      } else {
        setBusyMsg(`Uploaded ${file.name} to ${dest} on ${okCount} VPS(es).`);
        if (targets.includes(serverId)) void loadDir(currentDir, serverId);
      }
    },
    [pushTargets, serverId, pushDestPath, hub, loadDir, currentDir],
  );

  const togglePushTarget = useCallback((id) => {
    setPushTargets((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const crumbs = useMemo(
    () => (listing.path || "").split("/").filter(Boolean),
    [listing.path],
  );

  return {
    onlineServers,
    serverId,
    setServerId,
    currentDir,
    listing,
    crumbs,
    loading,
    busyMsg,
    clearBusyMsg: () => setBusyMsg(""),
    err,
    clearErr: () => setErr(""),
    pushTargets,
    togglePushTarget,
    pushDestPath,
    setPushDestPath,
    fileInputRef,
    loadDir,
    handleDownload,
    handleUploadFile,
  };
}
