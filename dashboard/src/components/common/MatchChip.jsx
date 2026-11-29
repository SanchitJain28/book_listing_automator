import { Chip } from "@mui/material";
import {
  CheckCircleOutlineRounded,
  WarningAmberRounded,
} from "@mui/icons-material";

export default function MatchChip({ value }) {
  const color =
    value === "Matched"
      ? "success"
      : value === "Mismatch"
        ? "warning"
        : "default";
  const icon =
    value === "Matched" ? (
      <CheckCircleOutlineRounded />
    ) : value === "Mismatch" ? (
      <WarningAmberRounded />
    ) : undefined;
  return <Chip label={value} icon={icon} color={color} />;
}
