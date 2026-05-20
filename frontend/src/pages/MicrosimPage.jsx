import React, { useEffect, useMemo, useState } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  ComposableMap,
  Geographies,
  Geography,
} from "react-simple-maps";
import { scaleLinear } from "d3-scale";

import { loadMicrosim, loadMicrosimIndex } from "../lib/api";
import { FIPS_TO_STATE, STATE_NAME } from "../lib/states";
import {
  palette,
  axisStyle,
  gridStyle,
  tooltipStyle,
  FONT_FAMILY,
  fmt,
} from "../lib/chartTheme";

const US_TOPO =
  "https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json";

const CHART_HEIGHT = 360;
const MAP_HEIGHT = 460;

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
        subtitle="The bottom three deciles of net income receive the majority of voucher dollars."
      >
        <DecileChart deciles={data.deciles} />
      </Section>
      <Section
        eyebrow="Poverty impact"
        title="Section 8 lifts millions out of poverty"
        subtitle="Counterfactual: net income recomputed with HAP removed. Percentage-point change in the Supplemental Poverty Measure rate."
      >
        <PovertyCards poverty={data.poverty} />
      </Section>
      <Section
        eyebrow="Geography"
        title="State-level spending"
        subtitle="Total federal voucher dollars by state, driven by population, income distribution, and local Fair Market Rents."
      >
        <StateMap states={data.states} />
      </Section>
    </div>
  );
}

// =================== sections ===================

function Hero({ data, year, years, setYear }) {
  const { aggregate } = data;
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
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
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
          label="Average voucher"
          value={fmt.currency0(aggregate.avg_voucher_assisted)}
          sub="Per assisted household"
        />
      </div>
    </div>
  );
}

