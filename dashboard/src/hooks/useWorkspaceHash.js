import { useEffect, useState } from "react";

export function useWorkspaceHash(validViews, defaultView) {
  const [view, setView] = useState(() => {
    const hash = window.location.hash.slice(1);
    return validViews.includes(hash) ? hash : defaultView;
  });

  useEffect(() => {
    window.history.replaceState(null, "", `#${view}`);
  }, [view]);

  return [view, setView];
}
