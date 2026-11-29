import { useCallback, useState } from "react";

export function useToast() {
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, undoDomains = null) => {
    const list = Array.isArray(undoDomains)
      ? undoDomains.filter(Boolean)
      : undoDomains
        ? [undoDomains]
        : null;
    setToast({ message, undoDomains: list && list.length ? list : null });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const copyText = useCallback(
    async (text, successMessage) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(successMessage || `Copied ${text}`);
      } catch {
        showToast("Could not access clipboard");
      }
    },
    [showToast],
  );

  return { toast, showToast, clearToast, copyText };
}
