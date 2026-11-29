import { IconCheck, IconError, IconLinkOff } from "./ManualSearchIcons";

export default function StatusBadge({ status, count, blockedCount = 0 }) {
  if (status === "Error") {
    return (
      <span className="ms-status ms-status-error">
        <IconError />
        Error / Blocked
      </span>
    );
  }
  if (count === 0) {
    return (
      <span className="ms-status ms-status-empty">
        <IconLinkOff />
        {blockedCount > 0 ? `0 links · ${blockedCount} blk` : "0 links"}
      </span>
    );
  }
  return (
    <span className="ms-status ms-status-ok">
      <IconCheck />
      {count} link{count === 1 ? "" : "s"}
      {blockedCount > 0 ? ` · ${blockedCount} blk` : ""}
    </span>
  );
}
