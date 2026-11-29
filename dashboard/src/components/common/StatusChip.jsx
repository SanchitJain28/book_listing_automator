import { Chip } from "@mui/material";
import {
  BlockRounded,
  CheckCircleOutlineRounded,
  ErrorOutlineRounded,
  HelpOutlineRounded,
  RemoveCircleOutlineRounded,
} from "@mui/icons-material";

const STATUS_META = {
  "In stock": { color: "success", icon: <CheckCircleOutlineRounded /> },
  "Out of stock": { color: "error", icon: <RemoveCircleOutlineRounded /> },
  "Not found": { color: "default", icon: <HelpOutlineRounded /> },
  Unknown: { color: "warning", icon: <HelpOutlineRounded /> },
  Blocked: { color: "warning", icon: <BlockRounded /> },
  Error: { color: "error", icon: <ErrorOutlineRounded /> },
};

export default function StatusChip({ value }) {
  const meta = STATUS_META[value] || { color: "default" };
  return <Chip label={value} color={meta.color} icon={meta.icon} />;
}
