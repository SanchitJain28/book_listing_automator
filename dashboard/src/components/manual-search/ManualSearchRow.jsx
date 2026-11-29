import { memo } from "react";
import {
  IconBlock,
  IconCopy,
  IconDelete,
  IconExternal,
  IconJson,
} from "./ManualSearchIcons";
import StatusBadge from "./StatusBadge";

const ManualSearchRow = memo(function ManualSearchRow({
  entry,
  domainFilter,
  blockedDomainSet,
  blockedBusy,
  onCopyIsbn,
  onSelectDomain,
  onBlockDomain,
  onUnblockDomain,
  onInspect,
}) {
  const visibleLinks =
    domainFilter === "all"
      ? entry.links
      : entry.links.filter((l) => l.domain === domainFilter);

  return (
    <tr>
      <td className="ms-col-idx">{entry.index}</td>
      <td>
        <div className="ms-isbn-cell">
          <span className="ms-isbn">{entry.isbn || "—"}</span>
          {entry.isbn && (
            <button
              type="button"
              className="ms-icon-btn ms-icon-sm"
              title="Copy ISBN"
              aria-label={`Copy ISBN ${entry.isbn}`}
              onClick={() => onCopyIsbn(entry.isbn)}
            >
              <IconCopy />
            </button>
          )}
        </div>
        {entry.vpsTag && <span className="ms-row-vps-tag">{entry.vpsTag}</span>}
      </td>
      <td>
        <StatusBadge
          status={entry.status}
          count={entry.allowedCount}
          blockedCount={entry.blockedCount}
        />
      </td>
      <td>
        {entry.error ? (
          <div className="ms-error-text" title={entry.error}>
            {entry.error}
          </div>
        ) : visibleLinks.length === 0 ? (
          <span className="ms-muted">
            No links
            {entry.hiddenCount > 0
              ? ` (${entry.hiddenCount} blocked hidden)`
              : ""}
          </span>
        ) : (
          <div className="ms-links-stack">
            {visibleLinks.map((link) => {
              const canUnblock =
                link.isBlocked && blockedDomainSet.has(link.domain);
              return (
                <div
                  key={link.url}
                  className={
                    link.isBlocked
                      ? "ms-link-row ms-link-row-blocked"
                      : "ms-link-row"
                  }
                >
                  <button
                    type="button"
                    className={
                      domainFilter === link.domain
                        ? "ms-domain-pill is-active"
                        : "ms-domain-pill"
                    }
                    title={`Filter by ${link.domain || "link"}`}
                    onClick={() => onSelectDomain(link.domain)}
                  >
                    {link.domain || "link"}
                  </button>
                  {link.isBlocked && (
                    <span className="ms-blocked-tag">Blocked</span>
                  )}
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ms-link"
                    title={
                      link.title ? `${link.title} — ${link.url}` : link.url
                    }
                  >
                    {link.title || link.url}
                  </a>
                  <span className="ms-row-action-slot">
                    {link.domain &&
                      (canUnblock ? (
                        <button
                          type="button"
                          className="ms-icon-btn ms-unblock"
                          disabled={blockedBusy}
                          title={`Unblock ${link.domain}`}
                          aria-label={`Unblock ${link.domain}`}
                          onClick={() => onUnblockDomain(link.domain)}
                        >
                          <IconDelete />
                        </button>
                      ) : !link.isBlocked ? (
                        <button
                          type="button"
                          className="ms-icon-btn ms-block"
                          disabled={blockedBusy}
                          title={`Block ${link.domain}`}
                          aria-label={`Block ${link.domain}`}
                          onClick={() => onBlockDomain(link.domain)}
                        >
                          <IconBlock size={14} />
                        </button>
                      ) : null)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </td>
      <td>
        <div className="ms-actions-cell">
          {entry.googleUrl && (
            <a
              className="ms-icon-btn"
              href={entry.googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Google SERP"
              aria-label="Open Google SERP"
            >
              <IconExternal size={15} />
            </a>
          )}
          <button
            type="button"
            className="ms-icon-btn"
            title="Inspect JSON"
            aria-label="Inspect JSON"
            onClick={() => onInspect(entry)}
          >
            <IconJson />
          </button>
        </div>
      </td>
    </tr>
  );
});

export default ManualSearchRow;
