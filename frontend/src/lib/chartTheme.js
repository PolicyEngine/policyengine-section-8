// PolicyEngine chart theme — palette, formatters, recharts-ready tokens.

export const palette = {
  PRIMARY_50: "#E6FFFA",
  PRIMARY_400: "#38B2AC",
  PRIMARY: "#319795",
  PRIMARY_600: "#2C7A7B",
  PRIMARY_DARK: "#285E61",
  BLUE: "#026AA2",
  BLUE_LIGHT: "#0EA5E9",
  GRAY: "#4B5563",
  GRAY_LIGHT: "#E2E8F0",
  GRAY_50: "#F9FAFB",
  GRAY_100: "#F2F4F7",
  ERROR: "#EF4444",
  SUCCESS: "#22C55E",
  TEXT_PRIMARY: "#000000",
  TEXT_SECONDARY: "#5A5A5A",
  TEXT_TERTIARY: "#9CA3AF",
  GRID: "#E2E8F0",
  BG: "#FFFFFF",
};

export const seriesColors = [
  palette.PRIMARY,
  palette.BLUE,
  palette.PRIMARY_DARK,
  palette.BLUE_LIGHT,
  palette.GRAY,
];

export const FONT_FAMILY =
  "Inter, system-ui, -apple-system, sans-serif";

// Recharts-shared style tokens.
export const axisStyle = {
  fontFamily: FONT_FAMILY,
  fontSize: 12,
  fill: palette.TEXT_SECONDARY,
};

export const gridStyle = {
  stroke: palette.GRID,
  strokeDasharray: "3 3",
};

export const tooltipStyle = {
  contentStyle: {
    background: palette.BG,
    border: `1px solid ${palette.GRID}`,
    borderRadius: 6,
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    color: palette.TEXT_PRIMARY,
    boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
    padding: "8px 12px",
  },
  labelStyle: {
    fontWeight: 600,
    marginBottom: 4,
    color: palette.TEXT_PRIMARY,
  },
  itemStyle: {
    color: palette.TEXT_PRIMARY,
    padding: "2px 0",
  },
  cursor: { fill: "rgba(49,151,149,0.06)" },
};

// Format helpers used by axes and tooltips.
export const fmt = {
  currency0: (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n ?? 0),
  pct1: (n) =>
    new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(n ?? 0),
  pct2: (n) =>
    new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 2,
    }).format(n ?? 0),
  compact: (n) =>
    new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n ?? 0),
  number0: (n) =>
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n ?? 0),
};
