const API = process.env.API_URL || "http://localhost:5000";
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

function txn(i, city, amount, ts, beneficiary = "B1") {
  const [lat, lng] = CITIES[city];
  return {
    customerId: cid(i),
    amount,
    city,
    lat,
    lng,
    beneficiary,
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
// Aaj 11:30 AM IST (= 06:00 UTC)
const todayMorning = () => {
  const x = new Date();
  x.setUTCHours(6, 0, 0, 0);
  return x;
};
const show = (amt, ben, r) =>
  console.log(
    `₹${amt} -> ${ben} | score ${r.score} [${r.riskLevel}]`,
    r.reasons,
  );

// 1) Normal history: 8 din, roz 1 txn, din me, Meerut se, hamesha beneficiary B1 ko
async function warmup(n = 50) {
  for (let i = 1; i <= n; i++)
    for (let d = 1; d <= 8; d++)
      await post(txn(i, "Meerut", rnd(500, 2000), dayAt(d), "B1"));
  console.log(`Warmup done: ${n} customers`);
}

// 2) Ramesh wala scenario (velocity + amount + time + travel + new beneficiary)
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
      txn(1, city, amt, new Date(t0.getTime() + min * 60000), "MULE_ACC_9"),
    );
    show(amt, "MULE_ACC_9", r);
  }
}

// 3) Structuring: 6 x ₹9,000, har 20 min me, din ke time, ek hi account me (total ₹54,000 > ₹50,000 limit)
async function structuring(c = 2) {
  const base = todayMorning();
  for (let k = 0; k < 6; k++) {
    const r = await post(
      txn(
        c,
        "Meerut",
        9000,
        new Date(base.getTime() + k * 20 * 60000),
        "MULE_ACC_1",
      ),
    );
    console.log(`#${k + 1}`);
    show(9000, "MULE_ACC_1", r);
  }
}

// 4) New beneficiary: same ₹25,000, pehle known B1 ko, phir bilkul naye account ko
async function newben(c = 3) {
  const base = todayMorning();
  for (const [k, ben] of [
    [0, "B1"],
    [30, "NEW_ACC_77"],
  ]) {
    const r = await post(
      txn(c, "Meerut", 25000, new Date(base.getTime() + k * 60000), ben),
    );
    show(25000, ben, r);
  }
}

// 5) Load test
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
    structuring: () => structuring(+a || 2),
    newben: () => newben(+a || 3),
    load: () => load(+a || 20, +b || 5000),
  })[mode] ||
  (() =>
    console.log(
      "usage: node simulator.js warmup | fraud | structuring [custNo] | newben [custNo] | load <conc> <total>",
    ))
)();
