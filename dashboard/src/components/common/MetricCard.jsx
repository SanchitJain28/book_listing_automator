import { memo } from "react";
import { Box, Card, Stack, Typography } from "@mui/material";
import { tokens } from "../../theme";

const MetricCard = memo(function MetricCard({ label, value, caption, icon }) {
  return (
    <Card sx={{ p: 3, minWidth: 0, flex: 1 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
      >
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Box
          sx={{
            color: "text.secondary",
            display: "flex",
            p: 0.75,
            borderRadius: 1,
            bgcolor: tokens.raised,
            border: 1,
            borderColor: "divider",
          }}
        >
          {icon}
        </Box>
      </Stack>
      <Typography
        variant="h2"
        sx={{ mt: 1, fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </Typography>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: "block", mt: 0.5 }}
      >
        {caption}
      </Typography>
    </Card>
  );
});

export default MetricCard;
