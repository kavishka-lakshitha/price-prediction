// testing/integration/it_services.test.js — INTEGRATION TESTS (farmer-service + REAL ML service)
// The real ML service (ML Services/predict_api.py with the trained model) is started with
// uvicorn on a free port, and the real farmer-service talks to it over HTTP.
// Only PostgreSQL (fake) and the Claude API (stub) are replaced.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const H = require("../helpers/harness");
const { db } = H;

const FARMER = H.token("farmer", 1);
let svc, ml;
const go = (m, p, o) => H.call(svc.base, m, p, o);
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
const rules = H.requireBackend("farmer-service", "utils/sellingRules.js");

test.before(async () => {
  ml = await H.startRealMl();
  db.on(/COUNT\(\*\)::int AS n FROM transporters/, [{ n: 8 }]);
  svc = await H.loadService("farmer-service", { ML_SERVICE_URL: ml.url, ANTHROPIC_API_KEY: "test-key", OSRM_URL: "http://127.0.0.1:9" });
});
test.after(async () => { await svc.close(); ml.stop(); });
test.beforeEach(() => { db.reset(); db.on(/COUNT\(\*\)::int AS n FROM transporters/, [{ n: 8 }]); });

test("IT_001 Mobile app → farmer API → ML service: price prediction", async () => {
  const r = await go("GET", "/api/predictions?vegetable=Carrot&district=Kurunegala");
  assert.equal(r.status, 200);
  const d = r.json.data;
  const direct = await (await H.realFetch(`${ml.url}/forecast?vegetable=Carrot&market=${d.market}&price_type=Wholesale`)).json();
  assert.equal(d.predictedPrice, direct.forecasts[0].predicted_price);
  assert.equal(d.currentPrice, direct.last_price);
  assert.equal(d.forecasts.length, 3);
  H.actual("IT-001", `HTTP 200, ${d.market}: Rs ${d.currentPrice} → Rs ${d.predictedPrice} (${d.predictedLow}–${d.predictedHigh}), same value as the ML service, source '${d.dataSource}'`);
});

test("IT_002 Forecast for every vegetable in one request", async () => {
  const r = await go("GET", "/api/predictions/all?district=Colombo");
  const meta = await (await H.realFetch(`${ml.url}/meta`)).json();
  assert.equal(r.status, 200);
  assert.equal(r.json.data.length, meta.vegetables.length);
  assert.ok(r.json.data.every((p) => p.market === meta.district_market.Colombo));
  H.actual("IT-002", `HTTP 200, ${r.json.data.length}/${meta.vegetables.length} vegetables forecast for the ${meta.district_market.Colombo} market`);
});

test("IT_003 ML prediction → selling rule → verdict for the farmer's listing", async () => {
  db.on(/FROM vegetables WHERE farmer_id = \$1 ORDER BY id DESC/, [
    { id: 1, name: "Carrot", district: "Kurunegala", price: 220, quantity: 100, created_at: daysAgo(4) },
    { id: 2, name: "Tomato", district: "Kurunegala", price: 180, quantity: 40, created_at: daysAgo(0) },
  ]);
  const r = await go("GET", "/api/ai/verdicts", { token: FARMER });
  assert.equal(r.status, 200);
  for (const v of r.json.data) {
    const expected = rules.computeVerdict({ daysListed: v.daysListed, trend: v.trend, demand: v.demand }).verdict;
    assert.equal(v.verdict, expected);
    assert.notEqual(v.dataSource, "listing-only");          // the ML forecast was used
  }
  H.actual("IT-003", "HTTP 200: " + r.json.data.map((v) => `${v.vegetable} ${v.daysListed}d trend ${v.trend} → ${v.verdict}`).join("; "));
});

test("IT_004 Verdicts → Claude explanation (AI Selling Assistant)", async () => {
  db.on(/FROM vegetables WHERE farmer_id = \$1 ORDER BY id DESC/, [
    { id: 1, name: "Carrot", district: "Kurunegala", price: 220, quantity: 100, created_at: daysAgo(4) },
  ]);
  H.setClaudeStub(async (b) => ({ status: 200, body: { content: [{ type: "text", text: "විකුණන්න / Sell now" }], usage: { input_tokens: 50, output_tokens: 10 } } }));
  const r = await go("POST", "/api/ai/selling-advice", { token: FARMER, json: { district: "Kurunegala" } });
  const sent = H.claudeCalls.at(-1);
  assert.equal(r.status, 200);
  assert.equal(r.json.verdicts.length, 1);
  assert.match(sent.body.messages[0].content, new RegExp(`VERDICT: ${r.json.verdicts[0].verdict}`));
  assert.match(sent.body.system, /NOT to change or re-decide them/);
  assert.equal(sent.headers["x-api-key"], "test-key");
  H.actual("IT-004", `HTTP 200; Claude received the rule-based verdict (${r.json.verdicts[0].verdict}) and was told not to change it; reply returned with verdicts`);
});

