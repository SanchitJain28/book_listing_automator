import {
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
} from "@mui/material";
import { FilterAltOffRounded, SearchRounded } from "@mui/icons-material";
import { MATCH_OPTIONS, STATUSES } from "../../constants/explorer";
import FilterSelect from "../common/FilterSelect";

export default function ResultsToolbar({
  isTable,
  query,
  onQueryChange,
  status,
  onStatusChange,
  store,
  onStoreChange,
  stores,
  match,
  onMatchChange,
  onResetFilters,
}) {
  return (
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="center"
      sx={{ p: 2, flexWrap: "wrap", rowGap: 1.5 }}
    >
      <TextField
        size="small"
        placeholder="Search title, ISBN, or seller…"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        inputProps={{ "aria-label": "Search results" }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchRounded sx={{ fontSize: 18 }} />
            </InputAdornment>
          ),
        }}
        sx={{ flex: 1, minWidth: 220 }}
      />
      {!isTable && (
        <>
          <FilterSelect
            label="Availability"
            value={status}
            onChange={onStatusChange}
            options={STATUSES}
          />
          <FilterSelect
            label="Platforms"
            value={store}
            onChange={onStoreChange}
            options={stores}
          />
          <FilterSelect
            label="ISBN checks"
            value={match}
            onChange={onMatchChange}
            options={MATCH_OPTIONS}
          />
        </>
      )}
      <Tooltip title="Reset filters">
        <IconButton aria-label="Reset filters" onClick={onResetFilters}>
          <FilterAltOffRounded fontSize="small" />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
