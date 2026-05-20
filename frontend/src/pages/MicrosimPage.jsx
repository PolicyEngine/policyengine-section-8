import React, { useEffect, useState } from "react";
import Plot from "react-plotly.js";
import { loadMicrosim, loadMicrosimIndex } from "../lib/api";
import { FIPS_TO_STATE, STATE_NAME } from "../lib/states";
import {
  palette,
  chartLayout,
  plotConfig,
  barTrace,
  choroplethTrace,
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

  if (placeholder) {
    return (
      <div style={cardStyle}>
        <h2>Microsimulation results not yet available</h2>
        <p style={{ color: "var(--pe-color-text-secondary)" }}>
          The microsimulation precompute hasn't been run yet. To generate
          aggregate cost, decile distribution, poverty impact, and state-level
          breakdowns, run:
        </p>
        <pre style={preStyle}>cd microsim && pip install -r requirements.txt && python precompute.py</pre>
      </div>
    );
  }

  if (err) {
    return (
      <div style={{ ...cardStyle, color: "var(--pe-color-error)" }}>
        Error: {err}
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ ...cardStyle, color: "var(--pe-color-text-secondary)" }}>
        Loading microsimulation…
      </div>
    );
  }

  const { aggregate, poverty, deciles, states } = data;

  // -------- chart data prep --------
  const decileChart = {
    data: [
      barTrace({
        x: deciles.map((d) => `D${d.decile}`),
        y: deciles.map((d) => d.avg_voucher),
        hover:
          "<b>Decile %{x}</b><br>Avg voucher: %{y:$,.0f}<extra></extra>",
      }),
    ],
    layout: chartLayout({
      xTitle: "Net-income decile",
      yTitle: "Average annual voucher",
      yFormat: "currency",
    }),
  };

  const povertyChart = {
    data: [
      {
        type: "bar",
        name: "Without Section 8",
        x: ["SPM poverty", "Deep poverty"],
        y: [
          poverty.poverty_rate_no_voucher,
          poverty.deep_poverty_no_voucher,
        ],
        marker: { color: palette.GRAY_LIGHT, line: { width: 0 } },
        hovertemplate:
          "<b>%{x}</b><br>Without Section 8: %{y:.2%}<extra></extra>",
      },
      {
        type: "bar",
        name: "With universal Section 8",
        x: ["SPM poverty", "Deep poverty"],
        y: [poverty.poverty_rate_baseline, poverty.deep_poverty_baseline],
        marker: { color: palette.PRIMARY, line: { width: 0 } },
        hovertemplate:
          "<b>%{x}</b><br>With Section 8: %{y:.2%}<extra></extra>",
      },
    ],
    layout: chartLayout({
      yTitle: "Share of population",
      yFormat: "percent",
      barmode: "group",
      showLegend: true,
    }),
  };

  const stateLocations = states.map(
    (s) => FIPS_TO_STATE[String(parseInt(s.state, 10))],
  );
  const stateLabels = states.map((s) => {
    const code = FIPS_TO_STATE[String(parseInt(s.state, 10))];
    return STATE_NAME[code] || code || s.state;
  });
  const stateText = states.map(
    (s, i) =>
      `<b>${stateLabels[i]}</b><br>Spending: ${fmt.currency0(
        s.total_voucher_spending,
      )}<br>Households assisted: ${fmt.compact(s.households_assisted)}<br>` +
      `Avg voucher: ${fmt.currency0(s.avg_voucher_assisted)}`,
  );
  const mapChart = {
    data: [
      choroplethTrace({
        locations: stateLocations,
        z: states.map((s) => s.total_voucher_spending / 1e9),
        text: stateText,
        colorbarTitle: "$B",
      }),
    ],
    layout: chartLayout({
      geo: { scope: "usa", projection: { type: "albers usa" } },
    }),
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <h2 style={{ margin: 0 }}>Universal Section 8 — {year}</h2>
        {years.length > 1 && (
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            style={{ width: 100 }}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}
      </div>

      <div
        style={{
          background: "var(--pe-color-primary-50)",
          border: "1px solid var(--pe-color-primary-400)",
          borderRadius: "var(--pe-radius-md)",
          padding: 16,
          fontSize: 14,
          color: "var(--pe-color-text-primary)",
        }}
      >
        <b>What this shows:</b> the cost and impact of Section 8 if every
        income-eligible household received their full HUD voucher (universal
        takeup). The model does not simulate the current program's PHA
        waitlists and rationing. Today's program reaches ~2.3M households at
        ~$30B/yr; the universal counterfactual reaches all eligible families.
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 16,
        }}
      >
        <Stat
          label="Total federal spending"
          value={fmt.currency0(aggregate.total_voucher_spending)}
          accent
        />
        <Stat
          label="Households assisted"
          value={fmt.compact(aggregate.households_assisted)}
        />
        <Stat
          label="Average voucher"
          value={fmt.currency0(aggregate.avg_voucher_assisted)}
        />
        <Stat
          label="SPM poverty reduction"
          value={fmt.pct1(poverty.poverty_rate_reduction)}
          sub={`${fmt.pct1(poverty.poverty_rate_no_voucher)} → ${fmt.pct1(
            poverty.poverty_rate_baseline,
          )}`}
        />
      </div>

      <ChartCard
        title="Average voucher by income decile"
        subtitle="Universal Section 8 places benefits in the bottom of the income distribution."
      >
        <Plot
          data={decileChart.data}
          layout={decileChart.layout}
          config={plotConfig}
          useResizeHandler
          style={{ width: "100%", height: CHART_HEIGHT }}
        />
      </ChartCard>

      <ChartCard
        title="Poverty impact"
        subtitle="SPM poverty and deep poverty rates with and without Section 8 vouchers."
      >
        <Plot
          data={povertyChart.data}
          layout={povertyChart.layout}
          config={plotConfig}
          useResizeHandler
          style={{ width: "100%", height: CHART_HEIGHT }}
        />
      </ChartCard>

      <ChartCard
        title="State-level spending"
        subtitle="Total federal voucher dollars by state ($ billions)."
      >
        <Plot
          data={mapChart.data}
          layout={mapChart.layout}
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
            {states.slice(0, 15).map((s, i) => (
              <tr
                key={s.state}
                style={{ borderBottom: "1px solid var(--pe-color-gray-200)" }}
              >
                <td style={td}>{stateLabels[i]}</td>
                <td style={tdRight}>
                  {fmt.currency0(s.total_voucher_spending)}
                </td>
                <td style={tdRight}>{fmt.compact(s.households_assisted)}</td>
                <td style={tdRight}>{fmt.currency0(s.avg_voucher_assisted)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ChartCard>
    </div>
  );
}

// ---------- shared sub-components ----------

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

function ChartCard({ title, subtitle, children }) {
  return (
    <div style={cardStyle}>
      <h3 style={{ margin: "0 0 4px" }}>{title}</h3>
      {subtitle && (
        <div
          style={{
            color: "var(--pe-color-text-secondary)",
            fontSize: 13,
            marginBottom: 12,
          }}
        >
          {subtitle}
        </div>
      )}
      {children}
    </div>
  );
}

function Stat({ label, value, sub, accent }) {
  return (
    <div
      style={{
        ...cardStyle,
        background: accent
          ? "var(--pe-color-primary-50)"
          : "var(--pe-color-bg-primary)",
        borderColor: accent
          ? "var(--pe-color-primary-400)"
          : "var(--pe-color-gray-200)",
      }}
    >
      <div
        style={{
          fontSize: 12,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: "var(--pe-color-text-secondary)",
          fontWeight: 500,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 24,
          fontWeight: 600,
          marginTop: 4,
          color: accent
            ? "var(--pe-color-primary-700)"
            : "var(--pe-color-text-primary)",
          letterSpacing: "-0.02em",
        }}
      >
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
