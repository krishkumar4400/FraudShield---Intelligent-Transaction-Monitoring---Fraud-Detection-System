import { useEffect, useState } from "react";

const RULES = [
  {
    title: "Rule 1: Velocity",
    desc: "Kam time me bahut zyada transactions",
    toggle: "velocityEnabled",
    fields: [
      { key: "velocityMax", label: "Max transactions allowed", unit: "txns" },
      { key: "velocityWindowMin", label: "Time window", unit: "minutes" },
    ],
  },
  {
    title: "Rule 2: Unusual Amount",
    desc: "Customer ke average se bahut bada amount",
    toggle: "amountEnabled",
    fields: [
      {
        key: "amountMultiplier",
        label: "Flag if amount > average ×",
        unit: "x",
      },
    ],
  },
  {
    title: "Rule 3: Unusual Time",
    desc: "Raat ko transaction, jabki customer kabhi raat me nahi karta",
    toggle: "timeEnabled",
    fields: [
      { key: "nightStart", label: "Night starts (IST hour)", unit: "0-23" },
      { key: "nightEnd", label: "Night ends (IST hour)", unit: "0-23" },
    ],
  },
  {
    title: "Rule 4: Impossible Travel",
    desc: "Itni tez travel jo physically namumkin hai",
    toggle: "travelEnabled",
    fields: [
      { key: "maxSpeedKmh", label: "Max believable speed", unit: "km/h" },
    ],
  },
  {
    title: "Rule 5: New Beneficiary",
    desc: "Pehli baar kisi naye account me bada paisa",
    toggle: "beneficiaryEnabled",
    fields: [
      { key: "newBeneficiaryMinAmount", label: "Flag if amount ≥", unit: "₹" },
    ],
  },
  {
    title: "Rule 6: Structuring",
    desc: "Limit ke neeche chhote hisso me paisa todna",
    toggle: "structuringEnabled",
    fields: [
      { key: "structuringLimit", label: "Reporting limit", unit: "₹" },
      { key: "structuringMinTxns", label: "Min number of txns", unit: "txns" },
      { key: "structuringWindowHours", label: "Time window", unit: "hours" },
    ],
  },
];

const box = {
  background: "#fff",
  borderRadius: 8,
  padding: 16,
  boxShadow: "0 1px 4px #0002",
  marginBottom: 14,
};
const input = {
  width: 110,
  padding: 6,
  fontSize: 15,
  borderRadius: 4,
  border: "1px solid #bbb",
};

export default function AdminConfig() {
  const [cfg, setCfg] = useState(null);
  const [saved, setSaved] = useState(null);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const c = await fetch("/api/config").then((r) => r.json());
    setCfg(c);
    setSaved(c);
  };
  useEffect(() => {
    load().catch(() => setMsg({ ok: false, text: "Config load nahi ho paya" }));
  }, []);

  if (!cfg) return <p>Loading...</p>;

  const dirty = JSON.stringify(cfg) !== JSON.stringify(saved);
  const set = (key, value) => {
    setCfg({ ...cfg, [key]: value });
    setMsg(null);
  };

  const save = async () => {
    const res = await fetch("/api/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    });
    const data = await res.json();
    if (!res.ok) return setMsg({ ok: false, text: data.error });
    setCfg(data);
    setSaved(data);
    setMsg({
      ok: true,
      text: "Saved ✔ Naye transactions par turant lagu ho gaya (redeploy ki zaroorat nahi).",
    });
  };

  const reset = async () => {
    if (!window.confirm("Saari settings default par wapas karein?")) return;
    const data = await fetch("/api/config", { method: "DELETE" }).then((r) =>
      r.json(),
    );
    setCfg(data);
    setSaved(data);
    setMsg({ ok: true, text: "Defaults restore ho gaye." });
  };

  return (
    <div style={{ maxWidth: 760 }}>
      <h2>Fraud Rules Configuration</h2>
      <p style={{ color: "#555" }}>
        Thresholds badlo ya rule band karo. Config database me save hota hai,
        isliye saare backend pods ko ek saath mil jaata hai.
      </p>

      {RULES.map((r) => {
        const on = cfg[r.toggle];
        return (
          <div key={r.title} style={{ ...box, opacity: on ? 1 : 0.55 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <b>{r.title}</b>
                <div style={{ color: "#666", fontSize: 13 }}>{r.desc}</div>
              </div>
              <label style={{ cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={!!on}
                  onChange={(e) => set(r.toggle, e.target.checked)}
                />{" "}
                {on ? "Enabled" : "Disabled"}
              </label>
            </div>
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              {r.fields.map((f) => (
                <label
                  key={f.key}
                  style={{ display: "flex", alignItems: "center", gap: 10 }}
                >
                  <span style={{ width: 240 }}>{f.label}</span>
                  <input
                    type="number"
                    min="0"
                    style={input}
                    disabled={!on}
                    value={cfg[f.key] ?? ""}
                    onChange={(e) =>
                      set(
                        f.key,
                        e.target.value === "" ? "" : Number(e.target.value),
                      )
                    }
                  />
                  <small style={{ color: "#777" }}>{f.unit}</small>
                </label>
              ))}
            </div>
          </div>
        );
      })}

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button
          onClick={save}
          disabled={!dirty}
          style={{
            padding: "10px 22px",
            fontSize: 15,
            background: dirty ? "#2e7d32" : "#9e9e9e",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            cursor: dirty ? "pointer" : "default",
          }}
        >
          Save Changes
        </button>
        <button
          onClick={reset}
          style={{
            padding: "10px 18px",
            fontSize: 15,
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          Reset to Defaults
        </button>
        {dirty && <small style={{ color: "#f57c00" }}>Unsaved changes</small>}
      </div>
      {msg && (
        <p style={{ color: msg.ok ? "#2e7d32" : "#d32f2f" }}>{msg.text}</p>
      )}
    </div>
  );
}
