import React from "react";

const LOGO_URL =
  "https://raw.githubusercontent.com/PolicyEngine/policyengine-app-v2/main/app/public/assets/logos/policyengine/white.png";

export default function Layout({ tab, setTab, children }) {
  const tabs = [
    { id: "household", label: "Household calculator" },
    { id: "microsim", label: "Microsimulation" },
  ];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          background: "var(--pe-color-primary-700)",
          color: "#ffffff",
          padding: "20px 32px",
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <img
              src={LOGO_URL}
              alt="PolicyEngine"
              style={{ height: 32 }}
            />
            <div
              style={{
                width: 1,
                height: 28,
                background: "rgba(255,255,255,0.25)",
              }}
            />
            <h1
              style={{
                color: "#ffffff",
                margin: 0,
                fontSize: 20,
                fontWeight: 600,
                letterSpacing: "-0.01em",
              }}
            >
              Section 8 calculator
            </h1>
          </div>
          <nav style={{ display: "flex", gap: 4 }}>
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  style={{
                    background: active ? "#ffffff" : "transparent",
                    color: active ? "var(--pe-color-primary-700)" : "#ffffff",
                    border: "none",
                    padding: "8px 16px",
                    borderRadius: "var(--pe-radius-md)",
                    fontSize: 14,
                    fontWeight: 500,
                    transition: "all 120ms",
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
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
