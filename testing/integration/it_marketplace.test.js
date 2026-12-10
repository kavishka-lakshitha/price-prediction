// testing/integration/it_marketplace.test.js — INTEGRATION: when official market prices are out of date,
// the farmer-service builds weekly prices from FreshLanka's own listings and the REAL ML service
// forecasts from them (POST /predict). The ML service is started with a "today" far after its data.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../helpers/harness");
const { db } = H;

let svc, ml;
test.before(async () => {
  process.env.FRESHLANKA_TODAY = "2027-09-06";            // ML data is then months old → "outdated"
  ml = await H.startRealMl();
  delete process.env.FRESHLANKA_TODAY;
  db.on(/COUNT\(\*\)::int AS n FROM transporters/, [{ n: 8 }]);
  svc = await H.loadService("farmer-service", { ML_SERVICE_URL: ml.url });
});
test.after(async () => { await svc.close(); ml.stop(); });

// the 12 Mondays before this week, as the controller computes them
function last12Weeks() {
  const d = new Date(); const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return Array.from({ length: 12 }, (_, i) => { const w = new Date(x); w.setUTCDate(w.getUTCDate() - (12 - i) * 7); return w.toISOString().slice(0, 10); });
}

test("IT_009 Outdated market data → forecast from FreshLanka listing prices (marketplace)", async () => {
  const prices = [300, 310, 295, 320, 330, 315, 340, 350, 345, 360, 355, 370];
  db.on(/AVG\(price\)::float AS price/, last12Weeks().map((week, i) => ({ week, price: prices[i] })));
  const r = await H.call(svc.base, "GET", "/api/predictions?vegetable=Carrot&district=Kurunegala");
  assert.equal(r.status, 200);
  assert.equal(r.json.data.dataSource, "marketplace");
  assert.equal(r.json.data.currentPrice, 370);
  db.reset();
  const none = await H.call(svc.base, "GET", "/api/predictions?vegetable=Carrot&district=Kurunegala");
  assert.equal(none.json.data.dataSource, "outdated");
  assert.equal(none.json.data.advice, null);
  H.actual("IT-009", `12 weeks of listing prices → dataSource 'marketplace', last Rs 370 → Rs ${r.json.data.predictedPrice}; without listings → 'outdated', no advice`);
});
