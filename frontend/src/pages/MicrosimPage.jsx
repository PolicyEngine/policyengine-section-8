import React, { useEffect, useState } from "react";
import Plot from "react-plotly.js";
import { loadMicrosim, loadMicrosimIndex } from "../lib/api";
import { FIPS_TO_STATE, STATE_NAME } from "../lib/states";
import {
  palette,
  chartLayout,
  plotConfig,
  transitionConfig,
  dumbbellTrace,
  fmt,
} from "../lib/chartTheme";

const CHART_HEIGHT = 360;
const MAP_HEIGHT = 480;

export default function MicrosimPage() {
  const [years, setYears] = useState([]);
  const [year, setYear] = useState(null);
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [placeholder, setPlaceholder] = useState(false);

  useEffect(() => {
    loadMicrosimIndex()
      .then((idx) => {
        if (idx.placeholder || !idx.years || idx.years.length === 0) {
          setPlaceholder(true);
          return;
        }
        setYears(idx.years);
        setYear(idx.years[idx.years.length - 1]);
      })
      .catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!year) return;
    setData(null);
    loadMicrosim(year)
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [year]);

  if (placeholder) return <PlaceholderCard />;
  if (err) return <ErrorCard message={err} />;
  if (!data)
    return (
      <div style={{ ...cardStyle, color: "var(--pe-color-text-secondary)" }}>
        Loading microsimulation…
      </div>
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <Hero data={data} year={year} years={years} setYear={setYear} />
      <Section
        eyebrow="Distributional impact"
        title="Who would benefit"
        subtitle="The bottom three deciles of the income distribution account for the majority of voucher recipients."
      >
        <DecileChart deciles={data.deciles} />
      </Section>
      <Section
        eyebrow="Poverty impact"
        title="Section 8 lifts millions out of poverty"
        subtitle="Counterfactual: removing vouchers from baseline net income. Distance between the dots shows the percentage-point reduction."
      >
        <PovertyImpact poverty={data.poverty} />
      </Section>
      <Section
        eyebrow="Geography"
        title="State-level spending"
        subtitle="Total federal voucher dollars by state — driven by population, income distribution, and local Fair Market Rents."
      >
        <StateMap states={data.states} />
      </Section>
    </div>
  );
}

// =================== sections ===================

function Hero({ data, year, years, setYear }) {
  const { aggregate, poverty } = data;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <Eyebrow>Universal Section 8 · {year}</Eyebrow>
          <h2 style={{ margin: "4px 0 4px", fontSize: 28 }}>
            What if every eligible family received their voucher?
          </h2>
          <p
            style={{
              margin: 0,
              color: "var(--pe-color-text-secondary)",
              fontSize: 14,
              maxWidth: 720,
            }}
          >
            PolicyEngine models the Housing Choice Voucher program assuming
            universal takeup. Today's program reaches ~2.3M households at ~$30B
            per year; the universal counterfactual would reach all
            income-eligible families.
          </p>
        </div>
        {years.length > 1 && (
          <YearSelect year={year} years={years} setYear={setYear} />
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 12,
        }}
      >
        <HeroStat
          label="Federal spending"
          value={fmt.currency0(aggregate.total_voucher_spending)}
          sub="Annual outlay"
          accent
        />
        <HeroStat
          label="Households assisted"
          value={fmt.compact(aggregate.households_assisted)}
          sub={`Avg ${fmt.currency0(aggregate.avg_voucher_assisted)} per year`}
        />
        <HeroStat
          label="SPM poverty reduction"
          value={`−${fmt.pct1(poverty.poverty_rate_reduction)}`}
          sub={`${fmt.pct1(poverty.poverty_rate_no_voucher)} → ${fmt.pct1(
            poverty.poverty_rate_baseline,
          )}`}
          direction="down"
        />
        <HeroStat
          label="Deep poverty reduction"
          value={`−${fmt.pct1(poverty.deep_poverty_reduction)}`}
          sub={`${fmt.pct1(poverty.deep_poverty_no_voucher)} → ${fmt.pct1(
            poverty.deep_poverty_baseline,
          )}`}
          direction="down"
        />
      </div>
    </div>
  );
}

