/**
 * Graphite — dark design system for MUI (v5, v6 and v7).
 *
 * Rules (from dashboard/design/design.html & dashboard/design/theme.ts):
 *   - Light (#EDEDEF) marks the one main action: <Button variant="contained">.
 *   - Blue (primary) marks focus, links, selection, progress. Nothing decorative.
 *   - Depth comes from surfaces + 1px borders. Only menus and dialogs cast a shadow.
 *   - Status is never color alone: pair it with an icon or a word.
 *   - Spacing is theme.spacing(n), 1 = 8px. No raw pixel values in sx.
 */
import type { CSSProperties } from "react";
import { alpha, createTheme } from "@mui/material/styles";

// ── Tokens ───────────────────────────────────────────────────────────────
export const tokens = {
  bg: "#0E0F11", // background.default
  paper: "#151619", // background.paper — cards, tables, app bar
  raised: "#1B1D21", // menus, dialogs, popovers
  divider: "#2A2D33",
  outline: "#3A3D45", // inputs, outlined buttons
  outlineHover: "#50545D",

  text: "#EDEDEF",
  textSecondary: "#A0A3AB",
  textDisabled: "#63666E",

  light: "#EDEDEF", // main action fill
  lightHover: "#D2D3D8",

  blue: "#7AA2F7",
  blueLight: "#A6C1FA",
  blueDark: "#5A87EC",
  blueOnLight: "#2F5FD0", // blue text on light surfaces (snackbar action)

  success: "#52C28A",
  warning: "#E2AE4A",
  error: "#EF6F6A",
  errorHover: "#E5554F",

  tooltip: "#2E3036",
  hover: "rgba(255,255,255,0.05)",
  disabledBg: "rgba(255,255,255,0.08)",
  shadowFloating: "0 8px 24px rgba(0,0,0,0.45)",

  radius: { sm: 4, md: 6, lg: 10 },
  font: {
    sans: '"IBM Plex Sans", -apple-system, "Segoe UI", Roboto, sans-serif',
    mono: '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace',
  },
} as const;

const t = tokens;
const focusRing = { outline: `2px solid ${t.blue}`, outlineOffset: 2 };
type StatusKey =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "error"
  | "info";
const isStatus = (c: unknown): c is StatusKey =>
  ["primary", "secondary", "success", "warning", "error", "info"].includes(
    c as string,
  );

// ── Custom Typography variant: <Typography variant="mono"> ───────────────
declare module "@mui/material/styles" {
  interface TypographyVariants {
    mono: CSSProperties;
  }
  interface TypographyVariantsOptions {
    mono?: CSSProperties;
  }
  interface Palette {
    DataGrid?: {
      bg: string;
      headerBg: string;
      pinnedBg: string;
    };
  }
  interface PaletteOptions {
    DataGrid?: {
      bg: string;
      headerBg: string;
      pinnedBg: string;
    };
  }
}
declare module "@mui/material/Typography" {
  interface TypographyPropsVariantOverrides {
    mono: true;
  }
}

