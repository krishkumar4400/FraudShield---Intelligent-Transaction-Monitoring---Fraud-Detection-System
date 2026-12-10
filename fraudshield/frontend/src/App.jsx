import { useState } from "react";
import Dashboard from "./Dashboard.jsx";
import AdminConfig from "./AdminConfig.jsx";

const tab = (active) => ({
  padding: "8px 18px",
  border: "none",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 15,
  background: active ? "#1565c0" : "#e0e0e0",
  color: active ? "#fff" : "#222",
});

export default function App() {
  const [page, setPage] = useState("dashboard");
  return (
    <div
      style={{
        fontFamily: "sans-serif",
        background: "#f4f6f8",
        minHeight: "100vh",
        padding: 24,
      }}
    >
      <h1>🛡️ FraudShield</h1>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button
          style={tab(page === "dashboard")}
          onClick={() => setPage("dashboard")}
        >
          Analyst Dashboard
        </button>
        <button style={tab(page === "admin")} onClick={() => setPage("admin")}>
          Admin: Rules Config
        </button>
      </div>
      {page === "dashboard" ? <Dashboard /> : <AdminConfig />}
    </div>
  );
}