function DecileChart({ deciles }) {
  const xs = deciles.map((d) => `D${d.decile}`);
  const data = [
    {
      type: "bar",
      x: xs,
      y: deciles.map((d) => d.avg_voucher),
      name: "Average voucher",
      marker: { color: palette.PRIMARY, line: { width: 0 } },
      hovertemplate:
        "<b>Decile %{x}</b><br>Average voucher: <b>%{y:$,.0f}</b><extra></extra>",
      yaxis: "y",
    },
    {
      type: "scatter",
      mode: "lines+markers",
      x: xs,
      y: deciles.map((d) => d.share_assisted * 100),
      name: "Share assisted",
      yaxis: "y2",
      line: { color: palette.BLUE, width: 2.5, shape: "spline", smoothing: 0.6 },
      marker: {
        color: palette.BLUE,
        size: 7,
        line: { color: palette.BG, width: 2 },
      },
      hovertemplate:
        "<b>Decile %{x}</b><br>Share assisted: <b>%{y:.1f}%</b><extra></extra>",
    },
  ];
  const layout = chartLayout({
    xTitle: "Net-income decile",
    yTitle: "Average annual voucher",
    yFormat: "currency",
    showLegend: true,
  });
  layout.yaxis2 = {
    overlaying: "y",
    side: "right",
    title: { text: "Share of decile assisted", standoff: 12 },
    tickformat: ".0f",
    ticksuffix: "%",
    showgrid: false,
    tickfont: { family: "Inter", size: 12, color: palette.TEXT_SECONDARY },
    titlefont: { family: "Inter", size: 13, color: palette.TEXT_SECONDARY },
    rangemode: "tozero",
    zeroline: false,
  };
  layout.hovermode = "x unified";
  layout.transition = transitionConfig;
  layout.margin = { l: 64, r: 60, t: 20, b: 60 };

  return (
    <Plot
      data={data}
      layout={layout}
      config={plotConfig}
      useResizeHandler
      style={{ width: "100%", height: CHART_HEIGHT }}
    />
  );
}

function PovertyImpact({ poverty }) {
  const labels = ["SPM poverty", "Deep poverty"];
  const xStart = [
    poverty.poverty_rate_no_voucher,
    poverty.deep_poverty_no_voucher,
  ];
  const xEnd = [poverty.poverty_rate_baseline, poverty.deep_poverty_baseline];

  const traces = dumbbellTrace({
    y: labels,
    xStart,
    xEnd,
    name: { start: "Without Section 8", end: "With universal Section 8" },
    colorStart: palette.GRAY,
    colorEnd: palette.PRIMARY,
    hoverStart:
      "<b>%{y}</b><br>Without Section 8: <b>%{x:.2%}</b><extra></extra>",
    hoverEnd:
      "<b>%{y}</b><br>With universal Section 8: <b>%{x:.2%}</b><extra></extra>",
  });

  const annotations = labels.map((label, i) => ({
    x: (xStart[i] + xEnd[i]) / 2,
    y: label,
    text: `↓ ${fmt.pct1(xStart[i] - xEnd[i])}`,
    showarrow: false,
    bgcolor: palette.BG,
    bordercolor: palette.PRIMARY,
    borderwidth: 1,
    borderpad: 4,
    font: { family: "Inter", size: 12, color: palette.PRIMARY_DARK },
    yshift: -24,
  }));

  const layout = chartLayout({
    xFormat: "percent",
    showLegend: true,
    margin: { l: 130, r: 40, t: 20, b: 60 },
  });
  layout.xaxis.range = [0, Math.max(...xStart) * 1.15];
  layout.yaxis.automargin = true;
  layout.yaxis.categoryorder = "array";
  layout.yaxis.categoryarray = [...labels].reverse();
  layout.annotations = annotations;
  layout.transition = transitionConfig;

  return (
    <Plot
      data={traces}
      layout={layout}
      config={plotConfig}
      useResizeHandler
      style={{ width: "100%", height: 260 }}
    />
  );
}

