import { Box, LinearProgress, Stack, Typography } from "@mui/material";

export default function PercentBar({ value, label }) {
  const pct = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
  const color =
    pct == null
      ? "primary"
      : pct >= 90
        ? "error"
        : pct >= 75
          ? "warning"
          : "primary";

  return (
    <Box sx={{ width: "100%" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="caption" sx={{ fontVariantNumeric: "tabular-nums" }}>
          {pct == null ? "—" : `${pct.toFixed(0)}%`}
        </Typography>
        {label && (
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
        )}
      </Stack>
      <LinearProgress
        variant="determinate"
        value={pct ?? 0}
        color={color}
        sx={{ mt: 0.5, height: 5, borderRadius: 1 }}
      />
    </Box>
  );
}
