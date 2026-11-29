import { memo } from "react";
import { IconBlock, IconExternal } from "./ManualSearchIcons";

const WebsiteRow = memo(function WebsiteRow({
  domain,
  count,
  isBlocked,
  canUnblock,
  isSelectedDomain,
  selectMode,
  isChecked,
  blockedBusy,
  onToggle,
  onFilterDomain,
  onBlock,
  onUnblock,
}) {
  const isSelectable = !isBlocked || canUnblock;
  const canCardSelect = selectMode && isSelectable && !blockedBusy;
  const rowClass = [
    "ms-drow",
    canCardSelect ? "is-selectable-card" : "",
    isChecked ? "is-checked" : isSelectedDomain ? "is-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={rowClass}
      onClick={
        canCardSelect
          ? (e) => onToggle(domain, Boolean(e.shiftKey))
          : undefined
      }
    >
      <div className="ms-drow-left">
        {selectMode && (
          <input
            type="checkbox"
            className="ms-checkbox"
            checked={isChecked}
            disabled={!isSelectable || blockedBusy}
            aria-label={`Select ${domain}`}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) =>
              onToggle(domain, Boolean(e.nativeEvent?.shiftKey))
            }
          />
        )}
        {selectMode ? (
          <span
            className={isBlocked ? "ms-dname is-muted" : "ms-dname"}
            style={{
              textDecoration: "none",
              cursor: canCardSelect ? "pointer" : "default",
            }}
          >
            {domain}
          </span>
        ) : (
          <button
            type="button"
            className={isBlocked ? "ms-dname is-muted" : "ms-dname"}
            title={`Filter table by ${domain}`}
            onClick={() => onFilterDomain(domain)}
          >
            {domain}
          </button>
        )}
        <span className="ms-dcount">{count}</span>
      </div>
      <div className="ms-drow-right">
        <a
          className="ms-dext"
          href={`https://${domain}`}
          target="_blank"
          rel="noopener noreferrer"
          title={`Open https://${domain}`}
          aria-label={`Open https://${domain}`}
          onClick={(e) => e.stopPropagation()}
        >
          <IconExternal size={14} />
        </a>
        {canUnblock ? (
          <button
            type="button"
            className="ms-dbtn ms-dbtn-unblock"
            disabled={blockedBusy}
            onClick={(e) => {
              e.stopPropagation();
              onUnblock(domain);
            }}
          >
            Unblock
          </button>
        ) : isBlocked ? (
          <span className="ms-dauto">Auto-blocked</span>
        ) : (
          <button
            type="button"
            className="ms-dbtn ms-dbtn-block"
            disabled={blockedBusy}
            onClick={(e) => {
              e.stopPropagation();
              onBlock(domain);
            }}
          >
            <IconBlock size={13} />
            Block
          </button>
        )}
      </div>
    </div>
  );
});

export default WebsiteRow;
