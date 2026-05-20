import React, { useState } from "react";
import Layout from "./components/Layout.jsx";
import HouseholdPage from "./pages/HouseholdPage.jsx";
import MicrosimPage from "./pages/MicrosimPage.jsx";

export default function App() {
  const [tab, setTab] = useState("household");
  return (
    <Layout tab={tab} setTab={setTab}>
      {tab === "household" ? <HouseholdPage /> : <MicrosimPage />}
    </Layout>
  );
}
