import { memo, useDeferredValue, useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { AddRounded, CloseRounded, SearchRounded } from "@mui/icons-material";
import { DRAWER_LIST_SX } from "./styles";

const BlockedRow = memo(function BlockedRow({ domain, blockedBusy, onUnblock }) {
  return (
    <div className="ms-drow">
      <span className="ms-dname" style={{ cursor: "default" }}>
        {domain}
      </span>
      <button
        type="button"
        className="ms-dbtn ms-dbtn-unblock"
        disabled={blockedBusy}
        onClick={() => onUnblock(domain)}
      >
        Unblock
      </button>
    </div>
  );
});

const BlockedDrawer = memo(function BlockedDrawer({
  open,
  onClose,
  blockedDomains,
  systemDomains,
  blockedBusy,
  onBlockDomain,
  onUnblockDomain,
}) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [newBlockInput, setNewBlockInput] = useState("");

  const filtered = useMemo(() => {
    if (!open) return [];
    const needle = deferredSearch.trim().toLowerCase();
    if (!needle) return blockedDomains;
    return blockedDomains.filter((d) => d.toLowerCase().includes(needle));
  }, [open, blockedDomains, deferredSearch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const val = newBlockInput.trim();
    if (!val) return;
    const ok = await onBlockDomain(val);
    if (ok) setNewBlockInput("");
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      ModalProps={{ disableScrollLock: true }}
      transitionDuration={160}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 480 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
          display: "flex",
          flexDirection: "column",
        },
      }}
    >
      {open && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1.5 }}
          >
            <Box>
              <Typography variant="overline" color="text.secondary">
                Blocked base URLs
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="h4">Blocked domains</Typography>
                <Chip label={blockedDomains.length} />
              </Stack>
            </Box>
            <IconButton aria-label="Close blocked domains" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ mb: 2, lineHeight: 1.6 }}
          >
            Changes save directly to{" "}
            <code>scrapers/google-links/urlFilter.js</code> and apply to all
            future scrapes immediately.
          </Typography>

          <Stack
            component="form"
            direction="row"
            spacing={1}
            onSubmit={handleSubmit}
            sx={{ mb: 2 }}
          >
            <TextField
              size="small"
              fullWidth
              placeholder="Paste URL or domain (e.g. exlibris.ch)…"
              value={newBlockInput}
              onChange={(e) => setNewBlockInput(e.target.value)}
              disabled={blockedBusy}
            />
            <Button
              type="submit"
              variant="contained"
              startIcon={<AddRounded />}
              disabled={blockedBusy || !newBlockInput.trim()}
              sx={{ flexShrink: 0 }}
            >
              Block
            </Button>
          </Stack>

          <TextField
            size="small"
            fullWidth
            placeholder="Search blocked list…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded sx={{ fontSize: 17 }} />
                </InputAdornment>
              ),
            }}
            sx={{ mb: 1.5 }}
          />

          <Box sx={DRAWER_LIST_SX}>
            {filtered.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ py: 4, textAlign: "center" }}
              >
                No blocked domains match "{search}".
              </Typography>
            ) : (
              <div className="ms-dlist">
                {filtered.map((domain) => (
                  <BlockedRow
                    key={domain}
                    domain={domain}
                    blockedBusy={blockedBusy}
                    onUnblock={onUnblockDomain}
                  />
                ))}
              </div>
            )}
          </Box>

          <Divider sx={{ my: 2 }} />
          <Box>
            <Typography variant="overline" color="text.secondary">
              Automatic Rules (Always Ignored)
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block", mt: 0.5, lineHeight: 1.6 }}
            >
              All <code>.edu</code>, <code>.gov</code>, <code>.ac.*</code>,
              college/university domains, and system hosts (
              {systemDomains.join(", ")}).
            </Typography>
          </Box>
        </>
      )}
    </Drawer>
  );
});

export default BlockedDrawer;
