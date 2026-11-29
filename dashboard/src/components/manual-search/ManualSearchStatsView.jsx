import { Box, Card, Chip, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  CheckCircleOutlineRounded,
  ErrorOutlineRounded,
  LinkRounded,
  TravelExploreRounded,
} from "@mui/icons-material";
import { tokens } from "../../theme";
import MetricCard from "../common/MetricCard";
import { MONO_SX } from "./styles";

export default function ManualSearchStatsView({
  hasFile,
  fileMeta,
  summary,
  activeDomainsCount,
  workerStats,
  topAllowedDomains,
  topBlockedDomains,
}) {
  return (
    <Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          gap: 2,
          mb: 3,
        }}
      >
        <MetricCard
          label="Total ISBNs"
          value={summary ? summary.totalIsbns.toLocaleString() : "—"}
          caption={fileMeta ? fileMeta.name : "Select an output file"}
          icon={<TravelExploreRounded fontSize="small" />}
        />
        <MetricCard
          label="ISBNs with links"
          value={summary ? summary.withLinks.toLocaleString() : "—"}
          caption={
            summary ? `${summary.hitRate}% hit rate` : "Non-empty results"
          }
          icon={<CheckCircleOutlineRounded fontSize="small" />}
        />
        <MetricCard
          label="Allowed links"
          value={summary ? summary.totalLinks.toLocaleString() : "—"}
          caption={
            summary
              ? `Avg ${summary.avgLinks}/ISBN · ${activeDomainsCount} domains${summary.blockedLinks ? ` · ${summary.blockedLinks} blocked${summary.hiddenLinks ? " hidden" : " shown"}` : ""}`
              : "Cleaned unique links"
          }
          icon={<LinkRounded fontSize="small" />}
        />
        <MetricCard
          label="No links / Errors"
          value={
            summary
              ? (summary.noLinks + summary.errorCount).toLocaleString()
              : "—"
          }
          caption={
            summary
              ? `${summary.noLinks} empty · ${summary.errorCount} errors/CAPTCHA`
              : "Items to review"
          }
          icon={<ErrorOutlineRounded fontSize="small" />}
        />
      </Box>

      {hasFile && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              lg: "repeat(3, minmax(0, 1fr))",
            },
            gap: 2,
          }}
        >
          <Card variant="outlined" sx={{ p: 2.5 }}>
            <Typography variant="overline" color="text.secondary">
              Worker breakdown
            </Typography>
            <Stack spacing={1.25} sx={{ mt: 1.5 }}>
              {workerStats.map((w) => {
                const hit = w.total
                  ? Math.round((w.withLinks / w.total) * 100)
                  : 0;
                return (
                  <Stack
                    key={w.tag}
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    spacing={1}
                    sx={{
                      px: 1.5,
                      py: 1,
                      borderRadius: 1,
                      bgcolor: "background.default",
                      border: 1,
                      borderColor: "divider",
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip
                        size="small"
                        label={w.tag}
                        sx={{
                          height: 22,
                          fontSize: 11,
                          fontWeight: 600,
                          bgcolor: alpha(tokens.blue, 0.14),
                          color: tokens.blueLight,
                        }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {hit}% hit · {w.allowedLinks.toLocaleString()} links
                      </Typography>
                    </Stack>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {w.total.toLocaleString()}
                    </Typography>
                  </Stack>
                );
              })}
            </Stack>
          </Card>

          <Card variant="outlined" sx={{ p: 2.5 }}>
            <Typography variant="overline" color="text.secondary">
              Top allowed domains
            </Typography>
            <Stack spacing={0.75} sx={{ mt: 1.5 }}>
              {topAllowedDomains.length === 0 ? (
                <Typography variant="caption" color="text.secondary">
                  No allowed domains in this file.
                </Typography>
              ) : (
                topAllowedDomains.map((d) => (
                  <Stack
                    key={d.domain}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ py: 0.35 }}
                  >
                    <Typography
                      noWrap
                      sx={{ ...MONO_SX, fontSize: 12.5, pr: 1 }}
                    >
                      {d.domain}
                    </Typography>
                    <Chip size="small" label={d.count} sx={{ height: 20 }} />
                  </Stack>
                ))
              )}
            </Stack>
          </Card>

          <Card variant="outlined" sx={{ p: 2.5 }}>
            <Typography variant="overline" color="text.secondary">
              Top blocked domains
            </Typography>
            <Stack spacing={0.75} sx={{ mt: 1.5 }}>
              {topBlockedDomains.length === 0 ? (
                <Typography variant="caption" color="text.secondary">
                  No blocked domains in this view.
                </Typography>
              ) : (
                topBlockedDomains.map((d) => (
                  <Stack
                    key={d.domain}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ py: 0.35 }}
                  >
                    <Typography
                      noWrap
                      color="text.secondary"
                      sx={{ ...MONO_SX, fontSize: 12.5, pr: 1 }}
                    >
                      {d.domain}
                    </Typography>
                    <Chip
                      size="small"
                      label={d.count}
                      sx={{
                        height: 20,
                        bgcolor: alpha(tokens.error, 0.12),
                        color: tokens.error,
                      }}
                    />
                  </Stack>
                ))
              )}
            </Stack>
          </Card>
        </Box>
      )}
    </Box>
  );
}
