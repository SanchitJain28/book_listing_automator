import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Drawer,
  IconButton,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import {
  ArrowOutwardRounded,
  CloseRounded,
  ShieldOutlined,
} from "@mui/icons-material";
import { formatMoney, normalizeRecords } from "../../lib/output";
import { tokens } from "../../theme";
import DetailField from "../common/DetailField";
import MatchChip from "../common/MatchChip";
import StatusChip from "../common/StatusChip";

export default function RecordDrawer({ row, onClose }) {
  const [tab, setTab] = useState(0);

  return (
    <Drawer
      anchor="right"
      open={!!row}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 560 },
          p: 3,
          borderLeft: 1,
          borderColor: "divider",
        },
      }}
    >
      {row && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <Typography variant="overline" color="text.secondary">
              Record inspector
            </Typography>
            <IconButton aria-label="Close record inspector" onClick={onClose}>
              <CloseRounded />
            </IconButton>
          </Stack>
          <Typography variant="h4" sx={{ mt: 1.5 }}>
            {row.title}
          </Typography>
          {!row.table && (
            <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
              {row.author || "Author not provided"}
            </Typography>
          )}
          {!row.table && (
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <StatusChip value={row.status} />
              <MatchChip value={row.match} />
            </Stack>
          )}
          <Tabs
            value={row.table ? 1 : tab}
            onChange={(_, value) => setTab(value)}
            sx={{ mt: 2, mb: 3 }}
          >
            <Tab label="Overview" disabled={row.table} />
            <Tab label="Raw JSON" />
          </Tabs>
          {tab === 0 && !row.table ? (
            <>
              {row.error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                  {row.error}
                </Alert>
              )}
              <Box
                sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}
              >
                <DetailField label="Searched ISBN" mono>
                  {row.isbn}
                </DetailField>
                <DetailField label="Found ISBN" mono>
                  {row.foundIsbn}
                </DetailField>
                <DetailField label="Item price">
                  {formatMoney(row.price, row.currency)}
                </DetailField>
                <DetailField label="Shipping">{row.shipping}</DetailField>
                <DetailField label="Platform">{row.store}</DetailField>
                <DetailField label="Seller">{row.seller}</DetailField>
                <DetailField label="Seller location">
                  {row.sellerAddress}
                </DetailField>
                <DetailField label="Binding">{row.binding}</DetailField>
                <DetailField label="Publisher">{row.publisher}</DetailField>
                <DetailField label="Scraped at">
                  {row.date ? new Date(row.date).toLocaleString() : null}
                </DetailField>
              </Box>
              <Alert
                severity="info"
                icon={<ShieldOutlined fontSize="small" />}
                sx={{ mt: 3 }}
              >
                Match and availability labels reflect the scraper output. They
                have not been independently verified.
              </Alert>
              {row.url && (
                <Button
                  component="a"
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  endIcon={<ArrowOutwardRounded />}
                  variant="outlined"
                  sx={{ mt: 3, alignSelf: "flex-start" }}
                >
                  Open source page
                </Button>
              )}
              {row.offerIndex === null && row.parent.listings?.length > 0 && (
                <Box sx={{ mt: 4 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Seller listings{" "}
                    <Typography
                      component="span"
                      variant="body2"
                      color="text.secondary"
                    >
                      ({row.offerCount})
                    </Typography>
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    Switch to Seller offers in the main table to compare and
                    filter every listing.
                  </Typography>
                  {normalizeRecords([row.parent]).offers.map((offer) => (
                    <Paper
                      key={offer.id}
                      variant="outlined"
                      sx={{ p: 2, mb: 1, bgcolor: "background.paper" }}
                    >
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        spacing={1}
                      >
                        <Typography variant="body2">
                          {offer.seller || "Seller not provided"}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 500,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {formatMoney(offer.price, offer.currency)}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {offer.shipping || "Shipping not provided"} ·{" "}
                        {offer.match}
                      </Typography>
                    </Paper>
                  ))}
                </Box>
              )}
            </>
          ) : (
            <Box
              component="pre"
              sx={{
                fontFamily: tokens.font.mono,
                fontSize: 13,
                lineHeight: "20px",
                m: 0,
                p: 2,
                bgcolor: "background.default",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              }}
            >
              {JSON.stringify(row.raw, null, 2)}
            </Box>
          )}
        </>
      )}
    </Drawer>
  );
}
