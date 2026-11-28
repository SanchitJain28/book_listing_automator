import { DataGrid } from '@mui/x-data-grid';
import { alpha } from '@mui/material/styles';
import { tokens } from './theme';

// Graphite tokens keep every MUI X DataGrid aligned with the dark design system.
const darkGrid = {
  border: 0,
  color: tokens.text,
  bgcolor: tokens.paper,
  borderColor: tokens.divider,
  fontSize: 13,
  fontVariantNumeric: 'tabular-nums',
  '--DataGrid-containerBackground': tokens.paper,
  '--DataGrid-rowBorderColor': tokens.divider,
  '--DataGrid-t-color-background-base': tokens.paper,
  '--DataGrid-t-color-background-overlay': tokens.raised,
  '--DataGrid-t-color-foreground-base': tokens.text,
  '--DataGrid-t-color-foreground-muted': tokens.textSecondary,
  '--DataGrid-t-color-foreground-disabled': tokens.textDisabled,
  '--DataGrid-t-color-border-base': tokens.divider,
  '--DataGrid-t-header-background-base': tokens.paper,
  '--DataGrid-t-toolbar-background-base': tokens.paper,
  '--DataGrid-t-cell-background-pinned': tokens.paper,
  '& .MuiDataGrid-columnHeaders, & .MuiDataGrid-columnHeader, & .MuiDataGrid-footerContainer': {
    bgcolor: tokens.paper,
    borderColor: tokens.divider,
  },
  '& .MuiDataGrid-columnHeaderTitle': {
    color: tokens.textSecondary,
    fontSize: 13,
    fontWeight: 500,
  },
  '& .MuiDataGrid-cell': {
    color: 'inherit',
    display: 'flex',
    alignItems: 'center',
    borderColor: tokens.divider,
    '&:focus, &:focus-within': {
      outline: `2px solid ${tokens.blue}`,
      outlineOffset: -2,
    },
  },
  '& .MuiDataGrid-columnHeader:focus, & .MuiDataGrid-columnHeader:focus-within': {
    outline: `2px solid ${tokens.blue}`,
    outlineOffset: -2,
  },
  '& .MuiDataGrid-filler, & .MuiDataGrid-overlay, & .MuiDataGrid-toolbar': {
    bgcolor: tokens.paper,
    color: tokens.text,
    borderColor: tokens.divider,
  },
  '& .MuiDataGrid-sortButton': {
    bgcolor: tokens.paper,
    color: tokens.textSecondary,
    '&:hover': { bgcolor: tokens.hover, color: tokens.text },
  },
  '& .MuiDataGrid-columnSeparator': { color: tokens.divider },
  '& .MuiDataGrid-row:hover': { bgcolor: tokens.hover },
  '& .MuiDataGrid-row.Mui-selected': {
    bgcolor: alpha(tokens.blue, 0.1),
    '&:hover': { bgcolor: alpha(tokens.blue, 0.14) },
  },
  '& .MuiTablePagination-root, & .MuiDataGrid-menuIconButton, & .MuiDataGrid-iconButtonContainer': {
    color: tokens.textSecondary,
  },
};

export default function DashboardDataGrid({ sx, columnHeaderHeight = 40, ...props }) {
  return (
    <DataGrid
      columnHeaderHeight={columnHeaderHeight}
      {...props}
      sx={[darkGrid, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    />
  );
}
