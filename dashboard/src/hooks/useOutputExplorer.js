import { useCallback, useRef, useState } from "react";
import { MAX_UPLOAD_BYTES } from "../constants/explorer";
import { demoRecords } from "../demo";
import { parseDataFile } from "../lib/dataFile";
import { useOutputFilters } from "./useOutputFilters";
import { useRecentOutputs } from "./useRecentOutputs";

export function useOutputExplorer({ onFileOpened } = {}) {
  const loadId = useRef(0);
  const [records, setRecords] = useState([]);
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  const recentOutputs = useRecentOutputs();
  const filters = useOutputFilters(records, file);
  const { resetFilters } = filters;
  const { saveRecent, readRecent, refreshRecents } = recentOutputs;

  const installRecords = useCallback(
    (next, metadata) => {
      onFileOpened?.();
      setRecords(next);
      setFile(metadata);
      setError(null);
      setSelected(null);
      resetFilters();
    },
    [onFileOpened, resetFilters],
  );

  const loadContent = useCallback(
    async (content, metadata, id) => {
      const { records: next, kind } = parseDataFile(content, metadata.name);
      if (id !== loadId.current) return;
      installRecords(next, { ...metadata, kind, demo: false });
      const saved = await saveRecent(
        { ...metadata, kind },
        content,
        next.length,
      );
      if (saved && id === loadId.current) {
        setFile({ ...saved, demo: false });
      }
    },
    [installRecords, saveRecent],
  );

  const openProjectFile = useCallback(
    async (item) => {
      const id = ++loadId.current;
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/project-file?path=${encodeURIComponent(item.path)}`,
        );
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        await loadContent(
          result.content,
          {
            name: result.name,
            size: result.size,
            projectPath: result.projectPath,
          },
          id,
        );
      } finally {
        if (id === loadId.current) setLoading(false);
      }
    },
    [loadContent],
  );

  const importFile = useCallback(
    async (picked) => {
      if (!picked) return;
      const id = ++loadId.current;
      setLoading(true);
      setError(null);
      try {
        if (picked.size > MAX_UPLOAD_BYTES) {
          throw new Error(
            "Choose a file smaller than 50 MB. Split larger scraper outputs into smaller files.",
          );
        }
        const content = await picked.text();
        await loadContent(content, { name: picked.name, size: picked.size }, id);
      } catch (err) {
        if (id === loadId.current) setError(err.message);
      } finally {
        if (id === loadId.current) setLoading(false);
      }
    },
    [loadContent],
  );

  const openRecent = useCallback(
    async (id) => {
      const requestId = ++loadId.current;
      setLoading(true);
      setError(null);
      try {
        const saved = await readRecent(id);
        if (!saved) {
          throw new Error(
            "This saved output is no longer available. Open the original file again.",
          );
        }
        const { records: next, kind } = parseDataFile(
          saved.content,
          saved.metadata.name,
        );
        if (requestId === loadId.current) {
          installRecords(next, { ...saved.metadata, kind, demo: false });
        }
        await refreshRecents();
      } catch (err) {
        if (requestId === loadId.current) setError(err.message);
      } finally {
        if (requestId === loadId.current) setLoading(false);
      }
    },
    [installRecords, readRecent, refreshRecents],
  );

  const loadDemoData = useCallback(() => {
    loadId.current++;
    setLoading(false);
    installRecords(demoRecords, {
      name: "sample-abebooks.jsonl",
      demo: true,
    });
  }, [installRecords]);

  const clearError = useCallback(() => setError(null), []);

  return {
    records,
    file,
    error,
    setError,
    clearError,
    loading,
    selected,
    setSelected,
    openProjectFile,
    importFile,
    openRecent,
    loadDemoData,
    recents: recentOutputs.recents,
    storageWarning: recentOutputs.storageWarning,
    clearStorageWarning: recentOutputs.clearStorageWarning,
    forgetRecent: recentOutputs.forgetRecent,
    ...filters,
  };
}
