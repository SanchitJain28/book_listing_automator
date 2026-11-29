import { useCallback, useEffect, useState } from "react";

export function useVpsBatchStatus() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);

  const refresh = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/vps-status", {
        signal,
        cache: "no-store",
      });
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error(
          "The VPS status endpoint is unavailable. Restart the dashboard server.",
        );
      }
      if (!response.ok) {
        throw new Error(payload.error || "Could not fetch VPS status.");
      }
      if (!Array.isArray(payload.scrapers)) {
        throw new Error("The VPS returned an invalid status response.");
      }
      setData(payload);
      setSelected((previous) =>
        previous
          ? payload.scrapers.find((row) => row.id === previous.id) || null
          : null,
      );
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  return { data, loading, error, selected, setSelected, refresh };
}