function DecileChart({ deciles }) {
  const data = deciles.map((d) => ({
    decile: `D${d.decile}`,
    voucher: Math.round(d.avg_voucher),
    sharePct: d.share_assisted * 100,
  }));

  const fmtDollar = (n) =>
    n >= 1000 ? `$${Math.round(n / 100) / 10}k` : `$${Math.round(n)}`;

  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
      <ComposedChart
        data={data}
        margin={{ top: 16, right: 32, bottom: 16, left: 8 }}
      >
        <CartesianGrid {...gridStyle} vertical={false} />
        <XAxis
          dataKey="decile"
          tickLine={false}
          axisLine={false}
          tick={axisStyle}
          tickMargin={8}
        />
        <YAxis
          yAxisId="left"
          tickLine={false}
          axisLine={false}
          tick={axisStyle}
          tickFormatter={fmtDollar}
          width={60}
          label={{
            value: "Average voucher",
            angle: -90,
            position: "insideLeft",
            offset: 10,
            style: { fontSize: 12, fill: palette.TEXT_SECONDARY, fontFamily: FONT_FAMILY },
          }}
        />
        <YAxis
          yAxisId="right"
          orientation="right"
          tickLine={false}
          axisLine={false}
          tick={axisStyle}
          tickFormatter={(v) => `${Math.round(v)}%`}
          width={50}
          label={{
            value: "Share assisted",
            angle: 90,
            position: "insideRight",
            offset: 10,
            style: { fontSize: 12, fill: palette.TEXT_SECONDARY, fontFamily: FONT_FAMILY },
          }}
        />
        <Tooltip
          {...tooltipStyle}
          formatter={(value, name) =>
            name === "Average voucher"
              ? fmt.currency0(value)
              : fmt.pct1(value / 100)
          }
        />
        <Legend
          verticalAlign="top"
          height={32}
          iconType="circle"
          wrapperStyle={{
            fontFamily: FONT_FAMILY,
            fontSize: 13,
            color: palette.TEXT_SECONDARY,
          }}
        />
        <Bar
          yAxisId="left"
          dataKey="voucher"
          name="Average voucher"
          fill={palette.PRIMARY}
          radius={[4, 4, 0, 0]}
          maxBarSize={48}
          animationDuration={500}
        />
        <Line
          yAxisId="right"
          type="monotone"
          dataKey="sharePct"
          name="Share assisted"
          stroke={palette.BLUE}
          strokeWidth={2.5}
          dot={{ r: 4, fill: palette.BLUE, strokeWidth: 2, stroke: palette.BG }}
          activeDot={{ r: 6 }}
          animationDuration={500}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function PovertyCards({ poverty }) {
  const items = [
    {
      label: "SPM poverty",
      delta: poverty.poverty_rate_reduction,
      before: poverty.poverty_rate_no_voucher,
      after: poverty.poverty_rate_baseline,
    },
    {
      label: "Deep poverty",
      delta: poverty.deep_poverty_reduction,
      before: poverty.deep_poverty_no_voucher,
      after: poverty.deep_poverty_baseline,
    },
  ];
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: 16,
      }}
    >
      {items.map((it) => (
        <div
          key={it.label}
          style={{
            border: "1px solid var(--pe-color-gray-200)",
            background: "var(--pe-color-primary-50)",
            borderColor: "var(--pe-color-primary-400)",
            borderRadius: "var(--pe-radius-lg)",
            padding: 24,
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: "var(--pe-color-text-secondary)",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            {it.label}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 8,
              marginTop: 8,
            }}
          >
            <span
              style={{
                fontSize: 22,
                color: "var(--pe-color-primary-500)",
                fontWeight: 600,
              }}
            >
              ↓
            </span>
            <span
              style={{
                fontSize: 40,
                fontWeight: 700,
                color: "var(--pe-color-primary-700)",
                letterSpacing: "-0.025em",
                lineHeight: 1,
              }}
            >
              {fmt.pct1(it.delta)}
            </span>
            <span
              style={{
                fontSize: 14,
                color: "var(--pe-color-text-secondary)",
                fontWeight: 500,
              }}
            >
              reduction
            </span>
          </div>
          <div
            style={{
              fontSize: 13,
              color: "var(--pe-color-text-secondary)",
              marginTop: 8,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {fmt.pct2(it.before)} <span style={{ opacity: 0.6 }}>→</span>{" "}
            <b style={{ color: "var(--pe-color-text-primary)", fontWeight: 600 }}>
              {fmt.pct2(it.after)}
            </b>
          </div>
        </div>
      ))}
    </div>
  );
}

