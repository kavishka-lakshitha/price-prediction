// testing/unit/ut_backend.test.js — UNIT TESTS of backend functions (UT_001 – UT_019)
// Run:  node --test testing/unit/        (or scripts\run.bat unit)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const H = require("../helpers/harness");

const V = H.requireBackend("farmer-service", "../shared/validation.js");
const rulesMod = H.requireBackend("farmer-service", "utils/sellingRules.js");
const geo = H.requireBackend("farmer-service", "utils/districtGeo.js");
const ride = H.requireBackend("farmer-service", "utils/rideApps.js");
const road = H.requireBackend("farmer-service", "utils/roadDistance.js");
const img = H.requireBackend("farmer-service", "utils/imageStore.js");
const requireRole = H.requireBackend("farmer-service", "middleware/requireRole.js");
const pred = H.requireBackend("farmer-service", "controllers/predictionController.js");
const fresh = H.requireBackend("farmer-service", "controllers/freshnessAgentController.js");
const pay = H.requireBackend("buyer-service", "controllers/paymentController.js");

// tiny fake Express response
function fakeRes() {
  const r = { statusCode: 200, body: undefined };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}

test("UT_001 Login validation: a correct email is accepted", () => {
  const ok = ["nimal@gmail.com", "Kasun.Perera@freshlanka.lk", "  buyer1@yahoo.com  "].map(V.rules.email);
  assert.deepEqual(ok, [true, true, true]);
  H.actual("UT-001", "All 3 valid emails returned true");
});

test("UT_002 Login validation: wrong email formats and empty values are rejected", () => {
  const inputs = ["nimal@gmail", "nimal.gmail.com", "nimal @gmail.com", "", null, undefined, "a".repeat(95) + "@x.com"];
  const out = inputs.map(V.rules.email);
  assert.ok(out.every((x) => x === false));
  H.actual("UT-002", `All ${inputs.length} invalid values returned false (incl. empty, null, >100 chars)`);
});

test("UT_003 Login validation: password rule (8–72 chars, letters + numbers, string only)", () => {
  assert.equal(V.rules.password("Farmer123"), true);
  assert.equal(V.rules.password("abcdefgh"), false);     // no number
  assert.equal(V.rules.password("12345678"), false);     // no letter
  assert.equal(V.rules.password("Ab1"), false);          // too short
  assert.equal(V.rules.password("a1".repeat(37)), false); // 74 chars, too long
  assert.equal(V.rules.password(12345678), false);       // invalid type
  assert.equal(V.rules.password(""), false);             // empty
  H.actual("UT-003", "Farmer123 → true; no number / no letter / short / 74 chars / number type / empty → false");
});

test("UT_004 NIC validation: old (9 digits + V/X) and new (12 digits) formats", () => {
  assert.equal(V.rules.nic("901234567V"), true);
  assert.equal(V.rules.nic("199012345678"), true);
  assert.equal(V.rules.nic("90123456V"), false);
  assert.equal(V.rules.nic("ABCDEFGHIJKL"), false);
  H.actual("UT-004", "901234567V and 199012345678 valid; 90123456V and letters rejected");
});

test("UT_005 Mobile number validation and normalisation to 07XXXXXXXX", () => {
  assert.equal(V.rules.mobile("+94771234567"), true);
  assert.equal(V.rules.mobile("077-123 4567"), true);
  assert.equal(V.rules.mobile("0112345678"), false);    // landline
  assert.equal(V.normalizeMobile("+94771234567"), "0771234567");
  assert.equal(V.normalizeMobile("771234567"), "0771234567");
  H.actual("UT-005", "+94771234567 → 0771234567, 771234567 → 0771234567, landline 0112345678 rejected");
});

test("UT_006 Harvest date: real date, not in the future, within 60 days", () => {
  assert.equal(V.rules.harvestDate(H.today(0)), true);
  assert.equal(V.rules.harvestDate(H.today(-60)), true);
  assert.equal(V.rules.harvestDate(H.today(-61)), false);
  assert.equal(V.rules.harvestDate(H.today(3)), false);
  assert.equal(V.rules.harvestDate("2026-02-30"), false);
  assert.equal(V.rules.harvestDate("10/12/2026"), false);
  H.actual("UT-006", "today and 60 days ago valid; 61 days ago, +3 days, 2026-02-30, 10/12/2026 rejected");
});

