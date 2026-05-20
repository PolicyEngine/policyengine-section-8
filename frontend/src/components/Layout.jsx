import React from "react";

const LOGO_TEAL =
  "https://raw.githubusercontent.com/PolicyEngine/policyengine-app-v2/main/app/public/assets/logos/policyengine/teal.png";

export default function Layout({ tab, setTab, children }) {
  const tabs = [
    { id: "household", label: "Household calculator" },
    { id: "microsim", label: "Microsimulation" },
  ];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          borderBottom: "1px solid var(--pe-color-gray-200)",
          position: "sticky",
          top: 0,
          zIndex: 50,
          backdropFilter: "saturate(180%) blur(8px)",
          backgroundColor: "rgba(255,255,255,0.92)",
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 32px 0",
            gap: 24,
          }}
        >
          <a
            href="https://policyengine.org"
            target="_blank"
            rel="noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              textDecoration: "none",
            }}
          >
            <img src={LOGO_TEAL} alt="PolicyEngine" style={{ height: 24 }} />
            <span
              style={{
                color: "var(--pe-color-gray-200)",
                fontSize: 18,
                fontWeight: 300,
                userSelect: "none",
              }}
            >
              /
            </span>
            <span
              style={{
                color: "var(--pe-color-text-primary)",
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "-0.01em",
              }}
            >
              Section 8 calculator
            </span>
          </a>
        </div>
        <nav
          style={{
            maxWidth: 1200,
            margin: "0 auto",
            padding: "0 32px",
            display: "flex",
          }}
        >
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  background: "transparent",
                  border: "none",
                  padding: "16px 4px",
                  marginRight: 24,
                  fontSize: 14,
                  fontWeight: active ? 600 : 500,
                  color: active
                    ? "var(--pe-color-primary-600)"
                    : "var(--pe-color-text-secondary)",
                  borderBottom: `2px solid ${
                    active ? "var(--pe-color-primary-500)" : "transparent"
                  }`,
                  marginBottom: -1,
                  transition: "color 120ms, border-color 120ms",
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => {
                  if (!active)
                    e.currentTarget.style.color =
                      "var(--pe-color-text-primary)";
                }}
                onMouseLeave={(e) => {
                  if (!active)
                    e.currentTarget.style.color =
                      "var(--pe-color-text-secondary)";
                }}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>
      <main
        style={{
          flex: 1,
          maxWidth: 1200,
          width: "100%",
          margin: "0 auto",
          padding: "32px",
          background: "var(--pe-color-bg-primary)",
        }}
      >
        {children}
      </main>
      <footer
        style={{
          padding: "24px 32px",
          borderTop: "1px solid var(--pe-color-gray-200)",
          fontSize: 13,
          color: "var(--pe-color-text-secondary)",
          textAlign: "center",
        }}
      >
        Powered by{" "}
        <a href="https://policyengine.org" target="_blank" rel="noreferrer">
          PolicyEngine
        </a>
        . Section 8 (Housing Choice Voucher) rules from{" "}
        <a
          href="https://policyengine.org/us/parameters"
          target="_blank"
          rel="noreferrer"
        >
          policyengine-us
        </a>
        .
      </footer>
    </div>
  );
}