function StateMap({ states }) {
  const sorted = useMemo(
    () => [...states].sort((a, b) => b.total_voucher_spending - a.total_voucher_spending),
    [states],
  );

  // Lookup by 2-digit state FIPS string (us-atlas uses padded FIPS).
  const byFips = useMemo(() => {
    const m = new Map();
    for (const s of states) {
      m.set(String(parseInt(s.state, 10)).padStart(2, "0"), s);
    }
    return m;
  }, [states]);

  const maxSpending = useMemo(
    () => Math.max(...states.map((s) => s.total_voucher_spending)),
    [states],
  );
  const colorScale = useMemo(
    () =>
      scaleLinear()
        .domain([0, maxSpending * 0.15, maxSpending * 0.5, maxSpending])
        .range([
          palette.GRAY_50,
          palette.PRIMARY_50,
          palette.PRIMARY,
          palette.PRIMARY_DARK,
        ])
        .clamp(true),
    [maxSpending],
  );

  const [hover, setHover] = useState(null);

  return (
    <>
      <div style={{ position: "relative" }}>
        <ComposableMap
          projection="geoAlbersUsa"
          projectionConfig={{ scale: 1100 }}
          width={980}
          height={MAP_HEIGHT}
          style={{ width: "100%", height: "auto" }}
        >
          <Geographies geography={US_TOPO}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const fips = String(geo.id).padStart(2, "0");
                const row = byFips.get(fips);
                const v = row?.total_voucher_spending ?? 0;
                const fill = row ? colorScale(v) : palette.GRAY_50;
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    onMouseEnter={() => setHover(row || null)}
                    onMouseLeave={() => setHover(null)}
                    style={{
                      default: {
                        fill,
                        stroke: palette.GRID,
                        strokeWidth: 0.5,
                        outline: "none",
                        transition: "fill 160ms",
                      },
                      hover: {
                        fill: palette.PRIMARY_DARK,
                        stroke: palette.BG,
                        strokeWidth: 1,
                        outline: "none",
                        cursor: "pointer",
                      },
                      pressed: { outline: "none" },
                    }}
                  />
                );
              })
            }
          </Geographies>
        </ComposableMap>
        <MapTooltip row={hover} />
        <MapLegend max={maxSpending} colorScale={colorScale} />
      </div>

      <table
        style={{
          width: "100%",
          marginTop: 24,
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
          {sorted.slice(0, 15).map((s) => {
            const code = FIPS_TO_STATE[String(parseInt(s.state, 10))];
            const label = STATE_NAME[code] || code || s.state;
            return (
              <tr
                key={s.state}
                style={{ borderBottom: "1px solid var(--pe-color-gray-200)" }}
              >
                <td style={td}>{label}</td>
                <td style={tdRight}>
                  {fmt.currency0(s.total_voucher_spending)}
                </td>
                <td style={tdRight}>{fmt.compact(s.households_assisted)}</td>
                <td style={tdRight}>{fmt.currency0(s.avg_voucher_assisted)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function MapTooltip({ row }) {
  if (!row) return null;
  const code = FIPS_TO_STATE[String(parseInt(row.state, 10))];
  const label = STATE_NAME[code] || code || row.state;
  return (
    <div
      style={{
        position: "absolute",
        top: 12,
        left: 12,
        background: palette.BG,
        border: `1px solid ${palette.GRID}`,
        borderRadius: 6,
        boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
        padding: "10px 14px",
        fontSize: 13,
        fontFamily: FONT_FAMILY,
        color: palette.TEXT_PRIMARY,
        minWidth: 220,
        pointerEvents: "none",
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{label}</div>
      <Row k="Spending" v={fmt.currency0(row.total_voucher_spending)} bold />
      <Row k="Households assisted" v={fmt.compact(row.households_assisted)} />
      <Row k="Avg voucher" v={fmt.currency0(row.avg_voucher_assisted)} />
    </div>
  );
}

function Row({ k, v, bold }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 16,
        padding: "2px 0",
      }}
    >
      <span style={{ color: palette.TEXT_SECONDARY }}>{k}</span>
      <span style={{ fontWeight: bold ? 600 : 400 }}>{v}</span>
    </div>
  );
}

function MapLegend({ max, colorScale }) {
  const stops = [0, 0.25, 0.5, 0.75, 1];
  return (
    <div
      style={{
        position: "absolute",
        bottom: 12,
        right: 12,
        background: "rgba(255,255,255,0.92)",
        backdropFilter: "blur(4px)",
        border: `1px solid ${palette.GRID}`,
        borderRadius: 6,
        padding: "10px 12px",
        fontSize: 11,
        fontFamily: FONT_FAMILY,
        color: palette.TEXT_SECONDARY,
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <div style={{ fontWeight: 600, color: palette.TEXT_PRIMARY }}>
        Federal spending
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span>$0</span>
        <div
          style={{
            width: 120,
            height: 8,
            borderRadius: 4,
            background: `linear-gradient(to right, ${stops
              .map((s) => colorScale(s * max))
              .join(", ")})`,
          }}
        />
        <span>{fmt.compact(max / 1e9)}B</span>
      </div>
    </div>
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

function HeroStat({ label, value, sub, accent }) {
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
          marginBottom: 6,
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
            : "var(--pe-color-text-primary)",
          letterSpacing: "-0.02em",
          lineHeight: 1.1,
        }}
      >
        {value}
      </div>
      {sub && (
        <div
          style={{
            color: "var(--pe-color-text-secondary)",
            fontSize: 12,
            marginTop: 6,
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
