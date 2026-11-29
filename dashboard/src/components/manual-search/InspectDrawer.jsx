import { memo } from "react";
import { Box, Drawer, IconButton, Stack, Typography } from "@mui/material";
import { CloseRounded } from "@mui/icons-material";
import { tokens } from "../../theme";
import { MONO_SX } from "./styles";

const InspectDrawer = memo(function InspectDrawer({ entry, onClose }) {
  return (
    <Drawer
      anchor="right"
      open={!!entry}
      onClose={onClose}
      ModalProps={{ disableScrollLock: true }}
      transitionDuration={160}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 540 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
        },
      }}
    >
      {entry && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary">
                Raw record
              </Typography>
              <Typography variant="h4" sx={{ fontFamily: tokens.font.mono }}>
                {entry.isbn || `Row #${entry.index}`}
              </Typography>
            </Box>
            <IconButton aria-label="Close inspector" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>
          <Box
            component="pre"
            sx={{
              ...MONO_SX,
              m: 0,
              p: 2,
              bgcolor: "background.default",
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: "20px",
              flex: 1,
              overflowY: "auto",
            }}
          >
            {JSON.stringify(entry.raw, null, 2)}
          </Box>
        </>
      )}
    </Drawer>
  );
});

export default InspectDrawer;
