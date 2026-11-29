import { memo } from "react";
import { Box } from "@mui/material";
import ManualSearchRow from "./ManualSearchRow";
import { TABLE_SX } from "./styles";

const ManualSearchTable = memo(function ManualSearchTable({
  entries,
  domainFilter,
  blockedDomainSet,
  blockedBusy,
  onCopyIsbn,
  onSelectDomain,
  onBlockDomain,
  onUnblockDomain,
  onInspect,
}) {
  return (
    <Box sx={TABLE_SX}>
      <table>
        <thead>
          <tr>
            <th style={{ width: 56 }}>#</th>
            <th style={{ width: 175 }}>ISBN</th>
            <th style={{ width: 135 }}>Status</th>
            <th>Extracted Links</th>
            <th style={{ width: 96 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <ManualSearchRow
              key={entry.id}
              entry={entry}
              domainFilter={domainFilter}
              blockedDomainSet={blockedDomainSet}
              blockedBusy={blockedBusy}
              onCopyIsbn={onCopyIsbn}
              onSelectDomain={onSelectDomain}
              onBlockDomain={onBlockDomain}
              onUnblockDomain={onUnblockDomain}
              onInspect={onInspect}
            />
          ))}
        </tbody>
      </table>
    </Box>
  );
});

export default ManualSearchTable;
