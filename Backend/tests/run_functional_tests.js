// FreshLanka functional, security and resilience test suite
// ---------------------------------------------------------
// Sends HTTP requests to the running services in the same way as the mobile
// app, and records expected vs actual results for Appendix A of the thesis.
//
// Prerequisites: an EMPTY test database with migrations 001-006 applied, and
// the ML service (8001), farmer service (5002) and buyer service (5003) running.
// ANTHROPIC_API_KEY must NOT be set for TC-10b / TC-19b (they check the 503 path).
//
// Usage:  node tests/run_functional_tests.js
// Optional env: FARMER_URL, BUYER_URL, ML_URL, DATABASE_URL (or DB_* vars),
//               ML_STOP_CMD and ML_START_CMD (shell commands used by TC-18a/b).

const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const { Pool } = require(path.join(__dirname, "../farmer-service/node_modules/pg"));
const rules = require("../farmer-service/utils/sellingRules");

const F = process.env.FARMER_URL || "http://localhost:5002";
const B = process.env.BUYER_URL || "http://localhost:5003";
const ML = process.env.ML_URL || "http://localhost:8001";
const pool = new Pool({
  user: process.env.DB_USER || "postgres", host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "freshlanka", password: process.env.DB_PASSWORD, port: process.env.DB_PORT || 5432,
});

const results = [];
const timings = { prediction: [], other: [] };

async function call(method, url, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const t0 = Date.now();
  const res = await fetch(url, { method, headers, body: payload });
  const ms = Date.now() - t0;
  (url.includes("/api/predictions") ? timings.prediction : timings.other).push(ms);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, json, text, ms };
}

function record(id, area, test, expected, pass, actual) {
  results.push({ id, area, test, expected, actual, result: pass ? "Pass" : "Fail" });
  console.log(`${pass ? "PASS" : "FAIL"}  ${id.padEnd(7)} ${test}  ->  ${actual}`);
}

const farmerBody = (n, district) => ({
  firstName: `Farmer${"ABCDEFGHIJ"[n]}`, lastName: "Test", nic: `20000000${n}V`, phone: `077000000${n}`,
  email: `farmer${n}@test.lk`, district, farmName: n === 1 ? "Green Valley" : "Hill Farm",
  landSize: "2", practice: "Organic", surplus: "100", password: "Passw0rd1",
});
const buyerBody = (n) => ({
  firstName: `Buyer${"ABCDEFGHIJ"[n]}`, lastName: "Test", bizName: `Shop ${n}`, bizReg: `PV-000${n}`, bizType: "Retailer",
  phone: `071000000${n}`, email: `buyer${n}@test.lk`, district: "Kandy", volume: "100", payment: "Cash", password: "Passw0rd1",
});

function listingForm(fields, file) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v)));
  if (file) fd.append("photos", new Blob([file.data], { type: file.type }), file.name);
  return fd;
}
const PNG = Buffer.from("89504E470D0A1A0A0000000D4948445200000001000000010806000000" +
  "1F15C4890000000D49444154789C6360000002000154A24F5D0000000049454E44AE426082", "hex");

