import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import {
  ArrowForwardRounded,
  CloudUploadOutlined,
  DataObjectRounded,
} from "@mui/icons-material";
import { tokens } from "../../theme";

export default function EmptyResultsState({
  loading,
  onOpenBrowser,
  onExploreDemo,
}) {
  return (
    <Stack
      alignItems="center"
      textAlign="center"
      sx={{ px: 3, py: 8, bgcolor: "background.paper" }}
    >
      <Box sx={{ position: "relative", mb: 3 }}>
        <Paper
          variant="outlined"
          sx={{
            width: 72,
            height: 84,
            transform: "rotate(-9deg)",
            bgcolor: "background.paper",
            position: "absolute",
            left: -8,
            top: 0,
          }}
        />
        <Paper
          variant="outlined"
          sx={{
            width: 72,
            height: 84,
            position: "relative",
            display: "grid",
            placeItems: "center",
            bgcolor: tokens.raised,
          }}
        >
          <DataObjectRounded
            sx={{ fontSize: 32, color: "text.secondary" }}
          />
        </Paper>
      </Box>
      <Typography variant="h4" sx={{ mb: 1 }}>
        Good data deserves a better view.
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ maxWidth: 400 }}
      >
        Drop a scraper output here, or choose a file to explore books, seller
        prices, and ISBN matches in one place.
      </Typography>
      <Button
        variant="outlined"
        startIcon={<CloudUploadOutlined />}
        onClick={onOpenBrowser}
        disabled={loading}
        sx={{ mt: 3 }}
      >
        Choose output file
      </Button>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5 }}>
        JSON · JSONL · CSV · TSV · TXT · Up to 50 MB
      </Typography>
      <Button
        size="small"
        variant="text"
        endIcon={<ArrowForwardRounded sx={{ fontSize: 14 }} />}
        onClick={onExploreDemo}
        sx={{ mt: 2, color: "text.secondary" }}
      >
        Explore sample data
      </Button>
    </Stack>
  );
}
