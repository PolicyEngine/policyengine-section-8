// PolicyEngine chart theme for Plotly.
// Single source of truth — mirrors @policyengine/design-system + the Python
// `format_fig` helper used in our blog posts and apps.

export const palette = {
  PRIMARY: "#319795",
  PRIMARY_DARK: "#285E61",
  BLUE: "#026AA2",
  BLUE_LIGHT: "#0EA5E9",
  GRAY: "#4B5563",
  GRAY_LIGHT: "#E2E8F0",
  ERROR: "#EF4444",
  SUCCESS: "#22C55E",
  TEXT_PRIMARY: "#000000",
  TEXT_SECONDARY: "#5A5A5A",
  GRID: "#E2E8F0",
  BG: "#FFFFFF",
};

// Multi-series order matches the design system's chart conventions.
export const seriesColors = [
  palette.PRIMARY,
  palette.BLUE,
  palette.PRIMARY_DARK,
  palette.BLUE_LIGHT,
  palette.GRAY,
];

export const LOGO_URL =
  "https://raw.githubusercontent.com/PolicyEngine/policyengine-app-v2/main/app/public/assets/logos/policyengine/teal-square.png";

export const chartFont = {
  family: "Inter, system-ui, -apple-system, sans-serif",
  color: palette.TEXT_PRIMARY,
  size: 13,
};

// Hover labels — white card, dark text, subtle border, Inter font.
export const hoverLabel = {
  bgcolor: palette.BG,
  bordercolor: palette.GRID,
  font: { family: chartFont.family, color: palette.TEXT_PRIMARY, size: 13 },
  align: "left",
};

// Smooth transitions when data changes (year toggle, filter).
export const transitionConfig = {
  duration: 350,
  easing: "cubic-in-out",
};

// Helpers for building dumbbell / slope charts (used for poverty impact).
export function dumbbellTrace({ y, xStart, xEnd, name, colorStart, colorEnd, hoverStart, hoverEnd }) {
  return [
    // Connecting line behind the dots
    {
      type: "scatter",
      mode: "lines",
      x: xStart.flatMap((s, i) => [s, xEnd[i], null]),
      y: y.flatMap((label) => [label, label, null]),
      line: { color: palette.GRAY_LIGHT, width: 4 },
      hoverinfo: "skip",
      showlegend: false,
    },
    {
      type: "scatter",
      mode: "markers",
      x: xStart,
      y,
      name: name?.start || "Start",
      marker: { color: colorStart || palette.GRAY, size: 14, line: { width: 0 } },
      hovertemplate: hoverStart || "%{y}: %{x:.2%}<extra>Without</extra>",
    },
    {
      type: "scatter",
      mode: "markers",
      x: xEnd,
      y,
      name: name?.end || "End",
      marker: { color: colorEnd || palette.PRIMARY, size: 14, line: { width: 0 } },
      hovertemplate: hoverEnd || "%{y}: %{x:.2%}<extra>With</extra>",
    },
  ];
}

export const plotConfig = {
  displayModeBar: false,
  responsive: true,
  doubleClick: false,
};

// Format helpers used by axes and hover templates.
export const fmt = {
  currency0: (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n),
  pct1: (n) =>
    new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(n),
  compact: (n) =>
    new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n),
};

const baseAxis = {
  gridcolor: palette.GRID,
  linecolor: palette.GRID,
  zerolinecolor: palette.GRID,
  tickfont: { family: chartFont.family, size: 12, color: palette.TEXT_SECONDARY },
  titlefont: { family: chartFont.family, size: 13, color: palette.TEXT_SECONDARY },
  showline: false,
  ticks: "",
};

/**
 * Build a PolicyEngine-themed Plotly layout.
 *
 * @param {object} opts
 *   - title:       optional plot title (sentence case)
 *   - xTitle:      x-axis title
 *   - yTitle:      y-axis title
 *   - yFormat:     "currency" | "percent" | "compact" | undefined
 *   - xFormat:     same options as yFormat
 *   - barmode:     "group" | "stack" | undefined
 *   - showLegend:  boolean (default false for single-series, true for multi)
 *   - watermark:   boolean (default true) — place PolicyEngine logo bottom-right
 *   - geo:         optional Plotly geo config (for choropleth)
 *   - margin:      override default margins
 */
export function chartLayout(opts = {}) {
  const {
    title,
    xTitle,
    yTitle,
    yFormat,
    xFormat,
    barmode,
    showLegend = false,
    watermark = true,
    geo,
    margin,
  } = opts;

  const fmtMap = {
    currency: { tickprefix: "$", tickformat: ",.0f" },
    percent: { tickformat: ".0%" },
    compact: { tickformat: ".2s" },
  };

  const layout = {
    font: chartFont,
    paper_bgcolor: palette.BG,
    plot_bgcolor: palette.BG,
    margin: margin || { l: 64, r: 24, t: title ? 40 : 20, b: 60 },
    hoverlabel: hoverLabel,
    showlegend: showLegend,
    legend: {
      orientation: "h",
      yanchor: "bottom",
      y: 1.02,
      xanchor: "left",
      x: 0,
      font: { family: chartFont.family, size: 12, color: palette.TEXT_SECONDARY },
      bgcolor: "rgba(0,0,0,0)",
    },
    xaxis: {
      ...baseAxis,
      title: xTitle ? { text: xTitle } : undefined,
      ...(xFormat ? fmtMap[xFormat] : {}),
    },
    yaxis: {
      ...baseAxis,
      title: yTitle ? { text: yTitle } : undefined,
      ...(yFormat ? fmtMap[yFormat] : {}),
    },
    images: watermark
      ? [
          {
            source: LOGO_URL,
            xref: "paper",
            yref: "paper",
            x: 1,
            y: -0.18,
            sizex: 0.07,
            sizey: 0.07,
            xanchor: "right",
            yanchor: "bottom",
            opacity: 0.85,
          },
        ]
      : undefined,
  };

  if (title) {
    layout.title = {
      text: title,
      font: { family: chartFont.family, size: 16, color: palette.TEXT_PRIMARY },
      x: 0,
      xanchor: "left",
    };
  }

  if (barmode) layout.barmode = barmode;
  if (geo) {
    layout.geo = {
      bgcolor: "rgba(0,0,0,0)",
      showframe: false,
      showcoastlines: false,
      showlakes: false,
      ...geo,
    };
    // Choropleths don't need x/y axes
    delete layout.xaxis;
    delete layout.yaxis;
    layout.margin = margin || { l: 0, r: 0, t: 20, b: 40 };
  }

  return layout;
}

/** Single-series teal bar trace. */
export function barTrace({ x, y, name, color = palette.PRIMARY, hover }) {
  return {
    type: "bar",
    x,
    y,
    name,
    marker: { color, line: { width: 0 } },
    hovertemplate: hover || "%{x}<br>%{y}<extra></extra>",
  };
}

/** Choropleth trace with teal sequential scale. */
export function choroplethTrace({ locations, z, text, hover, colorbarTitle }) {
  return {
    type: "choropleth",
    locationmode: "USA-states",
    locations,
    z,
    text,
    colorscale: [
      [0, "#F2F4F7"],
      [0.5, palette.PRIMARY],
      [1, palette.PRIMARY_DARK],
    ],
    marker: { line: { color: palette.GRID, width: 0.5 } },
    colorbar: {
      title: { text: colorbarTitle || "", font: chartFont },
      tickfont: { family: chartFont.family, size: 12, color: palette.TEXT_SECONDARY },
      thickness: 12,
      len: 0.7,
      outlinewidth: 0,
    },
    hovertemplate: hover || "%{text}<extra></extra>",
  };
}
