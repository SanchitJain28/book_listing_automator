import { Box } from "@mui/material";
import {
  LibraryBooksOutlined,
  StorefrontOutlined,
  VerifiedOutlined,
  WarningAmberRounded,
} from "@mui/icons-material";
import MetricCard from "../common/MetricCard";

export default function MetricsGrid({
  file,
  isTable,
  recordCount,
  bookCount,
  offerCount,
  stats,
}) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(2, minmax(0, 1fr))",
          lg: "repeat(4, minmax(0, 1fr))",
        },
        gap: 2,
        mb: 4,
      }}
    >
      <MetricCard
        label={isTable ? "Data rows" : "Book records"}
        value={
          file ? (isTable ? recordCount : bookCount).toLocaleString() : "—"
        }
        caption={
          isTable ? "Rows in this data file" : "One record per input item"
        }
        icon={<LibraryBooksOutlined fontSize="small" />}
      />
      <MetricCard
        label="Seller offers"
        value={file && !isTable ? offerCount.toLocaleString() : "—"}
        caption="Including unavailable listings"
        icon={<StorefrontOutlined fontSize="small" />}
      />
      <MetricCard
        label="Reported ISBN matches"
        value={file && !isTable ? stats.matched.toLocaleString() : "—"}
        caption={
          file && !isTable
            ? `${stats.matchRate}% of book records`
            : "As reported by the scraper"
        }
        icon={<VerifiedOutlined fontSize="small" />}
      />
      <MetricCard
        label="Errors & blocks"
        value={file && !isTable ? stats.errors.toLocaleString() : "—"}
        caption="Records that need attention"
        icon={<WarningAmberRounded fontSize="small" />}
      />
    </Box>
  );
}
