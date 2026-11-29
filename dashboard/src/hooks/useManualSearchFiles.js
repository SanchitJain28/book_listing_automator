import { useCallback, useMemo, useRef, useState } from "react";
import { DEFAULT_VPS_ID } from "../constants/manualSearch";
import { parseManualSearchContent } from "../lib/manualSearch";
import {
  discoverOutputFiles,
  fetchProjectFile,
  fetchVpsServers,
  syncVpsOutputRequest,
} from "../utils/manualSearchApi";
import { resolveActiveVpsTag } from "../utils/manualSearchRecords";

export function useManualSearchFiles({ onToast, onFileLoaded }) {
  const [availableFiles, setAvailableFiles] = useState([]);
  const [selectedPath, setSelectedPath] = useState("");
  const [fileMeta, setFileMeta] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [loading, setLoading] = useState(false);
  const [discovering, setDiscovering] = useState(true);
  const [error, setError] = useState(null);

  const [vpsServers, setVpsServers] = useState([]);
  const [selectedVpsId, setSelectedVpsId] = useState(DEFAULT_VPS_ID);
  const [vpsSyncing, setVpsSyncing] = useState(false);
  const [vpsLastSync, setVpsLastSync] = useState(null);

  const selectedPathRef = useRef(selectedPath);
  selectedPathRef.current = selectedPath;
  const fileMetaRef = useRef(fileMeta);
  fileMetaRef.current = fileMeta;
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const onFileLoadedRef = useRef(onFileLoaded);
  onFileLoadedRef.current = onFileLoaded;

  const loadFile = useCallback(async (filePath) => {
    if (!filePath) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchProjectFile(filePath);
      const data = parseManualSearchContent(result.content);
      setParsed(data);
      setFileMeta({
        name: result.name,
        projectPath: result.projectPath,
        size: result.size,
        loadedAt: new Date().toISOString(),
      });
      setSelectedPath(result.projectPath);
      onFileLoadedRef.current?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshDiscovery = useCallback(
    async (autoOpenLatest = false) => {
      setDiscovering(true);
      try {
        const files = await discoverOutputFiles();
        setAvailableFiles(files);
        if (autoOpenLatest && files.length > 0) {
          await loadFile(files[0].path);
        }
      } finally {
        setDiscovering(false);
      }
    },
    [loadFile],
  );

  const loadVpsServers = useCallback(async () => {
    try {
      const data = await fetchVpsServers();
      if (!data) return;
      const list = data.servers || [];
      setVpsServers(list);
      if (list.length > 0 && !list.some((s) => s.id === DEFAULT_VPS_ID)) {
        setSelectedVpsId(list[0].id);
      }
    } catch {}
  }, []);

  const syncVpsOutput = useCallback(
    async (serverId) => {
      const targetId = String(serverId || selectedVpsId || DEFAULT_VPS_ID);
      setVpsSyncing(true);
      setError(null);
      try {
        const data = await syncVpsOutputRequest(targetId);
        const parsedData = parseManualSearchContent(data.content || "");
        setParsed(parsedData);
        setFileMeta({
          name: data.name,
          projectPath: data.localPath,
          size: data.size,
          loadedAt: data.syncedAt,
          vpsTag: data.tag,
          remotePath: data.remotePath,
        });
        setSelectedPath(data.localPath);
        setVpsLastSync({
          server: data.server,
          tag: data.tag,
          lineCount: data.lineCount,
          syncedAt: data.syncedAt,
          localPath: data.localPath,
        });
        onFileLoadedRef.current?.();
        discoverOutputFiles()
          .then((files) => setAvailableFiles(files))
          .catch(() => {});
        onToastRef.current?.(
          `Refreshed ${data.tag} output (${parsedData.summary.totalIsbns.toLocaleString()} ISBNs)`,
        );
      } catch (err) {
        setError(err.message);
      } finally {
        setVpsSyncing(false);
      }
    },
    [selectedVpsId],
  );

  const selectedVps = useMemo(
    () =>
      vpsServers.find((s) => s.id === selectedVpsId) || {
        id: selectedVpsId,
        name: `VPS ${selectedVpsId}`,
        tag: `VPS-${selectedVpsId}`,
      },
    [vpsServers, selectedVpsId],
  );

  const activeFileVpsTag = useMemo(
    () => resolveActiveVpsTag({ fileMeta, parsed, selectedPath }),
    [fileMeta, parsed, selectedPath],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    availableFiles,
    selectedPath,
    selectedPathRef,
    fileMeta,
    fileMetaRef,
    parsed,
    loading,
    discovering,
    error,
    setError,
    clearError,
    vpsServers,
    selectedVpsId,
    setSelectedVpsId,
    selectedVps,
    vpsSyncing,
    vpsLastSync,
    activeFileVpsTag,
    loadFile,
    refreshDiscovery,
    loadVpsServers,
    syncVpsOutput,
  };
}
