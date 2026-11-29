import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { FolderOpenOutlined } from "@mui/icons-material";

export default function OutputExplorerHeader({
  loading,
  file,
  error,
  onClearError,
  storageWarning,
  onClearStorageWarning,
  onOpenBrowser,
}) {
  return (
    <>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ sm: "center" }}
        spacing={2}
        sx={{ mb: 4 }}
      >
        <Box>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ mb: 1 }}
          >
            <Typography variant="overline" color="text.secondary">
              Data workspace
            </Typography>
            <Chip label="v0.1" />
          </Stack>
          <Typography variant="h1">
            A clearer view of every result.
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 1 }}
          >
            Explore book listings, compare sellers, and check what your scraper
            found.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={
            loading ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <FolderOpenOutlined />
            )
          }
          onClick={onOpenBrowser}
          disabled={loading}
          sx={{
            flexShrink: 0,
            alignSelf: { xs: "flex-start", sm: "center" },
          }}
        >
          Open output file
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" onClose={onClearError} sx={{ mb: 2 }}>
          {error}
          {file && " Your previous file is still open."}
        </Alert>
      )}
      {storageWarning && (
        <Alert
          severity="warning"
          onClose={onClearStorageWarning}
          sx={{ mb: 2 }}
        >
          {storageWarning}
        </Alert>
      )}
      {file?.demo && (
        <Alert
          severity="info"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={onOpenBrowser}>
              Open real output
            </Button>
          }
        >
          Sample data · These synthetic examples demonstrate the interface and
          are not live scraper results.
        </Alert>
      )}
    </>
  );
}
