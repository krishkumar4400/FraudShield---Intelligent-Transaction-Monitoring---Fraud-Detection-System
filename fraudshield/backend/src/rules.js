const DEFAULTS = {
  velocityWindowMin: 10,
  velocityMax: 3, // 10 min me 3 se zyada = suspicious
  amountMultiplier: 5, // average ka 5x se zyada
  nightStart: 0,
  nightEnd: 5,
  maxSpeedKmh: 900, // isse tez travel = impossible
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

// t = current txn, cust = profile, recent = pichle 6 ghante ke txns (newest first)
function evaluate(t, cust, recent, cfg) {
  let score = 0;
  const reasons = [];
  const avg = cust.txnCount ? cust.sumAmount / cust.txnCount : 0;

  // Rule 1: Velocity
  const winStart = t.timestamp.getTime() - cfg.velocityWindowMin * 60000;
  const inWindow =
    recent.filter((r) => new Date(r.timestamp).getTime() >= winStart).length +
    1;
  if (inWindow > cfg.velocityMax) {
    score += 25;
    reasons.push(
      `${inWindow} transactions in ${cfg.velocityWindowMin} minutes`,
    );
  }

  // Rule 2: Unusual amount (profile tabhi bharosemand hai jab 5+ txns ho chuke hon)
  if (cust.txnCount >= 5 && avg > 0 && t.amount > avg * cfg.amountMultiplier) {
    score += 20;
    reasons.push(
      `Amount ${(t.amount / avg).toFixed(1)}x higher than average (₹${Math.round(avg)})`,
    );
  }

  // Rule 3: Unusual time
  const h = istHour(t.timestamp);
  if (
    h >= cfg.nightStart &&
    h < cfg.nightEnd &&
    cust.txnCount >= 5 &&
    cust.nightTxns === 0
  ) {
    score += 15;
    reasons.push(
      `Transaction at ${h}:00 AM, customer never transacts at night`,
    );
  }

  // Rule 4: Impossible travel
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

  return { score: Math.min(score, 100), reasons };
}

module.exports = { evaluate, DEFAULTS, istHour };
