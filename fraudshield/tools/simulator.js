const API = process.env.API_URL || "http://localhost:3000";
const CITIES = {
  Meerut: [28.9845, 77.7064],
  Delhi: [28.6139, 77.209],
  Mumbai: [19.076, 72.8777],
  Lucknow: [26.8467, 80.9462],
};
const rnd = (a, b) => Math.round(a + Math.random() * (b - a));
const cid = (i) => "C" + String(i).padStart(4, "0");
const post = (b) =>
  fetch(`${API}/api/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  }).then((r) => r.json());

function txn(i, city, amount, ts) {
  const [lat, lng] = CITIES[city];
  return {
    customerId: cid(i),
    amount,
    city,
    lat,
    lng,
    beneficiary: "B" + rnd(1, 5),
    timestamp: ts.toISOString(),
  };
}
// daysAgo din pehle, 11:00 AM IST (= 05:30 UTC)
const dayAt = (d) => {
  const x = new Date();
  x.setUTCDate(x.getUTCDate() - d);
  x.setUTCHours(5, 30, 0, 0);
  return x;
};

// 1) 50 customers ka normal history (8 din, roz 1 txn, din me, Meerut se)
async function warmup(n = 50) {
  for (let i = 1; i <= n; i++)
    for (let d = 1; d <= 8; d++)
      await post(txn(i, "Meerut", rnd(500, 2000), dayAt(d)));
  console.log(`Warmup done: ${n} customers`);
}

// 2) Ramesh wala scenario (customer C0001)
async function fraud() {
  const t0 = new Date();
  t0.setUTCDate(t0.getUTCDate() + 1);
  t0.setUTCHours(20, 31, 0, 0); // ~2:01 AM IST
  const steps = [
    [0, "Meerut", 9000],
    [1, "Meerut", 9500],
    [2, "Meerut", 9800],
    [3, "Meerut", 9900],
    [5, "Mumbai", 45000],
  ];
  for (const [min, city, amt] of steps) {
    const r = await post(
      txn(1, city, amt, new Date(t0.getTime() + min * 60000)),
    );
    console.log(
      `₹${amt} ${city} -> score ${r.score} [${r.riskLevel}]`,
      r.reasons,
    );
  }
}

// 3) Load test: concurrency x total requests
async function load(conc = 20, total = 5000) {
  let sent = 0,
    ok = 0;
  const start = Date.now();
  const worker = async () => {
    while (sent < total) {
      sent++;
      try {
        await post(txn(rnd(1, 2000), "Meerut", rnd(500, 2000), new Date()));
        ok++;
      } catch {}
    }
  };
  await Promise.all(Array.from({ length: conc }, worker));
  const s = (Date.now() - start) / 1000;
  console.log(`${ok}/${total} ok in ${s}s = ${Math.round(ok / s)} req/s`);
}

const [mode, a, b] = process.argv.slice(2);
(
  ({
    warmup: () => warmup(+a || 50),
    fraud,
    load: () => load(+a || 20, +b || 5000),
  })[mode] ||
  (() =>
    console.log(
      "usage: node simulator.js warmup | fraud | load <concurrency> <total>",
    ))
)();
