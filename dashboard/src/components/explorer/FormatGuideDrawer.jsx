import {
  Alert,
  Divider,
  Drawer,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import { CloseRounded } from "@mui/icons-material";

export default function FormatGuideDrawer({ open, onClose }) {
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 440 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
        },
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
      >
        <Typography variant="h4">Output format guide</Typography>
        <IconButton aria-label="Close format guide" onClick={onClose}>
          <CloseRounded />
        </IconButton>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
        Choose a file from the project’s output folder. The explorer accepts a
        JSON array, a single result object, or JSON Lines (.json, .jsonl,
        .ndjson). The project’s .json files often contain one object per line.
      </Typography>
      <Divider sx={{ my: 3 }} />
      <Typography variant="h5">Two ways to inspect</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        Books shows one row per input record. Seller offers expands each nested
        listings array into individual rows. Records without nested listings
        appear as a single offer when a price or seller is provided.
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        Use the grid toolbar for column visibility, column filters, and CSV
        export. Select any row to inspect metadata and the original JSON. Search
        and filters apply to the active view; summary cards describe the whole
        file.
      </Typography>
      <Alert severity="warning" sx={{ mt: 3 }}>
        AbeBooks verification is pending. This dashboard displays existing data
        and does not start scrapers, validate live stock, or convert
        currencies.
      </Alert>
    </Drawer>
  );
}