// ── Theme ────────────────────────────────────────────────────────────────
export const theme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: t.blue,
      light: t.blueLight,
      dark: t.blueDark,
      contrastText: t.bg,
    },
    secondary: { main: t.light, dark: t.lightHover, contrastText: t.bg },
    success: { main: t.success, contrastText: t.bg },
    warning: { main: t.warning, contrastText: t.bg },
    error: { main: t.error, dark: t.errorHover, contrastText: t.bg },
    info: { main: t.blue, contrastText: t.bg },
    background: { default: t.bg, paper: t.paper },
    text: {
      primary: t.text,
      secondary: t.textSecondary,
      disabled: t.textDisabled,
    },
    divider: t.divider,
    DataGrid: { bg: t.paper, headerBg: t.paper, pinnedBg: t.paper },
    action: {
      active: t.textSecondary,
      hover: t.hover,
      hoverOpacity: 0.05,
      selected: alpha(t.blue, 0.1),
      selectedOpacity: 0.1,
      disabled: t.textDisabled,
      disabledBackground: t.disabledBg,
      focus: alpha(t.blue, 0.12),
      focusOpacity: 0.12,
    },
  },

  spacing: 8,
  shape: { borderRadius: t.radius.md },

  typography: {
    fontFamily: t.font.sans,
    fontSize: 14,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    fontWeightBold: 600,
    h1: {
      fontSize: 32,
      lineHeight: "40px",
      fontWeight: 600,
      letterSpacing: "-0.01em",
    },
    h2: { fontSize: 24, lineHeight: "32px", fontWeight: 600, letterSpacing: 0 },
    h3: { fontSize: 20, lineHeight: "28px", fontWeight: 600, letterSpacing: 0 },
    h4: { fontSize: 18, lineHeight: "26px", fontWeight: 600, letterSpacing: 0 },
    h5: { fontSize: 16, lineHeight: "24px", fontWeight: 600, letterSpacing: 0 },
    h6: { fontSize: 14, lineHeight: "20px", fontWeight: 600, letterSpacing: 0 },
    subtitle1: {
      fontSize: 16,
      lineHeight: "24px",
      fontWeight: 500,
      letterSpacing: 0,
    },
    subtitle2: {
      fontSize: 14,
      lineHeight: "20px",
      fontWeight: 500,
      letterSpacing: 0,
    },
    body1: {
      fontSize: 14,
      lineHeight: "22px",
      fontWeight: 400,
      letterSpacing: 0,
    },
    body2: {
      fontSize: 13,
      lineHeight: "20px",
      fontWeight: 400,
      letterSpacing: 0,
    },
    button: {
      fontSize: 14,
      lineHeight: "20px",
      fontWeight: 500,
      letterSpacing: 0,
      textTransform: "none",
    },
    caption: {
      fontSize: 12,
      lineHeight: "16px",
      fontWeight: 400,
      letterSpacing: 0,
    },
    overline: {
      fontSize: 11,
      lineHeight: "16px",
      fontWeight: 500,
      letterSpacing: "0.08em",
      textTransform: "uppercase",
    },
    mono: {
      fontFamily: t.font.mono,
      fontSize: 13,
      lineHeight: "20px",
      fontWeight: 400,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: t.bg, color: t.text },
        "::selection": { backgroundColor: alpha(t.blue, 0.35) },
        code: {
          fontFamily: t.font.mono,
          fontSize: "0.92em",
          color: t.text,
          backgroundColor: "rgba(255,255,255,0.06)",
          padding: "1px 5px",
          borderRadius: t.radius.sm,
        },
      },
    },

    MuiTypography: {
      defaultProps: { variantMapping: { mono: "span" } },
    },

    // Surfaces: flat by default, borders instead of shadows
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: "none" },
        outlined: {
          borderColor: t.divider,
          borderRadius: t.radius.lg,
        },
      },
    },
    MuiCard: {
      defaultProps: { variant: "outlined" },
      styleOverrides: { root: { borderRadius: t.radius.lg } },
    },
    MuiAccordion: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundColor: t.paper,
          borderColor: t.divider,
          borderRadius: `${t.radius.lg}px !important`,
          overflow: "hidden",
          "&:before": { display: "none" },
        },
      },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: "default" },
      styleOverrides: {
        root: {
          backgroundColor: t.paper,
          color: t.text,
          borderBottom: `1px solid ${t.divider}`,
        },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: {
          backgroundColor: t.raised,
          color: t.text,
          border: `1px solid ${t.divider}`,
        },
      },
    },

    // Buttons
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: ({ ownerState }) => ({
          borderRadius: t.radius.md,
          whiteSpace: "nowrap",
          "&.Mui-focusVisible": focusRing,
          // Main action: light fill, not blue
          ...(ownerState.variant === "contained" &&
            (ownerState.color ?? "primary") === "primary" && {
              backgroundColor: t.light,
              color: t.bg,
              "&:hover": { backgroundColor: t.lightHover },
            }),
          // Secondary: neutral outline
          ...(ownerState.variant === "outlined" &&
            (ownerState.color ?? "primary") === "primary" && {
              color: t.text,
              borderColor: t.outline,
              "&:hover": {
                borderColor: t.outlineHover,
                backgroundColor: t.hover,
              },
            }),
          // Tertiary: neutral text
          ...(ownerState.variant === "text" &&
            (ownerState.color ?? "primary") === "primary" && {
              color: t.text,
              "&:hover": { backgroundColor: t.hover },
            }),
          "&.Mui-disabled": {
            color: t.textDisabled,
            ...(ownerState.variant === "contained" && {
              backgroundColor: t.disabledBg,
            }),
            ...(ownerState.variant === "outlined" && {
              borderColor: t.divider,
            }),
          },
        }),
        sizeSmall: { height: 32, padding: "0 12px", fontSize: 13 },
        sizeMedium: { height: 36, padding: "0 16px" },
        sizeLarge: { height: 44, padding: "0 20px", fontSize: 15 },
        startIcon: { marginLeft: -4, marginRight: 6 },
        endIcon: { marginLeft: 6, marginRight: -4 },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: t.radius.md,
          color: t.textSecondary,
          "&:hover": { backgroundColor: t.hover, color: t.text },
          "&.Mui-focusVisible": focusRing,
        },
        sizeSmall: { width: 32, height: 32 },
        sizeMedium: { width: 36, height: 36 },
        sizeLarge: { width: 44, height: 44 },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: { borderRadius: t.radius.md },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderColor: t.outline,
          color: t.textSecondary,
          textTransform: "none",
          fontWeight: 500,
          fontSize: 13,
          "&:hover": { backgroundColor: t.hover, color: t.text },
          "&.Mui-selected": {
            backgroundColor: alpha(t.blue, 0.14),
            color: t.text,
            borderColor: alpha(t.blue, 0.45),
            "&:hover": { backgroundColor: alpha(t.blue, 0.2) },
          },
          "&.Mui-focusVisible": focusRing,
        },
      },
    },

    // Text fields: outlined, 40px tall by default
    MuiTextField: {
      defaultProps: { size: "small" },
    },
    MuiFormControl: {
      defaultProps: { size: "small" },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: t.radius.md,
          "& .MuiOutlinedInput-notchedOutline": { borderColor: t.outline },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: t.outlineHover,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: t.blue,
            borderWidth: 2,
          },
          "&.Mui-error .MuiOutlinedInput-notchedOutline": {
            borderColor: t.error,
          },
          "&.Mui-disabled .MuiOutlinedInput-notchedOutline": {
            borderColor: t.divider,
          },
        },
        input: { "&::placeholder": { color: t.textSecondary, opacity: 1 } },
      },
    },
    MuiInputLabel: {
      styleOverrides: { root: { color: t.textSecondary } },
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: { fontSize: 12, lineHeight: "16px", marginTop: 6 },
      },
    },

    // Selection: blue when on, secondary grey when off
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: t.textSecondary,
          "&:hover": { backgroundColor: t.hover },
          "&.Mui-focusVisible": { ...focusRing, borderRadius: t.radius.sm },
        },
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: {
          color: t.textSecondary,
          "&:hover": { backgroundColor: t.hover },
        },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        root: {
          width: 36,
          height: 20,
          padding: 0,
          margin: 10,
          overflow: "visible",
        },
        switchBase: {
          padding: 2,
          "&:hover": { backgroundColor: "transparent" },
          "&.Mui-checked": {
            transform: "translateX(16px)",
            "& .MuiSwitch-thumb": { backgroundColor: t.bg },
            "& + .MuiSwitch-track": { backgroundColor: t.blue, opacity: 1 },
          },
          "&.Mui-focusVisible + .MuiSwitch-track": focusRing,
          "&.Mui-disabled + .MuiSwitch-track": { opacity: 0.4 },
        },
        thumb: {
          width: 16,
          height: 16,
          boxShadow: "none",
          backgroundColor: t.textSecondary,
        },
        track: { borderRadius: 10, backgroundColor: t.outline, opacity: 1 },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: t.radius.md,
          "&:hover": { backgroundColor: t.hover },
          "&.Mui-selected": {
            backgroundColor: alpha(t.blue, 0.12),
            color: t.text,
            "&:hover": { backgroundColor: alpha(t.blue, 0.16) },
          },
          "&.Mui-focusVisible": focusRing,
        },
      },
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          borderRadius: t.radius.md,
          color: t.textSecondary,
          "&:hover": { backgroundColor: t.hover, color: t.text },
          "&.Mui-selected": {
            backgroundColor: alpha(t.blue, 0.14),
            color: t.blue,
            border: `1px solid ${alpha(t.blue, 0.35)}`,
            "&:hover": { backgroundColor: alpha(t.blue, 0.2) },
          },
          "&.Mui-focusVisible": focusRing,
        },
      },
    },

    // Tabs: selected = primary text + blue indicator
    MuiTabs: {
      styleOverrides: {
        root: { minHeight: 48, borderBottom: `1px solid ${t.divider}` },
        indicator: { height: 2 },
        flexContainer: { gap: 24 },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 48,
          minWidth: 0,
          padding: 0,
          color: t.textSecondary,
          "&.Mui-selected": { color: t.text },
          "&.Mui-focusVisible": focusRing,
        },
      },
    },

    // Status & progress
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 4,
          borderRadius: t.radius.sm,
          backgroundColor: t.divider,
        },
        bar: {
          borderRadius: t.radius.sm,
          backgroundColor: t.blue,
        },
      },
    },
    MuiChip: {
      defaultProps: { size: "small" },
      styleOverrides: {
        root: ({ ownerState, theme }) => {
          const color = ownerState.color;
          const main = isStatus(color) ? theme.palette[color].main : null;
          return {
            height: 24,
            borderRadius: t.radius.sm,
            fontSize: 12,
            fontWeight: 500,
            ...(main
              ? {
                  backgroundColor: alpha(main, 0.12),
                  color: main,
                  border: `1px solid ${alpha(main, 0.28)}`,
                }
              : {
                  backgroundColor: "rgba(255,255,255,0.06)",
                  color: t.textSecondary,
                  border: `1px solid ${t.outline}`,
                }),
            "& .MuiChip-icon": {
              color: "inherit",
              fontSize: 14,
              marginLeft: 6,
              marginRight: -2,
            },
            "& .MuiChip-label": { paddingLeft: 8, paddingRight: 8 },
          };
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: ({ ownerState, theme }) => {
          const key = ownerState.color ?? ownerState.severity ?? "success";
          const main = isStatus(key) ? theme.palette[key].main : t.blue;
          return {
            borderRadius: t.radius.md,
            padding: "6px 16px",
            ...((ownerState.variant ?? "standard") === "standard" && {
              backgroundColor: alpha(main, 0.12),
              border: `1px solid ${alpha(main, 0.28)}`,
              color: t.textSecondary,
              "& .MuiAlert-icon": { color: main },
            }),
          };
        },
        message: { fontSize: 13, lineHeight: "20px" },
      },
    },
    MuiAlertTitle: {
      styleOverrides: {
        root: {
          color: t.text,
          fontSize: 14,
          lineHeight: "20px",
          fontWeight: 500,
          marginBottom: 2,
        },
      },
    },

    // Floating surfaces
    MuiPopover: {
      styleOverrides: {
        paper: {
          backgroundColor: t.raised,
          border: `1px solid ${t.divider}`,
          borderRadius: t.radius.lg,
          boxShadow: t.shadowFloating,
        },
      },
    },
    MuiMenu: {
      styleOverrides: { list: { padding: 4 } },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: { minHeight: 36, borderRadius: t.radius.sm, fontSize: 14 },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: t.raised,
          borderColor: t.divider,
          boxShadow: t.shadowFloating,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: t.raised,
          border: `1px solid ${t.divider}`,
          borderRadius: t.radius.lg,
          boxShadow: t.shadowFloating,
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          "&:not(.MuiBackdrop-invisible)": {
            backgroundColor: "rgba(0,0,0,0.6)",
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontSize: 18,
          lineHeight: "26px",
          fontWeight: 600,
          padding: "24px 24px 8px",
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: { padding: "0 24px", color: t.textSecondary },
        dividers: {
          padding: "16px 24px",
          borderColor: t.divider,
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: "24px",
          gap: 8,
          "& > :not(style) ~ :not(style)": { marginLeft: 0 },
        },
      },
    },
    MuiSnackbarContent: {
      styleOverrides: {
        root: {
          backgroundColor: t.light,
          color: t.bg,
          borderRadius: t.radius.md,
          fontSize: 14,
          boxShadow: t.shadowFloating,
          "& .MuiButton-root": { color: t.blueOnLight },
          "& .MuiButton-root:hover": {
            backgroundColor: alpha(t.blueOnLight, 0.08),
          },
        },
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
      styleOverrides: {
        tooltip: {
          backgroundColor: t.tooltip,
          color: t.text,
          fontSize: 12,
          lineHeight: "16px",
          padding: "4px 8px",
          borderRadius: t.radius.sm,
        },
        arrow: { color: t.tooltip },
      },
    },

    // Data
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${t.divider}`,
          padding: "0 16px",
          height: 48,
          fontVariantNumeric: "tabular-nums",
        },
        head: {
          height: 40,
          color: t.textSecondary,
          fontSize: 13,
          fontWeight: 500,
        },
        sizeSmall: { height: 40 },
        paddingCheckbox: { width: 48, paddingLeft: 8 },
      },
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: t.divider } },
    },
    MuiLink: {
      defaultProps: { underline: "hover" },
      styleOverrides: { root: { "&:hover": { color: t.blueLight } } },
    },
  },
});

export default theme;
