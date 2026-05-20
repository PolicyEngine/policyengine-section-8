import React, { useEffect, useMemo, useState } from "react";
import { calculateHousehold, loadCounties } from "../lib/api";
import { STATES } from "../lib/states";

const YEARS = [2024, 2025, 2026];

const fmt = (n) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

export default function HouseholdPage() {
  const [year, setYear] = useState(2026);
  const [state, setState] = useState("CA");
  const [countyFips, setCountyFips] = useState("06037"); // Los Angeles County
  const [counties, setCounties] = useState({});
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(1);
  const [headAge, setHeadAge] = useState(35);
  const [employmentIncome, setEmploymentIncome] = useState(20000);
  const [rent, setRent] = useState(24000);
  const [utilities, setUtilities] = useState(2400);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    loadCounties().then(setCounties).catch(() => {});
  }, []);

  const stateCounties = useMemo(() => counties[state] || [], [counties, state]);

  // When state changes, reset county to first available
  useEffect(() => {
    if (stateCounties.length === 0) return;
    if (!stateCounties.find((c) => c.fips === countyFips)) {
      setCountyFips(stateCounties[0].fips);
    }
  }, [stateCounties, countyFips]);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const people = [
        {
          age: Number(headAge),
          employment_income: Number(employmentIncome),
          is_head: true,
        },
      ];
      for (let i = 1; i < adults; i++) {
        people.push({ age: 35, employment_income: 0, is_spouse: i === 1 });
      }
      for (let i = 0; i < children; i++) {
        people.push({ age: 8, employment_income: 0, is_dependent: true });
      }
      const filing_status = adults >= 2 ? "JOINT" : "SINGLE";
      const data = await calculateHousehold({
        year: Number(year),
        state_code: state,
        county_fips: countyFips || null,
        filing_status,
        people,
        rent: Number(rent),
        utilities: Number(utilities),
      });
      setResult(data);
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr)",
        gap: 32,
      }}
    >
      <form onSubmit={onSubmit} style={cardStyle}>
        <h2>Household details</h2>

        <div style={rowStyle}>
          <Field label="Year">
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
          <Field label="State">
            <select value={state} onChange={(e) => setState(e.target.value)}>
              {STATES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="County (drives HUD Fair Market Rent)">
          <select
            value={countyFips}
            onChange={(e) => setCountyFips(e.target.value)}
            disabled={stateCounties.length === 0}
          >
            {stateCounties.length === 0 && <option>Loading counties…</option>}
            {stateCounties.map((c) => (
              <option key={c.fips} value={c.fips}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <div style={rowStyle}>
          <Field label="Adults">
            <input
              type="number"
              min={1}
              max={8}
              value={adults}
              onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))}
            />
          </Field>
          <Field label="Children">
            <input
              type="number"
              min={0}
              max={8}
              value={children}
              onChange={(e) => setChildren(Math.max(0, Number(e.target.value)))}
            />
          </Field>
          <Field label="Head age">
            <input
              type="number"
              min={18}
              max={100}
              value={headAge}
              onChange={(e) => setHeadAge(Number(e.target.value))}
            />
          </Field>
        </div>

        <Field label="Head employment income (annual)">
          <input
            type="number"
            min={0}
            value={employmentIncome}
            onChange={(e) => setEmploymentIncome(Number(e.target.value))}
          />
        </Field>

        <div style={rowStyle}>
          <Field label="Annual rent (contract)">
            <input
              type="number"
              min={0}
              value={rent}
              onChange={(e) => setRent(Number(e.target.value))}
            />
          </Field>
          <Field label="Annual utilities (tenant-paid)">
            <input
              type="number"
              min={0}
              value={utilities}
              onChange={(e) => setUtilities(Number(e.target.value))}
            />
          </Field>
        </div>

        <button type="submit" disabled={loading} style={primaryButton(loading)}>
          {loading && <span className="pe-spinner" aria-hidden="true" />}
          {loading ? "Calculating…" : "Calculate voucher"}
        </button>

        {error && (
          <div
            style={{
              color: "var(--pe-color-error)",
              marginTop: 12,
              fontSize: 13,
              padding: 12,
              background: "rgba(239,68,68,0.07)",
              borderRadius: "var(--pe-radius-md)",
            }}
          >
            {error}
          </div>
        )}
      </form>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {loading && (
          <div
            style={{
              ...cardStyle,
              display: "flex",
              alignItems: "center",
              gap: 12,
              color: "var(--pe-color-text-secondary)",
            }}
          >
            <span className="pe-spinner pe-spinner--dark" aria-hidden="true" />
            Running PolicyEngine simulation…
          </div>
        )}
        {!loading && !result && !error && (
          <div style={{ ...cardStyle, color: "var(--pe-color-text-secondary)" }}>
            Enter household details and select <b>Calculate voucher</b>. Results
            show eligibility, the monthly housing assistance payment, and the
            total tenant payment.
          </div>
        )}
        {result && (
          <>
            <div
              style={{
                ...cardStyle,
                borderTop: `4px solid ${
                  result.eligible
                    ? "var(--pe-color-primary-500)"
                    : "var(--pe-color-error)"
                }`,
              }}
            >
              <Label>Eligibility</Label>
              <div style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>
                {result.eligible ? "Eligible" : "Not eligible"}
              </div>
              <div
                style={{
                  color: "var(--pe-color-text-secondary)",
                  fontSize: 14,
                  marginTop: 4,
                }}
              >
                {result.income_level}
              </div>
            </div>

            {result.coverage_notice && (
              <div
                style={{
                  background: "rgba(254,198,1,0.12)",
                  border: "1px solid var(--pe-color-warning)",
                  borderRadius: "var(--pe-radius-md)",
                  padding: 12,
                  fontSize: 13,
                  color: "var(--pe-color-text-primary)",
                }}
              >
                <b>Coverage note:</b> {result.coverage_notice}
              </div>
            )}

            <div
              style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
            >
              <Stat
                label="Voucher (monthly)"
                value={fmt(result.voucher_monthly)}
                sub={`${fmt(result.voucher_annual)} per year`}
                accent
              />
              <Stat
                label="Tenant payment (monthly)"
                value={fmt(result.ttp_monthly)}
                sub={`${fmt(result.ttp_annual)} per year`}
              />
              <Stat
                label="Fair market rent (monthly)"
                value={fmt(result.fair_market_rent_monthly)}
                sub={`HUD area FMR · ${fmt(result.fair_market_rent_annual)}/yr`}
              />
              <Stat
                label="Payment standard (monthly)"
                value={fmt(result.payment_standard_monthly)}
                sub={`${fmt(result.payment_standard_annual)} per year`}
              />
              <Stat
                label="HUD adjusted income"
                value={fmt(result.adjusted_income)}
                sub={`Annual income ${fmt(result.annual_income)}`}
              />
            </div>

            <div style={cardStyle}>
              <h3>How the voucher is calculated</h3>
              <table
                style={{ width: "100%", fontSize: 14, borderCollapse: "collapse" }}
              >
                <tbody>
                  <Row
                    label="Gross rent (contract rent + utilities)"
                    value={fmt(result.gross_rent_annual)}
                  />
                  <Row
                    label="Payment standard (annual)"
                    value={fmt(result.payment_standard_annual)}
                  />
                  <Row
                    label="HUD adjusted income"
                    value={fmt(result.adjusted_income)}
                  />
                  <Row
                    label="Total tenant payment (TTP)"
                    value={fmt(result.ttp_annual)}
                  />
                  <Row
                    label="Voucher = min(payment standard, gross rent) − TTP"
                    value={fmt(result.voucher_annual)}
                    bold
                  />
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const cardStyle = {
  background: "var(--pe-color-bg-primary)",
  border: "1px solid var(--pe-color-gray-200)",
  borderRadius: "var(--pe-radius-lg)",
  padding: 24,
};

const rowStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
  gap: 12,
  marginBottom: 12,
};

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label>{label}</label>
      {children}
    </div>
  );
}

function Label({ children }) {
  return (
    <div
      style={{
        fontSize: 12,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        color: "var(--pe-color-text-secondary)",
        fontWeight: 500,
      }}
    >
      {children}
    </div>
  );
}

function primaryButton(disabled) {
  return {
    background: disabled
      ? "var(--pe-color-gray-200)"
      : "var(--pe-color-primary-500)",
    color: "#ffffff",
    border: "none",
    borderRadius: "var(--pe-radius-md)",
    padding: "12px 20px",
    fontSize: 14,
    fontWeight: 600,
    width: "100%",
    marginTop: 8,
    transition: "background 120ms",
  };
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
      <Label>{label}</Label>
      <div
        style={{
          fontSize: 28,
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
            fontSize: 13,
            marginTop: 4,
          }}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bold }) {
  return (
    <tr style={{ borderBottom: "1px solid var(--pe-color-gray-200)" }}>
      <td style={{ padding: "8px 0", color: "var(--pe-color-text-secondary)" }}>
        {label}
      </td>
      <td
        style={{
          padding: "8px 0",
          textAlign: "right",
          fontWeight: bold ? 600 : 400,
        }}
      >
        {value}
      </td>
    </tr>
  );
}