test("UT_007 Price and quantity boundaries (0 < value ≤ 100,000)", () => {
  const p = [0, 1, 100000, 100001, -5, "abc", "250"].map(V.rules.price);
  assert.deepEqual(p, [false, true, true, false, false, false, true]);
  assert.equal(V.rules.quantity(0.5), true);
  assert.equal(V.rules.quantity(null), false);
  H.actual("UT-007", "0,100001,-5,'abc' rejected; 1, 100000, '250' accepted; null quantity rejected");
});

test("UT_008 reject(): sends HTTP 400 with the first error and all field errors", () => {
  const e = {};
  V.check(e, "email", false, "Enter a valid email address.");
  V.check(e, "email", false, "second message ignored");
  V.check(e, "district", false, "Select a valid district.");
  const res = fakeRes();
  assert.equal(V.reject(res, e), true);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { success: false, error: "Enter a valid email address.",
    fields: { email: "Enter a valid email address.", district: "Select a valid district." } });
  assert.equal(V.reject(fakeRes(), {}), false);
  H.actual("UT-008", "400 {error:'Enter a valid email address.', fields:{email, district}}; no errors → returns false");
});

test("UT_009 idParams(): non-numeric ids are stopped before reaching the database", () => {
  const handlers = {};
  V.idParams({ param: (name, fn) => { handlers[name] = fn; } }, ["id"]);
  const bad = fakeRes(); let passed = false;
  handlers.id({}, bad, () => {}, "abc");
  handlers.id({}, fakeRes(), () => { passed = true; }, "12");
  const zero = fakeRes(); handlers.id({}, zero, () => {}, "0");
  assert.equal(bad.statusCode, 400);
  assert.equal(bad.body.error, "Invalid id.");
  assert.equal(zero.statusCode, 400);
  assert.equal(passed, true);
  H.actual("UT-009", "'abc' and '0' → 400 'Invalid id.'; '12' → next()");
});

test("UT_010 trendFromChange(): ±2% band is 'stable'", () => {
  const t = rulesMod.trendFromChange;
  assert.deepEqual([t(3), t(-3), t(2), t(-2), t(1.5), t(null), t(undefined)], ["up", "down", "stable", "stable", "stable", null, null]);
  H.actual("UT-010", "3→up, -3→down, 2/-2/1.5→stable, null/undefined→null");
});

test("UT_011 computeVerdict(): stale listing with falling price or low demand → SELL_NOW", () => {
  const a = rulesMod.computeVerdict({ daysListed: 3, trend: "down", demand: "High" });
  const b = rulesMod.computeVerdict({ daysListed: 5, trend: "up", demand: "Low" });
  assert.equal(a.verdict, "SELL_NOW");
  assert.equal(b.verdict, "SELL_NOW");
  assert.match(a.reason, /price is predicted to fall/);
  assert.match(b.reason, /demand is low/);
  H.actual("UT-011", `3 days + down → ${a.verdict}; 5 days + Low demand → ${b.verdict}`);
});

test("UT_012 computeVerdict(): FIND_BUYER and WAIT rules", () => {
  const c = rulesMod.computeVerdict;
  const r1 = c({ daysListed: 4, trend: "stable", demand: "Medium" });
  const r2 = c({ daysListed: 1, trend: "up", demand: "High" });
  const r3 = c({ daysListed: 1, trend: "up", demand: "Low" });
  const r4 = c({});
  assert.equal(r1.verdict, "FIND_BUYER");
  assert.deepEqual([r2.verdict, r2.waitDays], ["WAIT", 2]);
  assert.deepEqual([r3.verdict, r3.waitDays], ["WAIT", 3]);
  assert.deepEqual([r4.verdict, r4.waitDays], ["WAIT", 3]);
  H.actual("UT-012", "4 days stable → FIND_BUYER; fresh+up → WAIT 2 days; fresh+up+Low demand → WAIT 3; empty input → WAIT 3");
});