test("IT_005 Transport search when the road-distance service is unreachable", async () => {
  process.env.ROUTING_API = "on";                           // try OSRM (pointed at a closed port)
  db.on(/SELECT \* FROM transporters/, [
    { id: 1, driver_name: "Sunil", district: "Matale", rate_per_km: 120, min_charge: 2000, capacity_kg: 1500, rating: 4.6, vehicle_type: "Lorry" },
  ]);
  const t0 = Date.now();
  const r = await go("GET", "/api/transport/providers?pickupDistrict=Kandy&dropDistrict=Colombo", { token: FARMER });
  process.env.ROUTING_API = "off";
  assert.equal(r.status, 200);
  assert.equal(r.json.meta.distanceSource, "estimate");
  assert.ok(r.json.data[0].estimate.cost > 0);
  assert.ok(Date.now() - t0 < 5000);
  H.actual("IT-005", `HTTP 200 in ${Date.now() - t0} ms, fell back to distance 'estimate', trip Rs ${r.json.data[0].estimate.cost}, ride-app links ${r.json.meta.rideApps.length}`);
});

test("IT_006 Register → login → protected route (bcrypt + JWT chain)", async () => {
  const users = [];
  db.on(/SELECT \(SELECT 1 FROM farmers WHERE nic/, () => [{ nic: null, email: null }]);
  db.on(/INSERT INTO farmers/, (sql, p) => { const u = { id: 77, first_name: p[0], last_name: p[1], nic: p[2], mobile: p[3], email: p[4], district: p[5], password: p[10], email_verified: true }; users.push(u); return [u]; });
  db.on(/SELECT \* FROM farmers WHERE email = \$1/, (sql, p) => users.filter((u) => u.email === p[0]));
  db.on(/FROM farmers WHERE id = \$1/, (sql, p) => users.filter((u) => u.id === Number(p[0])).map(({ password, ...u }) => u));
  const reg = await go("POST", "/api/auth/farmer", { json: { firstName: "Saman", lastName: "Kumara", nic: "200012345678", phone: "0712345678",
    email: "saman.it@example.com", district: "Matale", password: "Saman2026" } });
  const login = await go("POST", "/api/auth/login/farmer", { json: { email: "saman.it@example.com", password: "Saman2026" } });
  const me = await go("GET", "/api/farmers/me", { token: login.json.token });
  const wrong = await go("GET", "/api/farmers/me", { token: H.token("buyer", 77) });
  assert.equal(reg.status, 201);
  assert.equal(login.status, 200);
  assert.deepEqual([me.status, me.json.data.email], [200, "saman.it@example.com"]);
  assert.equal(wrong.status, 403);
  H.actual("IT-006", "register 201 → login 200 (bcrypt check) → GET /api/farmers/me 200 with the new token; buyer token → 403");
});

// keep last: stops the ML service
test("IT_007 ML service stopped: prediction gives a clear error, verdicts still work", async () => {
  ml.stop();
  await new Promise((r) => setTimeout(r, 1500));
  db.on(/FROM vegetables WHERE farmer_id = \$1 ORDER BY id DESC/, [
    { id: 1, name: "Carrot", district: "Kurunegala", price: 220, quantity: 100, created_at: daysAgo(4) },
  ]);
  const p = await go("GET", "/api/predictions?vegetable=Carrot&district=Kurunegala");
  const v = await go("GET", "/api/ai/verdicts", { token: FARMER });
  assert.deepEqual([p.status, p.json.error], [502, "Prediction service is unavailable right now."]);
  assert.equal(v.status, 200);
  assert.deepEqual([v.json.data[0].verdict, v.json.data[0].dataSource], ["FIND_BUYER", "listing-only"]);
  H.actual("IT-007", `prediction → 502 "${p.json.error}"; verdicts still 200 (FIND_BUYER from listing age, dataSource listing-only)`);
});
