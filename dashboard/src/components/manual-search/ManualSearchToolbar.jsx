import {
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { FilterAltOffRounded, SearchRounded } from "@mui/icons-material";
import { PAGE_SIZES, SELECT_MENU_PROPS } from "../../constants/manualSearch";

export default function ManualSearchToolbar({
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  domainFilter,
  onDomainFilterChange,
  activeDomains,
  pageSize,
  onPageSizeChange,
  hideBlocked,
  onHideBlockedChange,
  onResetFilters,
}) {
  const safeDomainValue =
    domainFilter === "all" ||
    activeDomains.some((d) => d.domain === domainFilter)
      ? domainFilter
      : "all";

  return (
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="center"
      sx={{ p: 2, flexWrap: "wrap", rowGap: 1.5 }}
    >
      <TextField
        size="small"
        placeholder="Search ISBN, book title, URL, or domain…"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchRounded sx={{ fontSize: 18 }} />
            </InputAdornment>
          ),
        }}
        sx={{ flex: 1, minWidth: 220 }}
      />
      <FormControl size="small" sx={{ minWidth: 140 }}>
        <InputLabel>Status</InputLabel>
        <Select
          label="Status"
          MenuProps={SELECT_MENU_PROPS}
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
        >
          <MenuItem value="all">All statuses</MenuItem>
          <MenuItem value="With links">With links</MenuItem>
          <MenuItem value="No links">No links</MenuItem>
          <MenuItem value="Error">Errors</MenuItem>
        </Select>
      </FormControl>
      <FormControl size="small" sx={{ minWidth: 195 }}>
        <InputLabel>Domain</InputLabel>
        <Select
          label="Domain"
          MenuProps={SELECT_MENU_PROPS}
          value={safeDomainValue}
          onChange={(e) => onDomainFilterChange(e.target.value)}
        >
          <MenuItem value="all">All domains ({activeDomains.length})</MenuItem>
          {activeDomains.map((d) => (
            <MenuItem key={d.domain} value={d.domain}>
              {d.domain} ({d.count})
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <FormControl size="small" sx={{ minWidth: 100 }}>
        <InputLabel>Per page</InputLabel>
        <Select
          label="Per page"
          MenuProps={SELECT_MENU_PROPS}
          value={pageSize}
          onChange={(e) => onPageSizeChange(e.target.value)}
        >
          {PAGE_SIZES.map((sz) => (
            <MenuItem key={sz} value={sz}>
              {sz}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={hideBlocked}
            onChange={(e) => onHideBlockedChange(e.target.checked)}
          />
        }
        label={
          <Typography variant="caption" color="text.secondary">
            Hide blocked
          </Typography>
        }
        sx={{ ml: 0.5 }}
      />
      <Tooltip title="Reset filters">
        <IconButton aria-label="Reset filters" onClick={onResetFilters}>
          <FilterAltOffRounded fontSize="small" />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