test("UT_013 requireRole(): token missing / invalid / wrong role / correct role", () => {
  const mw = requireRole("farmer");
  const run = (auth) => { const res = fakeRes(); const req = { headers: auth ? { authorization: auth } : {} }; let next = false;
    mw(req, res, () => { next = true; }); return { res, req, next }; };
  const none = run(null);
  const bad = run("Bearer not.a.jwt");
  const other = run(`Bearer ${H.token("farmer", 1, "another-secret")}`);
  const buyer = run(`Bearer ${H.token("buyer", 5)}`);
  const ok = run(`Bearer ${H.token("farmer", 7)}`);
  assert.deepEqual([none.res.statusCode, none.res.body.error], [401, "No token provided"]);
  assert.deepEqual([bad.res.statusCode, bad.res.body.error], [401, "Invalid or expired token"]);
  assert.equal(other.res.statusCode, 401);
  assert.deepEqual([buyer.res.statusCode, buyer.res.body.error], [403, "This action is only available to farmers."]);
  assert.equal(ok.next, true);
  assert.equal(ok.req.user.id, 7);
  H.actual("UT-013", "no token 401, bad/forged token 401, buyer token 403, farmer token → next() with req.user.id=7");
});

test("UT_014 roadKm(): district-to-district road distance estimate", () => {
  const kc = geo.roadKm("Kandy", "Colombo");
  assert.equal(geo.roadKm("Kandy", "Kandy"), 15);
  assert.ok(kc > 80 && kc < 130, `Kandy→Colombo ${kc}`);
  assert.equal(kc, geo.roadKm("Colombo", "Kandy"));
  assert.equal(geo.roadKm("Kandy", "Atlantis"), null);
  H.actual("UT-014", `same district 15 km; Kandy→Colombo ${kc} km (both directions equal); unknown district → null`);
});

test("UT_015 estimateTrip(): cost = loaded km × rate + empty km × half rate, min charge, rounded to Rs 50", () => {
  const km = (a, b) => ({ "Matale|Colombo": 130, "Kandy|Matale": 25 }[`${a}|${b}`] ?? 15);
  const t = geo.estimateTrip({ baseDistrict: "Kandy", pickupDistrict: "Matale", dropDistrict: "Colombo", ratePerKm: 120, minCharge: 2000, km });
  // 130*120 + 25*120*0.5 = 15600 + 1500 = 17100
  assert.deepEqual(t, { distanceKm: 130, approachKm: 25, cost: 17100 });
  const short = geo.estimateTrip({ baseDistrict: "Kandy", pickupDistrict: "Kandy", dropDistrict: "Kandy", ratePerKm: 60, minCharge: 2500, km });
  assert.equal(short.cost, 2500);
  assert.equal(geo.estimateTrip({ baseDistrict: "Kandy", pickupDistrict: "Kandy", dropDistrict: "Atlantis", ratePerKm: 60, minCharge: 0 }), null);
  H.actual("UT-015", "Kandy→Matale→Colombo = Rs 17,100; short trip uses min charge Rs 2,500; unknown drop → null");
});

test("UT_016 rideAppLinks(): PickMe Truck + prefilled Uber link", () => {
  const links = ride.rideAppLinks("Kandy", "Colombo");
  assert.deepEqual(links.map((l) => l.id), ["pickme", "uber"]);
  assert.equal(links[0].prefilled, false);
  assert.match(links[1].url, /^https:\/\/m\.uber\.com\/ul\/\?action=setPickup/);
  assert.match(decodeURIComponent(links[1].url), /pickup\[latitude\]=7\.2906/);
  assert.deepEqual(ride.rideAppLinks("Atlantis", "Colombo"), []);
  process.env.RIDE_APPS = "off";
  assert.deepEqual(ride.rideAppLinks("Kandy", "Colombo"), []);
  delete process.env.RIDE_APPS;
  H.actual("UT-016", "Kandy→Colombo gives PickMe (not prefilled) + Uber link with Kandy coordinates; unknown district or RIDE_APPS=off → []");
});

