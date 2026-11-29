import { useCallback, useEffect, useState } from "react";
import {
  listRecentOutputs,
  readRecentOutput,
  removeRecentOutput,
  saveRecentOutput,
} from "../lib/recentOutputs";

export function useRecentOutputs() {
  const [recents, setRecents] = useState([]);
  const [storageWarning, setStorageWarning] = useState(null);

  useEffect(() => {
    let active = true;
    listRecentOutputs()
      .then((items) => {
        if (active) setRecents(items);
      })
      .catch(() => {
        if (active) {
          setStorageWarning(
            "Recent outputs could not be loaded from browser storage. You can still open files.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshRecents = useCallback(async () => {
    setRecents(await listRecentOutputs());
  }, []);

  const saveRecent = useCallback(async (metadata, content, count) => {
    try {
      const saved = await saveRecentOutput(metadata, content, count);
      setRecents(await listRecentOutputs());
      return saved;
    } catch {
      setStorageWarning(
        "This output is open, but could not be saved to recents. Browser storage may be full or unavailable.",
      );
      return null;
    }
  }, []);

  const forgetRecent = useCallback(async (id) => {
    try {
      await removeRecentOutput(id);
      setRecents(await listRecentOutputs());
    } catch {
      setStorageWarning(
        "Could not remove this output from browser storage. Try again.",
      );
    }
  }, []);

  const clearStorageWarning = useCallback(() => setStorageWarning(null), []);

  return {
    recents,
    storageWarning,
    clearStorageWarning,
    refreshRecents,
    saveRecent,
    readRecent: readRecentOutput,
    forgetRecent,
  };
}
