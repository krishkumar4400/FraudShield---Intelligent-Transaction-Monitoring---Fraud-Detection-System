require("dotenv/config");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const { Customer, Txn, Config } = require("./models");
const { evaluate, DEFAULTS, istHour } = require("./rules");

const app = express();
app.use(cors());
app.use(express.json());

const getCfg = async () => {
  const c = await Config.findOne({ key: "rules" }).lean();
  return { ...DEFAULTS, ...(c?.values || {}) };
};
const levelOf = (s) =>
  s >= 81 ? "CRITICAL" : s >= 61 ? "HIGH" : s >= 31 ? "MEDIUM" : "LOW";
const statusOf = (l) =>
  l === "CRITICAL" ? "HELD" : l === "HIGH" ? "REVIEW" : "ALLOWED";

// Kubernetes probes
app.get("/healthz", (_, res) => res.send("ok")); // liveness
app.get(
  "/readyz",
  (
    _,
    res, // readiness
  ) =>
    mongoose.connection.readyState === 1
      ? res.send("ready")
      : res.status(503).send("db not ready"),
);

// Profile update (atomic)
const learn = (customerId, amount, ts) =>
  Customer.updateOne(
    { customerId },
    {
      $inc: {
        sumAmount: amount,
        txnCount: 1,
        nightTxns: istHour(ts) < 5 ? 1 : 0,
      },
    },
  );

// Main endpoint: transaction aao, score nikalo
app.post("/api/transactions", async (req, res) => {
  try {
    const { customerId, amount, city, lat, lng, beneficiary, timestamp } =
      req.body;
    if (!customerId || typeof amount !== "number" || amount <= 0)
      return res
        .status(400)
        .json({ error: "customerId and positive amount required" });

    const ts = timestamp ? new Date(timestamp) : new Date();
    const cust = await Customer.findOneAndUpdate(
      { customerId },
      { $setOnInsert: { homeCity: city } },
      { upsert: true, new: true },
    );

    const cfg = await getCfg();

    // History: itni purani jitni sabse badi rule window ko chahiye (min 6 ghante)
    const hours = Math.max(6, cfg.structuringWindowHours);
    const since = new Date(ts.getTime() - hours * 3600 * 1000);
    const recent = await Txn.find({
      customerId,
      timestamp: { $gte: since, $lt: ts },
    })
      .sort({ timestamp: -1 })
      .limit(50)
      .lean();

    // Beneficiary trusted hai? (pehle clean txn hua ho ya analyst ne SAFE kiya ho)
    let knownBeneficiary = true; // beneficiary nahi diya to rule skip
    if (beneficiary) {
      knownBeneficiary = !!(await Txn.exists({
        customerId,
        beneficiary,
        timestamp: { $lt: ts },
        $or: [{ status: "SAFE" }, { score: 0 }],
      }));
    }

    const t = { amount, city, lat, lng, beneficiary, timestamp: ts };
    const { score, reasons } = evaluate(t, cust, recent, cfg, {
      knownBeneficiary,
    });
    const riskLevel = levelOf(score);

    const doc = await Txn.create({
      customerId,
      amount,
      city,
      lat,
      lng,
      beneficiary,
      timestamp: ts,
      score,
      riskLevel,
      reasons,
      status: statusOf(riskLevel),
    });

    // Sirf bilkul clean (score 0) txn se seekho, warna fraud baseline ko kharab kar dega
    if (score === 0) await learn(customerId, amount, ts);

    res
      .status(201)
      .json({ id: doc._id, score, riskLevel, reasons, status: doc.status });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "internal error" });
  }
});

// Analyst review queue
app.get("/api/alerts", async (_, res) => {
  const alerts = await Txn.find({ status: { $in: ["HELD", "REVIEW"] } })
    .sort({ timestamp: -1 })
    .limit(50)
    .lean();
  res.json(alerts);
});

// Analyst decision + feedback loop
app.post("/api/alerts/:id/decision", async (req, res) => {
  const { decision } = req.body; // 'FRAUD' | 'SAFE'
  const t = await Txn.findById(req.params.id);
  if (!t) return res.status(404).json({ error: "not found" });
  t.status = decision === "FRAUD" ? "CONFIRMED_FRAUD" : "SAFE";
  await t.save();
  if (decision === "SAFE") await learn(t.customerId, t.amount, t.timestamp); // normal behaviour ban gaya
  res.json({ ok: true, status: t.status });
});

app.get("/api/stats", async (_, res) => {
  const [total, pending, byLevel] = await Promise.all([
    Txn.countDocuments(),
    Txn.countDocuments({ status: { $in: ["HELD", "REVIEW"] } }),
    Txn.aggregate([{ $group: { _id: "$riskLevel", n: { $sum: 1 } } }]),
  ]);
  res.json({
    total,
    pending,
    byLevel: Object.fromEntries(byLevel.map((x) => [x._id, x.n])),
  });
});

// Admin: thresholds
app.get("/api/config", async (_, res) => res.json(await getCfg()));
app.put("/api/config", async (req, res) => {
  const body = req.body || {};
  const clean = {};
  for (const [k, def] of Object.entries(DEFAULTS)) {
    if (!(k in body)) continue;
    const v = body[k];
    if (typeof def === "boolean" && typeof v === "boolean") clean[k] = v;
    else if (
      typeof def === "number" &&
      typeof v === "number" &&
      Number.isFinite(v) &&
      v >= 0
    )
      clean[k] = v;
    else return res.status(400).json({ error: `Invalid value for "${k}"` });
  }
  const cur = (await Config.findOne({ key: "rules" }).lean())?.values || {};
  await Config.updateOne(
    { key: "rules" },
    { $set: { values: { ...cur, ...clean } } },
    { upsert: true },
  );
  res.json(await getCfg());
});

// Defaults par wapas
app.delete("/api/config", async (_, res) => {
  await Config.deleteOne({ key: "rules" });
  res.json(await getCfg());
});

async function connectDb() {
  for (;;) {
    try {
      await mongoose.connect(process.env.MONGO_URL, {
        serverSelectionTimeoutMS: 3000,
      });
      console.log("MongoDB connected");
      return;
    } catch {
      console.log("MongoDB not ready, retrying...");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

const PORT = process.env.PORT;
app.listen(PORT, () =>
  console.log(`API on ${PORT} (pod: ${process.env.HOSTNAME})`),
);
connectDb();