test("UT_017 roadDistances(): offline fallback to the straight-line estimate", async () => {
  process.env.ROUTING_API = "off";
  const dist = await road.roadDistances([["Kandy", "Colombo"]]);
  assert.equal(dist.source, "estimate");
  assert.equal(dist("Kandy", "Colombo"), geo.roadKm("Kandy", "Colombo"));
  assert.equal(dist("Galle", "Galle"), 15);
  assert.equal(dist("Galle", "Atlantis"), null);
  H.actual("UT-017", `source='estimate', Kandy→Colombo ${dist("Kandy", "Colombo")} km, same district 15, unknown null`);
});

test("UT_018 Photo check: only real JPG/PNG/WEBP bytes are accepted (file content, not the name)", () => {
  const fs = require("fs"), path = require("path");
  const png = fs.readFileSync(path.join(H.TEST_DATA, "real_photo.png"));
  const fake = fs.readFileSync(path.join(H.TEST_DATA, "fake_photo.jpg"));
  assert.equal(img.detectImageType(png), "image/png");
  assert.equal(img.detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), "image/jpeg");
  assert.equal(img.detectImageType(fake), null);
  assert.equal(img.detectImageType(Buffer.alloc(0)), null);
  assert.equal(img.detectImageType(null), null);
  assert.throws(() => img.checkFiles([{ originalname: "fake_photo.jpg", buffer: fake }]),
    (e) => e.status === 400 && e.message === '"fake_photo.jpg" is not a real JPG, PNG or WEBP image.');
  H.actual("UT-018", "PNG and JPEG bytes detected; text renamed .jpg, empty and null → null; checkFiles throws 400");
});

test("UT_019 PayHere signature: matches the documented formula and changes when the amount is tampered", () => {
  const md5 = (s) => crypto.createHash("md5").update(s).digest("hex").toUpperCase();
  const n = { merchant_id: "1211149", order_id: "FLTEST123", payhere_amount: "8800.00", payhere_currency: "LKR", status_code: "2" };
  const expected = md5("1211149" + "FLTEST123" + "8800.00" + "LKR" + "2" + md5("test-merchant-secret"));
  assert.equal(pay.notifySignature(n), expected);
  assert.notEqual(pay.notifySignature({ ...n, payhere_amount: "1.00" }), expected);
  assert.equal(pay.checkoutHash("FLTEST123", 8800, "LKR"), md5("1211149FLTEST1238800.00LKR" + md5("test-merchant-secret")));
  H.actual("UT-019", "Signature equals MD5 formula; amount 8800→1.00 gives a different signature");
});

test("UT_020 normalizeVegetable(): Sinhala/English listing names map to model vegetables", () => {
  const n = pred.normalizeVegetable;
  assert.deepEqual([n("wambatu"), n("Big  Onion"), n(" Tomatoes "), n("gova"), n("Leeks"), n(""), n(null)],
    ["Brinjal", "Onion", "Tomato", "Cabbage", null, null, null]);
  H.actual("UT-020", "wambatu→Brinjal, 'Big  Onion'→Onion, ' Tomatoes '→Tomato, gova→Cabbage; Leeks/empty/null → null");
});

test("UT_021 Freshness agent: listings near/over shelf life are flagged, most urgent first", async () => {
  const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
  H.db.reset();
  H.db.on(/FROM vegetables WHERE farmer_id/, [
    { id: 1, name: "Carrot", price: 300, quantity: 50, harvest_date: daysAgo(2), created_at: daysAgo(2) },  // 2/14 fresh
    { id: 2, name: "Tomato", price: 250, quantity: 20, harvest_date: daysAgo(5), created_at: daysAgo(5) },  // 5/6 warning
    { id: 3, name: "Beans", price: 400, quantity: 10, harvest_date: daysAgo(7), created_at: daysAgo(7) },   // 7/5 critical
    { id: 4, name: "Gotukola", price: 100, quantity: 5, harvest_date: null, created_at: daysAgo(8) },     // default 7 → critical
  ]);
  const alerts = await fresh.getFreshnessAlertsForFarmer(1);
  assert.deepEqual(alerts.map((a) => [a.vegetable, a.level]), [["Beans", "critical"], ["Gotukola", "critical"], ["Tomato", "warning"]]);
  H.actual("UT-021", "Carrot (2/14 days) not flagged; Tomato warning; Beans and Gotukola (no harvest date, default 7) critical, sorted by urgency");
});
