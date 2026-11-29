import { Box, Typography } from "@mui/material";

export default function DetailField({ label, mono = false, children }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="overline" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant={mono ? "mono" : "body2"}
        sx={{ display: "block", overflowWrap: "anywhere", mt: 0.5 }}
      >
        {children ?? "—"}
      </Typography>
    </Box>
  );
}
