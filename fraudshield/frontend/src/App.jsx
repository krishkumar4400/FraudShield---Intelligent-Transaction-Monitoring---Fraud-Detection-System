import { useEffect, useState } from "react";

const COLOR = {
  CRITICAL: "#d32f2f",
  HIGH: "#f57c00",
  MEDIUM: "#fbc02d",
  LOW: "#388e3c",
};
const card = {
  background: "#fff",
  borderRadius: 8,
  padding: 16,
  boxShadow: "0 1px 4px #0002",
  minWidth: 140,
};

export default function App() {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, byLevel: {} });

  const load = async () => {
    try {
      const [a, s] = await Promise.all([
        fetch("/api/alerts").then((r) => r.json()),
        fetch("/api/stats").then((r) => r.json()),
      ]);
      setAlerts(a);
      setStats(s);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  const decide = async (id, decision) => {
    await fetch(`/api/alerts/${id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    load();
  };

  return (
    <div
      style={{
        fontFamily: "sans-serif",
        background: "#f4f6f8",
        minHeight: "100vh",
        padding: 24,
      }}
    >
      <h1 className="text-gray-600">🛡️ FraudShield, Analyst Dashboard</h1>

      <div
        style={{ display: "flex", gap: 16, marginBottom: 24, flexWrap: "wrap" }}
      >
        <div style={card}>
          <small className="text-gray-500">Total Transactions</small>
          <h2 className="text-blue-500">{stats.total}</h2>
        </div>
        <div style={card}>
          <small className="text-gray-500">Pending Review</small>
          <h2 className="text-blue-500">{stats.pending}</h2>
        </div>
        {["CRITICAL", "HIGH", "MEDIUM"].map((l) => (
          <div key={l} style={{ ...card, borderTop: `4px solid ${COLOR[l]}` }}>
            <small className="text-gray-500">{l}</small>
            <h2 className="text-blue-500">{stats.byLevel[l] || 0}</h2>
          </div>
        ))}
      </div>

      <h2 className="text-green-500">Review Queue</h2>
      {alerts.length === 0 && <p>Koi pending alert nahi 🎉</p>}
      {alerts.map((a) => (
        <div
          key={a._id}
          style={{
            ...card,
            marginBottom: 12,
            borderLeft: `6px solid ${COLOR[a.riskLevel]}`,
          }}
        >
          <b style={{ color: COLOR[a.riskLevel] }}>{a.riskLevel}</b> |{" "}
          {a.customerId} | ₹{a.amount} | {a.city} | Score: {a.score} |{" "}
          <i>{a.status}</i>
          <ul>
            {a.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
          <button onClick={() => decide(a._id, "FRAUD")}>Confirm Fraud</button>{" "}
          <button onClick={() => decide(a._id, "SAFE")}>Mark Safe</button>
        </div>
      ))}
    </div>
  );
}