function StateMap({ states }) {
  const sorted = [...states].sort(
    (a, b) => b.total_voucher_spending - a.total_voucher_spending,
  );
  const locations = sorted.map(
    (s) => FIPS_TO_STATE[String(parseInt(s.state, 10))],
  );
  const labels = sorted.map((s) => {
    const code = FIPS_TO_STATE[String(parseInt(s.state, 10))];
    return STATE_NAME[code] || code || s.state;
  });
  const text = sorted.map(
    (s, i) =>
      `<b>${labels[i]}</b><br>Spending: <b>${fmt.currency0(
        s.total_voucher_spending,
      )}</b><br>Households assisted: ${fmt.compact(
        s.households_assisted,
      )}<br>Avg voucher: ${fmt.currency0(s.avg_voucher_assisted)}`,
  );

  const data = [
    {
      type: "choropleth",
      locationmode: "USA-states",
      locations,
      z: sorted.map((s) => s.total_voucher_spending / 1e9),
      text,
      hovertemplate: "%{text}<extra></extra>",
      colorscale: [
        [0, "#F9FAFB"],
        [0.25, "#E6FFFA"],
        [0.6, palette.PRIMARY],
        [1, palette.PRIMARY_DARK],
      ],
      marker: { line: { color: palette.GRID, width: 0.5 } },
      colorbar: {
        title: {
          text: "$ billions",
          font: { family: "Inter", size: 12, color: palette.TEXT_SECONDARY },
        },
        tickfont: { family: "Inter", size: 11, color: palette.TEXT_SECONDARY },
        tickformat: ".1f",
        thickness: 10,
        len: 0.7,
        outlinewidth: 0,
        x: 1,
        xpad: 0,
      },
    },
  ];
  const layout = chartLayout({
    geo: { scope: "usa", projection: { type: "albers usa" } },
  });
  layout.transition = transitionConfig;

  return (
    <>
      <Plot
        data={data}
        layout={layout}
        config={plotConfig}
        useResizeHandler
        style={{ width: "100%", height: MAP_HEIGHT }}
      />
      <table
        style={{
          width: "100%",
          marginTop: 16,
          fontSize: 14,
          borderCollapse: "collapse",
        }}
      >
        <thead>
          <tr style={{ borderBottom: "2px solid var(--pe-color-gray-700)" }}>
            <th style={th}>State</th>
            <th style={thRight}>Spending</th>
            <th style={thRight}>Households assisted</th>
            <th style={thRight}>Avg voucher</th>
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, 15).map((s, i) => (
            <tr
              key={s.state}
              style={{ borderBottom: "1px solid var(--pe-color-gray-200)" }}
            >
              <td style={td}>{labels[i]}</td>
              <td style={tdRight}>{fmt.currency0(s.total_voucher_spending)}</td>
              <td style={tdRight}>{fmt.compact(s.households_assisted)}</td>
              <td style={tdRight}>{fmt.currency0(s.avg_voucher_assisted)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// =================== reusable bits ===================

function Section({ eyebrow, title, subtitle, children }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h3 style={{ margin: "2px 0 4px", fontSize: 20 }}>{title}</h3>
        {subtitle && (
          <p
            style={{
              margin: 0,
              color: "var(--pe-color-text-secondary)",
              fontSize: 14,
              maxWidth: 720,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
      <div style={cardStyle}>{children}</div>
    </section>
  );
}

function Eyebrow({ children }) {
  return (
    <div
      style={{
        fontSize: 11,
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        fontWeight: 600,
        color: "var(--pe-color-primary-600)",
      }}
    >
      {children}
    </div>
  );
}

function HeroStat({ label, value, sub, accent, direction }) {
  const arrow =
    direction === "down" ? "↓" : direction === "up" ? "↑" : null;
  return (
    <div
      style={{
        ...cardStyle,
        padding: 20,
        background: accent
          ? "var(--pe-color-primary-50)"
          : "var(--pe-color-bg-primary)",
        borderColor: accent
          ? "var(--pe-color-primary-400)"
          : "var(--pe-color-gray-200)",
        transition: "transform 160ms, box-shadow 160ms",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.06)";
        e.currentTarget.style.transform = "translateY(-1px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "none";
        e.currentTarget.style.transform = "translateY(0)";
      }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 500,
          color: "var(--pe-color-text-secondary)",
          marginBottom: 4,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 28,
          fontWeight: 600,
          color: accent
            ? "var(--pe-color-primary-700)"
            : direction === "down"
              ? "var(--pe-color-primary-600)"
              : "var(--pe-color-text-primary)",
          letterSpacing: "-0.02em",
          lineHeight: 1.1,
          display: "flex",
          alignItems: "baseline",
          gap: 6,
        }}
      >
        {arrow && (
          <span style={{ fontSize: 18, color: "var(--pe-color-primary-500)" }}>
            {arrow}
          </span>
        )}
        {value}
      </div>
      {sub && (
        <div
          style={{
            color: "var(--pe-color-text-secondary)",
            fontSize: 12,
            marginTop: 4,
          }}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

function YearSelect({ year, years, setYear }) {
  return (
    <select
      value={year}
      onChange={(e) => setYear(Number(e.target.value))}
      style={{
        width: 110,
        padding: "8px 10px",
        borderRadius: "var(--pe-radius-md)",
        border: "1px solid var(--pe-color-gray-200)",
        background: "var(--pe-color-bg-primary)",
      }}
    >
      {years.map((y) => (
        <option key={y} value={y}>
          {y}
        </option>
      ))}
    </select>
  );
}

function PlaceholderCard() {
  return (
    <div style={cardStyle}>
      <h2>Microsimulation results not yet available</h2>
      <p style={{ color: "var(--pe-color-text-secondary)" }}>
        Run the precompute:
      </p>
      <pre style={preStyle}>
        cd microsim && pip install -r requirements.txt && python precompute.py
      </pre>
    </div>
  );
}

function ErrorCard({ message }) {
  return (
    <div style={{ ...cardStyle, color: "var(--pe-color-error)" }}>
      Error: {message}
    </div>
  );
}

// =================== styles ===================

const cardStyle = {
  background: "var(--pe-color-bg-primary)",
  border: "1px solid var(--pe-color-gray-200)",
  borderRadius: "var(--pe-radius-lg)",
  padding: 24,
};

const preStyle = {
  background: "var(--pe-color-gray-100)",
  padding: 12,
  borderRadius: "var(--pe-radius-md)",
  fontSize: 13,
  overflow: "auto",
  fontFamily: "var(--pe-font-family-mono)",
};

const th = {
  textAlign: "left",
  padding: "8px 0",
  fontWeight: 600,
  color: "var(--pe-color-text-secondary)",
  fontSize: 13,
};
const thRight = { ...th, textAlign: "right" };
const td = { padding: "8px 0" };
const tdRight = { padding: "8px 0", textAlign: "right" };
