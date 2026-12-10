const DEFAULTS = {
  // Rule 1: Velocity
  velocityEnabled: true,
  velocityWindowMin: 10,
  velocityMax: 3,
  // Rule 2: Unusual amount
  amountEnabled: true,
  amountMultiplier: 5,
  // Rule 3: Unusual time
  timeEnabled: true,
  nightStart: 0,
  nightEnd: 5,
  // Rule 4: Impossible travel
  travelEnabled: true,
  maxSpeedKmh: 900,
  // Rule 5: New beneficiary + bada amount
  beneficiaryEnabled: true,
  newBeneficiaryMinAmount: 10000,
  // Rule 6: Structuring / smurfing
  structuringEnabled: true,
  structuringLimit: 50000,
  structuringMinTxns: 3,
  structuringWindowHours: 24,
};

// Server UTC me chalta hai, isliye IST hour manually nikalte hain
const istHour = (d) => new Date(d.getTime() + 5.5 * 3600 * 1000).getUTCHours();

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371,
    rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1),
    dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// t = current txn, cust = profile, recent = pichle txns (newest first)
// ctx = { knownBeneficiary: bool }
function evaluate(t, cust, recent, cfg, ctx = {}) {
  let score = 0;
  const reasons = [];
  const avg = cust.txnCount ? cust.sumAmount / cust.txnCount : 0;
  const mature = cust.txnCount >= 5; // profile tabhi bharosemand hai jab 5+ clean txns ho chuke hon

  // Rule 1: Velocity
  if (cfg.velocityEnabled) {
    const winStart = t.timestamp.getTime() - cfg.velocityWindowMin * 60000;
    const n =
      recent.filter((r) => new Date(r.timestamp).getTime() >= winStart).length +
      1;
    if (n > cfg.velocityMax) {
      score += 25;
      reasons.push(`${n} transactions in ${cfg.velocityWindowMin} minutes`);
    }
  }

  // Rule 2: Unusual amount
  if (
    cfg.amountEnabled &&
    mature &&
    avg > 0 &&
    t.amount > avg * cfg.amountMultiplier
  ) {
    score += 20;
    reasons.push(
      `Amount ${(t.amount / avg).toFixed(1)}x higher than average (₹${Math.round(avg)})`,
    );
  }

  // Rule 3: Unusual time
  const h = istHour(t.timestamp);
  if (
    cfg.timeEnabled &&
    mature &&
    cust.nightTxns === 0 &&
    h >= cfg.nightStart &&
    h < cfg.nightEnd
  ) {
    score += 15;
    reasons.push(
      `Transaction at ${h}:00 AM, customer never transacts at night`,
    );
  }

  // Rule 4: Impossible travel
  if (cfg.travelEnabled) {
    const last = recent.find((r) => r.lat != null && r.lng != null);
    if (last && t.lat != null) {
      const km = haversineKm(last.lat, last.lng, t.lat, t.lng);
      const hrs = Math.max(
        (t.timestamp - new Date(last.timestamp)) / 3600000,
        1 / 3600,
      );
      const speed = km / hrs;
      if (km > 50 && speed > cfg.maxSpeedKmh) {
        score += 40;
        reasons.push(
          `${last.city} → ${t.city}: ${Math.round(km)} km in ${Math.round(hrs * 60)} min (${Math.round(speed)} km/h)`,
        );
      }
    }
  }

  // Rule 5: New beneficiary + bada amount
  if (
    cfg.beneficiaryEnabled &&
    mature &&
    ctx.knownBeneficiary === false &&
    t.amount >= cfg.newBeneficiaryMinAmount
  ) {
    score += 15;
    reasons.push(
      `First payment to new beneficiary "${t.beneficiary}" of ₹${t.amount}`,
    );
  }

  // Rule 6: Structuring (limit ke neeche chhote-chhote hisso me todna)
  if (cfg.structuringEnabled && t.amount < cfg.structuringLimit) {
    const winStart =
      t.timestamp.getTime() - cfg.structuringWindowHours * 3600000;
    const prev = recent.filter(
      (r) =>
        new Date(r.timestamp).getTime() >= winStart &&
        r.amount < cfg.structuringLimit,
    );
    const count = prev.length + 1;
    const total = prev.reduce((s, r) => s + r.amount, 0) + t.amount;
    if (count >= cfg.structuringMinTxns && total >= cfg.structuringLimit) {
      score += 45;
      reasons.push(
        `Structuring: ${count} txns each below ₹${cfg.structuringLimit}, total ₹${total} in ${cfg.structuringWindowHours}h`,
      );
    }
  }

  return { score: Math.min(score, 100), reasons };
}

module.exports = { evaluate, DEFAULTS, istHour };