(async () => {
  // ── Authentication ──────────────────────────────────────────────────────
  let r = await call("POST", `${F}/api/auth/farmer`, { body: farmerBody(1, "Kurunegala") });
  const tokA = r.json?.token, farmerA = r.json?.user?.id;
  record("TC-01a", "Authentication", "Register farmer with valid details", "201 + JWT", r.status === 201 && !!tokA, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/auth/login/farmer`, { body: { email: "farmer1@test.lk", password: "Passw0rd1" } });
  const hash = (await pool.query("SELECT password FROM farmers WHERE id=$1", [farmerA])).rows[0]?.password || "";
  record("TC-01b", "Authentication", "Farmer login with correct password", "200 + JWT; bcrypt hash stored", r.status === 200 && !!r.json?.token && hash.startsWith("$2"), `HTTP ${r.status}; stored hash ${hash.slice(0, 4)}…`);
  r = await call("POST", `${F}/api/auth/login/farmer`, { body: { email: "farmer1@test.lk", password: "Wrong999" } });
  record("TC-01c", "Authentication", "Farmer login with wrong password", "401", r.status === 401, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/auth/farmer`, { body: { ...farmerBody(9, "Kandy"), password: "short" } });
  record("TC-01d", "Authentication", "Registration with weak password", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/auth/farmer`, { body: { ...farmerBody(1, "Kurunegala"), nic: "209999999V" } });
  record("TC-01e", "Authentication", "Registration with duplicate email", "409", r.status === 409, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/auth/buyer`, { body: buyerBody(1) });
  const tokX = r.json?.token, buyerX = r.json?.user?.id;
  record("TC-02a", "Authentication", "Register buyer with valid details", "201 + JWT", r.status === 201 && !!tokX, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/auth/login/buyer`, { body: { email: "buyer1@test.lk", password: "Passw0rd1" } });
  record("TC-02b", "Authentication", "Buyer login with correct password", "200 + JWT", r.status === 200 && !!r.json?.token, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/auth/login/buyer`, { body: { email: "buyer1@test.lk", password: "Wrong999" } });
  record("TC-02c", "Authentication", "Buyer login with wrong password", "401", r.status === 401, `HTTP ${r.status}`);

  const fb = await call("POST", `${F}/api/auth/farmer`, { body: farmerBody(2, "Kandy") });
  const tokB = fb.json?.token;
  const by = await call("POST", `${F}/api/auth/buyer`, { body: buyerBody(2) });
  const tokY = by.json?.token, buyerY = by.json?.user?.id;

  // ── Listings ────────────────────────────────────────────────────────────
  const base = { category: "Root Vegetables", harvest_date: new Date().toISOString().slice(0, 10), description: "Test" };
  r = await call("POST", `${F}/api/vegetables`, { token: tokA, form: listingForm({ ...base, name: "Carrot", price: 220, quantity: 120, district: "Kurunegala" }, { data: PNG, type: "image/png", name: "carrot.png" }) });
  const L1 = r.json?.data?.id;
  const photo = r.json?.data?.photos?.[0];
  record("TC-03a", "Listings", "Create listing with one photo", "201, photo stored as JSONB with cover flag", r.status === 201 && photo?.is_cover === true, `HTTP ${r.status}; photos[0].is_cover=${photo?.is_cover}`);
  const L2 = (await call("POST", `${F}/api/vegetables`, { token: tokA, form: listingForm({ ...base, name: "Carrot", price: 230, quantity: 200, district: "Kurunegala" }) })).json?.data?.id;
  const L3 = (await call("POST", `${F}/api/vegetables`, { token: tokA, form: listingForm({ ...base, name: "Onion", price: 300, quantity: 100, district: "Kurunegala" }) })).json?.data?.id;
  await call("POST", `${F}/api/vegetables`, { token: tokB, form: listingForm({ ...base, name: "Carrot", price: 210, quantity: 60, district: "Kandy" }) });
  await call("POST", `${F}/api/vegetables`, { token: tokB, form: listingForm({ ...base, name: "Carrot", price: 240, quantity: 80, district: "Kandy" }) });

  r = await call("POST", `${F}/api/vegetables`, { token: tokA, form: listingForm({ ...base, name: "Carrot", quantity: 10, district: "Kurunegala" }) });
  record("TC-04a", "Listings", "Create listing without price", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/vegetables`, { token: tokA, form: listingForm({ ...base, name: "Carrot", price: 100, quantity: 10, district: "Kurunegala" }, { data: Buffer.from("hello"), type: "text/plain", name: "notes.txt" }) });
  record("TC-04b", "Listings", "Upload a non-image file as photo", "400 JSON error", r.status === 400 && r.json?.success === false, `HTTP ${r.status} – ${r.json?.error}`);
  r = await call("POST", `${F}/api/vegetables`, { token: tokA, form: listingForm({ ...base, name: "Carrot", price: 0, quantity: 10, district: "Kurunegala" }) });
  record("TC-04c", "Listings", "Create listing with price = 0", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/vegetables`, { token: tokA, form: listingForm({ ...base, name: "Carrot", price: -50, quantity: 10, district: "Kurunegala" }) });
  record("TC-04d", "Listings", "Create listing with negative price", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("PUT", `${F}/api/vegetables/${L2}`, { token: tokA, body: { price: -5 } });
  record("TC-04e", "Listings", "Update own listing to a negative price", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("GET", `${F}/api/vegetables?farmer_id=${farmerA}`);
  record("TC-05a", "Listings", "Retrieve a farmer's listings", "200 with own listings", r.status === 200 && r.json.data.length === 3, `HTTP ${r.status} – ${r.json?.data?.length} listings`);
  r = await call("GET", `${B}/listings/vegetables`);
  record("TC-05b", "Listings", "Buyer browses all listings", "200 with listings", r.status === 200 && r.json.data.length === 5, `HTTP ${r.status} – ${r.json?.data?.length} listings`);
  r = await call("GET", `${B}/listings/vegetables/${L1}`);
  const farmName = r.json?.data?.farm_name || r.json?.data?.farmName;
  record("TC-05c", "Listings", "Buyer opens listing details", "200 with farm name", r.status === 200 && !!farmName, `HTTP ${r.status} – ${farmName}`);

  // ── Prediction ──────────────────────────────────────────────────────────
  // The forecast model uses observed Dambulla/Pettah market prices. If those are more than
  // 3 weeks old the forecast is "outdated" (no change/advice/alert), unless FreshLanka has
  // >= 8 weeks of listing prices for the vegetable, which are then used instead.
  const mlStatus = (await call("GET", `${ML}/`)).json || {};
  const marketFresh = mlStatus.weeks_since_data <= 3;
  r = await call("GET", `${F}/api/predictions?vegetable=Carrot&district=Kurunegala`);
  const pCarrot = r.json?.data;
  const f = pCarrot?.forecasts || [];
  record("TC-06a", "Prediction", "Forecast for supported vegetable/district", "200, 1/2/4-week forecasts with price range, Dambulla market",
    r.status === 200 && typeof pCarrot?.predictedPrice === "number" && f.length === 3 && f.every(x => x.low <= x.price && x.price <= x.high) && pCarrot.market === "Dambulla",
    `HTTP ${r.status} – last Rs ${pCarrot?.currentPrice}, next week Rs ${pCarrot?.predictedPrice} (${pCarrot?.predictedLow}–${pCarrot?.predictedHigh}), ±Rs ${pCarrot?.expectedError}, source=${pCarrot?.dataSource}, data as of ${pCarrot?.dataAsOf}`);
  r = await call("GET", `${F}/api/predictions?vegetable=Cabbage&district=Kurunegala`);
  const pCab = r.json?.data;
  record("TC-06b", "Prediction", "Outdated market data gives no change, trend or advice", marketFresh ? "200, market data current" : "200, dataSource outdated, change/trend/advice null",
    r.status === 200 && (marketFresh ? pCab?.dataSource === "market" : (pCab?.dataSource === "outdated" && pCab?.changePct === null && pCab?.trend === null && pCab?.advice === null)),
    `HTTP ${r.status} – source=${pCab?.dataSource}, ${pCab?.weeksSinceData} weeks old, changePct=${pCab?.changePct}, trend=${pCab?.trend}`);
  r = await call("GET", `${F}/api/predictions/all?district=Kurunegala`);
  record("TC-06c", "Prediction", "Bulk forecasts for a district", "200, 9 vegetables", r.status === 200 && r.json.data.length === 9, `HTTP ${r.status} – ${r.json?.data?.length} results`);
  r = await call("GET", `${F}/api/predictions?vegetable=Brinjal&district=Ampara`);
  record("TC-06d", "Prediction", "Forecast for Brinjal in Ampara", "200", r.status === 200, `HTTP ${r.status} – predicted Rs ${r.json?.data?.predictedPrice}`);
  // 12 weeks of earlier Carrot listings in Matale (Dambulla area) -> marketplace forecast
  const farmerB = fb.json?.user?.id;
  const hist = [];
  for (let i = 12; i >= 1; i--) {
    hist.push((await pool.query(
      `INSERT INTO vegetables (farmer_id, name, category, price, quantity, district, description, created_at)
       VALUES ($1, 'Carrot', 'Root Vegetables', $2, 1, 'Matale', 'history', date_trunc('week', NOW()) - make_interval(weeks => $3::int) + INTERVAL '2 days') RETURNING id`,
      [farmerB, 240 + (12 - i) * 5, i])).rows[0].id);
  }
  r = await call("GET", `${F}/api/predictions?vegetable=Carrot&district=Kandy`);
  const pMk = r.json?.data;
  record("TC-06e", "Prediction", "Forecast from 12 weeks of FreshLanka listing prices", marketFresh ? "200, market data used (current)" : "200, dataSource marketplace, change + advice given",
    r.status === 200 && (marketFresh ? pMk?.dataSource === "market" : (pMk?.dataSource === "marketplace" && pMk?.currentPrice === 295 && typeof pMk?.changePct === "number" && !!pMk?.advice)),
    `HTTP ${r.status} – source=${pMk?.dataSource}, last Rs ${pMk?.currentPrice}, next week Rs ${pMk?.predictedPrice}, change ${pMk?.changePct}%, advice ${pMk?.advice?.verdict}`);
  await pool.query("DELETE FROM vegetables WHERE id = ANY($1)", [hist]);
  r = await call("GET", `${F}/api/predictions?vegetable=Tomato&district=Colombo&priceType=Retail`);
  record("TC-06f", "Prediction", "Retail forecast (Pettah) for Tomato", "200, Pettah retail", r.status === 200 && r.json?.data?.market === "Pettah" && r.json?.data?.priceType === "Retail", `HTTP ${r.status} – ${r.json?.data?.market} ${r.json?.data?.priceType} Rs ${r.json?.data?.predictedPrice}`);
  r = await call("GET", `${F}/api/predictions?vegetable=Leeks&district=Kurunegala`);
  record("TC-07a", "Prediction", "Unsupported vegetable", "400 JSON error", r.status === 400, `HTTP ${r.status}`);
  r = await call("GET", `${F}/api/predictions?vegetable=Carrot&district=Atlantis`);
  record("TC-07b", "Prediction", "Unsupported district", "400 JSON error", r.status === 400, `HTTP ${r.status}`);

  // ── Decision support ────────────────────────────────────────────────────
  r = await call("GET", `${F}/api/ai/verdicts?district=Kurunegala`, { token: tokA });
  record("TC-08a", "Decision support", "Verdicts for fresh listings", "200, every listing WAIT", r.status === 200 && r.json.data.length === 3 && r.json.data.every(v => v.verdict === "WAIT"),
    `HTTP ${r.status} – ${r.json?.data?.map(v => `${v.vegetable}:${v.verdict}`).join(", ")}`);
  await pool.query("UPDATE vegetables SET created_at = NOW() - INTERVAL '5 days' WHERE farmer_id = $1", [farmerA]);
  r = await call("GET", `${F}/api/ai/verdicts?district=Kurunegala`, { token: tokA });
  record("TC-08b", "Decision support", "Verdicts after listings are 5 days old", "200, SELL_NOW or FIND_BUYER", r.status === 200 && r.json.data.every(v => ["SELL_NOW", "FIND_BUYER"].includes(v.verdict)),
    `HTTP ${r.status} – ${r.json?.data?.map(v => `${v.vegetable}(5d,${v.trend ?? "n/a"}):${v.verdict}`).join(", ")}`);
  r = await call("GET", `${F}/api/ai/verdicts`);
  record("TC-08c", "Decision support", "Verdicts without a token", "401", r.status === 401, `HTTP ${r.status}`);
  const withAdvice = [pCarrot, pCab, pMk].filter(p => p?.advice);
  const same = withAdvice.length > 0 && withAdvice.every(p => p.advice.verdict === rules.computeVerdict({ daysListed: 0, trend: p.trend, demand: p.demand }).verdict);
  record("TC-08d", "Decision support", "'Best time' advice uses the same rule as the Selling Assistant", "Advice equals computeVerdict() for the same inputs", same,
    `${withAdvice.map(p => `${p.vegetable} (${p.dataSource}): ${p.advice.verdict}`).join(", ")} — rule match=${same}`);
  r = await call("POST", `${F}/api/watchlist`, { token: tokA, body: { vegetable: "Carrot", district: "Kurunegala" } });
  record("TC-09a", "Decision support", "Add item to watchlist", "201", r.status === 201, `HTTP ${r.status}`);
  await call("POST", `${F}/api/watchlist`, { token: tokA, body: { vegetable: "Carrot", district: "Kurunegala" } });
  const wl = await call("GET", `${F}/api/watchlist`, { token: tokA });
  record("TC-09b", "Decision support", "Add the same item twice", "no duplicate row", wl.json?.data?.length === 1, `rows=${wl.json?.data?.length}`);
  r = await call("POST", `${F}/api/watchlist`, { token: tokA, body: { vegetable: "Leeks", district: "Kurunegala" } });
  record("TC-09c", "Decision support", "Watch an unsupported vegetable", "400", r.status === 400, `HTTP ${r.status}`);
  await call("POST", `${F}/api/watchlist`, { token: tokA, body: { vegetable: "Cabbage", district: "Kurunegala" } });
  r = await call("GET", `${F}/api/watchlist/alerts`, { token: tokA });
  const alerts = r.json?.data || [];
  record("TC-09d", "Decision support", "Price alerts for watched items", "200, only current moves ≥ 5%", r.status === 200 && alerts.every(a => Math.abs(a.changePct) >= 5 && a.dataSource !== "outdated"),
    `HTTP ${r.status} – ${alerts.map(a => `${a.vegetable} ${a.changePct}%`).join(", ") || "no alerts"}`);
  record("TC-09e", "Decision support", "No alert from outdated market data (Cabbage)", marketFresh ? "n/a (market data current)" : "Cabbage not in alerts", marketFresh || !alerts.some(a => a.vegetable === "Cabbage"), `alerts for Cabbage: ${alerts.filter(a => a.vegetable === "Cabbage").length}`);
  await pool.query("UPDATE vegetables SET harvest_date = NULL, created_at = NOW() WHERE farmer_id = $1", [farmerA]);
  r = await call("POST", `${F}/api/ai/freshness-advice`, { token: tokA, body: {} });
  record("TC-10a", "Decision support", "Freshness check when all listings are fresh", "200, no alerts", r.status === 200 && (r.json?.alerts || []).length === 0, `HTTP ${r.status}`);
  await pool.query("UPDATE vegetables SET harvest_date = CURRENT_DATE - 25 WHERE id = $1", [L3]);
  r = await call("POST", `${F}/api/ai/freshness-advice`, { token: tokA, body: {} });
  record("TC-10b", "Decision support", "Freshness check with an ageing onion listing (no API key)", "503 JSON (LLM not configured)", r.status === 503, `HTTP ${r.status} – ${String(r.json?.error).slice(0, 40)}`);

  // ── Marketplace ─────────────────────────────────────────────────────────
  r = await call("GET", `${B}/match?vegetable=Carrot&quantity=50&district=Kandy`);
  const m = r.json?.data || [];
  record("TC-11a", "Marketplace", "Match buyer demand (Carrot, 50 kg, Kandy)", "200, Kandy listings first, then cheapest", r.status === 200 && m[0]?.district === "Kandy" && m[1]?.district === "Kandy" && m[0].pricePerKg <= m[1].pricePerKg,
    `HTTP ${r.status} – ${m.map(x => `${x.district} Rs${x.pricePerKg}`).join(" > ")}`);
  r = await call("GET", `${B}/match?vegetable=Carrot&quantity=150`);
  record("TC-11b", "Marketplace", "Match with quantity larger than most listings", "200, only listings ≥ 150 kg", r.status === 200 && (r.json?.data || []).length > 0 && (r.json?.data || []).every(x => x.availableKg >= 150), `HTTP ${r.status} – ${r.json?.data?.length} match(es)`);
  r = await call("GET", `${B}/match?quantity=10`);
  record("TC-11c", "Marketplace", "Match without vegetable", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("POST", `${B}/saved-farms`, { token: tokX, body: { farmer_id: farmerA } });
  record("TC-16a", "Marketplace", "Buyer saves a farm", "201", r.status === 201, `HTTP ${r.status}`);
  await call("POST", `${B}/saved-farms`, { token: tokX, body: { farmer_id: farmerA } });
  r = await call("GET", `${B}/saved-farms/buyer/${buyerX}`, { token: tokX });
  record("TC-16b", "Marketplace", "Saved farms list (after saving twice)", "200, one entry", r.status === 200 && r.json.data.length === 1, `HTTP ${r.status} – ${r.json?.data?.length} entry`);
  r = await call("DELETE", `${B}/saved-farms/${farmerA}`, { token: tokX });
  record("TC-16c", "Marketplace", "Buyer removes saved farm", "200", r.status === 200, `HTTP ${r.status}`);

  // ── Orders ──────────────────────────────────────────────────────────────
  r = await call("POST", `${B}/orders`, { token: tokX, body: { vegetable_id: L1, quantity: 40 } });
  const O1 = r.json?.data?.id;
  record("TC-12a", "Orders", "Place order within available quantity", "201, Pending, total = price × qty", r.status === 201 && Number(r.json.data.total_price) === 8800, `HTTP ${r.status} – total Rs ${Number(r.json?.data?.total_price)}`);
  let stock = Number((await pool.query("SELECT quantity FROM vegetables WHERE id=$1", [L1])).rows[0].quantity);
  record("TC-12d", "Orders", "Stock is reduced when an order is placed", "120 kg → 80 kg", stock === 80, `stock ${stock} kg`);
  r = await call("POST", `${B}/orders`, { token: tokX, body: { vegetable_id: L1, quantity: 1000 } });
  record("TC-12b", "Orders", "Order more than available stock", "400", r.status === 400, `HTTP ${r.status} – ${r.json?.error}`);
  r = await call("POST", `${B}/orders`, { token: tokX, body: { vegetable_id: L1, quantity: -5 } });
  record("TC-12c", "Orders", "Order with negative quantity", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("PATCH", `${F}/orders/${O1}/status`, { token: tokA, body: { status: "Confirmed" } });
  record("TC-13a", "Orders", "Farmer confirms own order", "200, Confirmed", r.status === 200 && r.json.data.status === "Confirmed", `HTTP ${r.status}`);
  r = await call("PATCH", `${F}/orders/${O1}/status`, { token: tokA, body: { status: "Shipped" } });
  record("TC-13b", "Orders", "Set an invalid status", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("PATCH", `${F}/orders/${O1}/status`, { token: tokB, body: { status: "Delivered" } });
  record("TC-13c", "Orders", "Another farmer updates this farmer's order", "404", r.status === 404, `HTTP ${r.status}`);
  r = await call("PATCH", `${F}/orders/${O1}/status`, { token: tokA, body: { status: "Pending" } });
  record("TC-13d", "Orders", "Move a Confirmed order back to Pending", "409 (transition not allowed)", r.status === 409, `HTTP ${r.status}`);
  r = await call("PATCH", `${B}/orders/${O1}/cancel`, { token: tokX, body: {} });
  stock = Number((await pool.query("SELECT quantity FROM vegetables WHERE id=$1", [L1])).rows[0].quantity);
  record("TC-14a", "Orders", "Buyer cancels a Confirmed order; stock restored", "200, Cancelled, stock back to 120 kg", r.status === 200 && r.json.data.status === "Cancelled" && stock === 120, `HTTP ${r.status} – ${r.json?.data?.status}; stock ${stock} kg`);
  r = await call("PATCH", `${F}/orders/${O1}/status`, { token: tokA, body: { status: "Pending" } });
  record("TC-13e", "Orders", "Re-open a Cancelled order", "409 (Cancelled is final)", r.status === 409, `HTTP ${r.status}`);
  const O2 = (await call("POST", `${B}/orders`, { token: tokX, body: { vegetable_id: L1, quantity: 10 } })).json?.data?.id;
  r = await call("PATCH", `${F}/orders/${O2}/status`, { token: tokA, body: { status: "Delivered" } });
  record("TC-13f", "Orders", "Mark a Pending order as Delivered (skips Confirmed)", "409", r.status === 409, `HTTP ${r.status}`);
  await call("PATCH", `${F}/orders/${O2}/status`, { token: tokA, body: { status: "Confirmed" } });
  await call("PATCH", `${F}/orders/${O2}/status`, { token: tokA, body: { status: "Delivered" } });
  r = await call("PATCH", `${B}/orders/${O2}/cancel`, { token: tokX, body: {} });
  record("TC-14b", "Orders", "Buyer cancels a Delivered order", "400", r.status === 400, `HTTP ${r.status}`);
  r = await call("GET", `${B}/orders/buyer/${buyerX}`, { token: tokX });
  record("TC-14c", "Orders", "Buyer views own orders", "200, 2 orders", r.status === 200 && r.json.data.length === 2, `HTTP ${r.status} – ${r.json?.data?.map(o => o.status).join(", ")}`);
  r = await call("GET", `${F}/farmers/${farmerA}/stats`, { token: tokA });
  record("TC-14d", "Orders", "Farmer dashboard statistics", "200, revenue counts the delivered order only", r.status === 200 && r.json.data.revenue === 2200, `HTTP ${r.status} – ${JSON.stringify(r.json?.data)}`);

  // ── Messaging ───────────────────────────────────────────────────────────
  r = await call("POST", `${B}/messages`, { token: tokX, body: { receiver_id: farmerA, receiver_type: "farmer", content: "Is the carrot still available?" } });
  record("TC-15a", "Messaging", "Buyer sends message (with token)", "201", r.status === 201, `HTTP ${r.status}`);
  r = await call("POST", `${B}/messages`, { body: { receiver_id: farmerA, content: "hi" } });
  record("TC-15b", "Messaging", "Send message without token", "401", r.status === 401, `HTTP ${r.status}`);
  r = await call("GET", `${F}/messages/${farmerA}`, { token: tokA });
  record("TC-15c", "Messaging", "Farmer opens conversation list", "200 with 1 conversation", r.status === 200 && r.json.data.length === 1, `HTTP ${r.status} – ${r.json?.data?.length} conversation(s)`);

  // ── Language (TC-17) ────────────────────────────────────────────────────
  const tr = fs.readFileSync(path.join(__dirname, "../../Froentend/i18n/translations.js"), "utf8")
    .replace("export const translations", "module.exports.translations");
  const mod = { exports: {} }; new Function("module", tr)(mod);
  const { en, si } = mod.exports.translations;
  const missing = Object.keys(en).filter(k => !si[k]);
  record("TC-17a", "Language", "Every English interface key has a Sinhala translation", "0 missing keys", missing.length === 0, `${Object.keys(en).length} keys, ${missing.length} missing`);
  const t = (lang, key) => mod.exports.translations[lang]?.[key] ?? en[key] ?? key;
  const ok17 = t("si", "marketPrices") === si.marketPrices && t("en", "marketPrices") === en.marketPrices && t("si", "noSuchKey") === "noSuchKey";
  record("TC-17b", "Language", "t() returns Sinhala after switching language, with English fallback", "Sinhala text; unknown key falls back", ok17, `si: ${t("si", "marketPrices")} | en: ${t("en", "marketPrices")}`);

  // ── AI assistant ────────────────────────────────────────────────────────
  r = await call("POST", `${F}/api/ai/chat`, { body: { messages: [{ role: "user", content: "hi" }] } });
  record("TC-19a", "AI assistant", "FreshBot chat without token", "401", r.status === 401, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/ai/chat`, { token: tokA, body: { messages: [{ role: "user", content: "hi" }] } });
  record("TC-19b", "AI assistant", "FreshBot chat with token, no API key on server", "503 JSON, key never sent to app", r.status === 503 && !/sk-ant/.test(r.text), `HTTP ${r.status}`);

  // ── Access control ──────────────────────────────────────────────────────
  r = await call("PATCH", `${F}/orders/${O2}/status`, { body: { status: "Cancelled", farmerId: farmerA } });
  record("SEC-01", "Access control", "Change order status with no token", "401", r.status === 401, `HTTP ${r.status}`);
  r = await call("GET", `${B}/orders/buyer/${buyerX}`);
  record("SEC-02", "Access control", "Read a buyer's orders with no token", "401", r.status === 401, `HTTP ${r.status}`);
  r = await call("DELETE", `${F}/api/vegetables/${L2}`);
  record("SEC-03", "Access control", "Delete a listing with no token", "401", r.status === 401, `HTTP ${r.status}`);
  r = await call("GET", `${F}/messages/${farmerA}`, { token: tokX });
  record("SEC-04", "Access control", "Buyer token used on farmer-only messages route", "403", r.status === 403, `HTTP ${r.status}`);
  r = await call("GET", `${F}/no/such/route`);
  record("SEC-05", "Error handling", "Unknown route", "404 JSON (not HTML)", r.status === 404 && r.json !== null, `HTTP ${r.status}`);
  r = await call("DELETE", `${F}/api/vegetables/${L2}`, { token: tokB });
  const stillThere = (await pool.query("SELECT 1 FROM vegetables WHERE id=$1", [L2])).rows.length === 1;
  record("SEC-06", "Access control", "Farmer deletes another farmer's listing", "404, listing kept", r.status === 404 && stillThere, `HTTP ${r.status}; listing kept=${stillThere}`);
  r = await call("GET", `${F}/api/watchlist/alerts`);
  record("SEC-07", "Access control", "Read watchlist alerts with no token", "401", r.status === 401, `HTTP ${r.status}`);
  r = await call("PATCH", `${F}/orders/${O2}/status`, { token: tokX, body: { status: "Cancelled" } });
  record("SEC-08", "Access control", "Buyer token used on farmer order-status route", "403", r.status === 403, `HTTP ${r.status}`);
  r = await call("GET", `${B}/orders/buyer/${buyerX}`, { token: tokY });
  record("SEC-09", "Access control", "Buyer reads another buyer's orders", "403", r.status === 403, `HTTP ${r.status}`);
  r = await call("POST", `${F}/api/vegetables`, { token: tokX, form: listingForm({ ...base, name: "Carrot", price: 100, quantity: 5, district: "Kandy" }) });
  record("SEC-10", "Access control", "Buyer token used to create a listing", "403", r.status === 403, `HTTP ${r.status}`);

  // ── Resilience ──────────────────────────────────────────────────────────
  if (process.env.ML_STOP_CMD) {
    execSync(process.env.ML_STOP_CMD, { stdio: "ignore" });
    await new Promise(res => setTimeout(res, 1500));
    r = await call("GET", `${F}/api/predictions?vegetable=Carrot&district=Kurunegala`);
    record("TC-18a", "Resilience", "Prediction request while ML service is stopped", "502 JSON error", r.status === 502 && r.json?.success === false, `HTTP ${r.status} – ${r.json?.error}`);
    r = await call("GET", `${F}/api/ai/verdicts`, { token: tokA });
    record("TC-18b", "Resilience", "Selling verdicts while ML service is stopped", "200, listing-only verdicts", r.status === 200 && r.json.data.every(v => v.dataSource === "listing-only"),
      `HTTP ${r.status} – ${r.json?.data?.map(v => v.verdict).join(", ")}`);
    if (process.env.ML_START_CMD) execSync(process.env.ML_START_CMD, { stdio: "ignore" });
  }

  // ── Summary ─────────────────────────────────────────────────────────────
  const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const summary = {
    total: results.length, passed: results.filter(x => x.result === "Pass").length,
    failed: results.filter(x => x.result === "Fail").length,
    prediction_ms: { median: median(timings.prediction), max: Math.max(...timings.prediction) },
    other_ms: { median: median(timings.other), max: Math.max(...timings.other) },
  };
  fs.writeFileSync(path.join(__dirname, "functional_results.json"), JSON.stringify({ summary, results }, null, 2));
  console.log("\n", JSON.stringify(summary));
  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
