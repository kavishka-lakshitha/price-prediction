// testing/api/api_buyer.test.js — BACKEND API TESTS, buyer-service (port 5003)
// Real server.js in-process, PostgreSQL replaced by helpers/fakePg.js.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const H = require("../helpers/harness");
const { db } = H;

const BUYER = H.token("buyer", 5);
const FARMER = H.token("farmer", 1);
const REF = "FLTESTREF123";
const md5 = (s) => crypto.createHash("md5").update(String(s)).digest("hex").toUpperCase();
let svc;
const go = (m, p, o) => H.call(svc.base, m, p, o);
const data = (f) => JSON.parse(fs.readFileSync(path.join(H.TEST_DATA, f), "utf8"));

// stock in the fake database: Carrot 100 kg @ Rs 220, Beans 50 kg @ Rs 400
function stockRules() {
  db.on(/FROM vegetables v WHERE v.id = ANY/, [
    { id: 1, farmer_id: 3, name: "Carrot", price: 220, available: 100, is_active: true },
    { id: 2, farmer_id: 4, name: "Beans", price: 400, available: 50, is_active: true },
  ]);
  let nextId = 100;
  db.on(/INSERT INTO orders/, (sql, p) => [{ id: nextId++, farmer_id: p[1], vegetable_id: p[2], quantity: p[3], price_per_kg: p[4],
    total_price: p[5], status: "Pending", payment_method: p[7], payment_status: "Unpaid", created_at: new Date().toISOString() }]);
}
function unpaidCheckoutRule(method = "PayHere") {
  db.on(/FROM orders o JOIN vegetables v ON v.id = o.vegetable_id JOIN buyers b/, [
    { id: 100, total_price: 8800, payment_method: method, payment_status: "Unpaid", status: "Pending", farmer_id: 3,
      delivery_address: "No 12, Main Street, Kurunegala", contact_mobile: "0771234567", vegetable_name: "Carrot",
      first_name: "Kasun", last_name: "Silva", email: "kasun@example.com", mobile: "0771234567", district: "Kurunegala" },
  ]);
}
function notifyBody(over = {}) {
  const b = { merchant_id: "1211149", order_id: REF, payment_id: "320025", payhere_amount: "8800.00", payhere_currency: "LKR", status_code: "2", ...over };
  b.md5sig = over.md5sig || md5(b.merchant_id + b.order_id + b.payhere_amount + b.payhere_currency + b.status_code + md5("test-merchant-secret"));
  return new URLSearchParams(b).toString();
}
const form = (body) => ({ raw: body, headers: { "Content-Type": "application/x-www-form-urlencoded" } });

test.before(async () => { svc = await H.loadService("buyer-service"); });
test.after(async () => { await svc.close(); });
test.beforeEach(() => { db.reset(); process.env.PAYHERE_MERCHANT_SECRET = "test-merchant-secret"; });

test("HLT_007 GET /health (buyer-service)", async () => {
  const r = await go("GET", "/health");
  assert.deepEqual([r.status, r.json], [200, { status: "ok", service: "buyer-service" }]);
  H.actual("HLT-007", `HTTP ${r.status} ${JSON.stringify(r.json)}`);
});

// ── listings and matching ───────────────────────────────────────────────────
test("LST_001 Browse listings with filters", async () => {
  db.on(/FROM vegetables v JOIN farmers f/, [{ id: 1, name: "Carrot", price_per_kg: 220 }]);
  const r = await go("GET", "/listings/vegetables?q=carrot&district=Kurunegala&sort=price_asc&min_price=100");
  assert.equal(r.status, 200);
  const q = db.sent(/FROM vegetables v JOIN farmers f/)[0];
  assert.deepEqual(q.params.slice(0, 3), ["%carrot%", "Kurunegala", 100]);   // values are SQL parameters, not pasted into SQL
  assert.match(q.sql, /ORDER BY v.price ASC/);
  H.actual("LST-001", "HTTP 200; search/district/price sent as SQL parameters ($1..$n), sorted by price");
});

test("LST_002 Browse listings with an invalid sort value", async () => {
  const r = await go("GET", "/listings/vegetables?sort=hack");
  assert.deepEqual([r.status, r.json.error], [400, "sort must be one of: newest, price_asc, price_desc, quantity"]);
  H.actual("LST-002", `HTTP ${r.status} "${r.json.error}"`);
});

test("LST_003 Browse listings with an unknown district", async () => {
  const r = await go("GET", "/listings/vegetables?district=Atlantis");
  assert.deepEqual([r.status, r.json.error], [400, "Unknown district."]);
  H.actual("LST-003", `HTTP ${r.status} "${r.json.error}"`);
});

test("LST_004 Search text longer than 60 characters / negative price filter", async () => {
  const a = await go("GET", "/listings/vegetables?q=" + "x".repeat(61));
  const b = await go("GET", "/listings/vegetables?min_price=-10");
  assert.deepEqual([a.status, a.json.error], [400, "Search text is too long."]);
  assert.deepEqual([b.status, b.json.error], [400, "Price filters must be positive numbers."]);
  H.actual("LST-004", `HTTP 400 "${a.json.error}"; HTTP 400 "${b.json.error}"`);
});

test("LST_005 Listing detail with invalid and unknown ids", async () => {
  const a = await go("GET", "/listings/vegetables/abc");
  const b = await go("GET", "/listings/vegetables/4040");
  assert.deepEqual([a.status, a.json.error], [400, "Invalid id."]);
  assert.deepEqual([b.status, b.json.error], [404, "This vegetable is no longer listed."]);
  H.actual("LST-005", `abc → HTTP 400 "${a.json.error}"; 4040 → HTTP 404 "${b.json.error}"`);
});

test("MCH_001 Buyer matching returns farmer listings", async () => {
  db.on(/FROM vegetables v\s+JOIN farmers f ON v.farmer_id = f.id\s+WHERE LOWER\(v.name\)/, [
    { vegetable_id: 1, name: "Carrot", price: 220, quantity: 100, listing_district: "Kurunegala", farmer_id: 3, first_name: "Nimal", last_name: "Perera", farmer_district: "Kurunegala" },
  ]);
  const r = await go("GET", "/match?vegetable=Carrot&quantity=50&district=Kurunegala");
  assert.equal(r.status, 200);
  assert.equal(r.json.success, true);
  assert.deepEqual(db.sent(/WHERE LOWER\(v.name\)/)[0].params, ["Carrot", 50, "Kurunegala"]);
  H.actual("MCH-001", `HTTP 200, ${JSON.stringify(r.json).length} bytes, query params [Carrot, 50, Kurunegala]`);
});

test("MCH_002 Matching with a too-short vegetable name", async () => {
  const r = await go("GET", "/match?vegetable=a");
  assert.deepEqual([r.status, r.json.error], [400, "Enter the vegetable you need (2–60 characters)."]);
  H.actual("MCH-002", `HTTP ${r.status} "${r.json.error}"`);
});

test("MCH_003 Matching with a negative / non-numeric quantity", async () => {
  const a = await go("GET", "/match?vegetable=Carrot&quantity=-1");
  const b = await go("GET", "/match?vegetable=Carrot&quantity=abc");
  assert.deepEqual([a.status, a.json.error], [400, "Quantity must be between 0 and 100,000 kg."]);
  assert.equal(b.status, 400);
  H.actual("MCH-003", `-1 and 'abc' → HTTP 400 "${a.json.error}"`);
});

test("MCH_004 Matching with an unknown district", async () => {
  const r = await go("GET", "/match?vegetable=Carrot&district=Atlantis");
  assert.deepEqual([r.status, r.json.error], [400, "Unknown district."]);
  H.actual("MCH-004", `HTTP ${r.status} "${r.json.error}"`);
});

// ── checkout and orders ─────────────────────────────────────────────────────
test("CHK_001 Checkout a cart with two items", async () => {
  stockRules();
  const r = await go("POST", "/orders/checkout", { token: BUYER, json: data("checkout_valid.json") });
  assert.equal(r.status, 201);
  assert.equal(r.json.data.total, 12800);                 // 40 × 220 + 10 × 400
  assert.match(r.json.data.checkout_ref, /^FL[A-Z0-9]{6,30}$/);
  assert.equal(r.json.data.orders.length, 2);
  assert.ok(db.sent(/^BEGIN$/).length === 1 && db.sent(/^COMMIT$/).length === 1);
  assert.match(db.sent(/FROM vegetables v WHERE v.id = ANY/)[0].sql, /FOR UPDATE/);
  H.actual("CHK-001", `HTTP 201, total Rs ${r.json.data.total}, 2 orders, ref ${r.json.data.checkout_ref.slice(0, 4)}…; one transaction with SELECT … FOR UPDATE`);
});

test("CHK_002 Checkout more than the available stock", async () => {
  stockRules();
  const r = await go("POST", "/orders/checkout", { token: BUYER, json: data("checkout_over_stock.json") });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, "Only 100 kg of Carrot is available.");
  assert.ok(db.sent(/^ROLLBACK$/).length >= 1);
  assert.equal(db.sent(/INSERT INTO orders/).length, 0);
  H.actual("CHK-002", `HTTP 409 "${r.json.error}", transaction rolled back, no order saved`);
});

test("CHK_003 Checkout an empty cart", async () => {
  const r = await go("POST", "/orders/checkout", { token: BUYER, json: { ...data("checkout_valid.json"), items: [] } });
  assert.deepEqual([r.status, r.json.error], [400, "Your cart must have between 1 and 20 items."]);
  H.actual("CHK-003", `HTTP ${r.status} "${r.json.error}"`);
});

test("CHK_004 Checkout with the same product twice", async () => {
  const r = await go("POST", "/orders/checkout", { token: BUYER, json: { ...data("checkout_valid.json"), items: [{ vegetable_id: 1, quantity: 5 }, { vegetable_id: 1, quantity: 6 }] } });
  assert.deepEqual([r.status, r.json.error], [400, "The same product appears twice in the cart."]);
  H.actual("CHK-004", `HTTP ${r.status} "${r.json.error}"`);
});

test("CHK_005 Checkout with missing address, bad mobile and unknown payment method", async () => {
  const r = await go("POST", "/orders/checkout", { token: BUYER, json: { items: [{ vegetable_id: 1, quantity: 5 }], contact_mobile: "123", payment_method: "Bitcoin" } });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.json.fields).sort(), ["contact_mobile", "delivery_address", "payment_method"]);
  H.actual("CHK-005", `HTTP 400 "${r.json.error}" + fields contact_mobile, payment_method`);
});

test("CHK_006 Checkout without a token / with a farmer token", async () => {
  const a = await go("POST", "/orders/checkout", { json: data("checkout_valid.json") });
  const b = await go("POST", "/orders/checkout", { token: FARMER, json: data("checkout_valid.json") });
  assert.deepEqual([a.status, a.json.error], [401, "No token provided"]);
  assert.deepEqual([b.status, b.json.error], [403, "This action is only available to buyers."]);
  H.actual("CHK-006", `no token → 401 "${a.json.error}"; farmer token → 403 "${b.json.error}"`);
});

test("CHK_007 Buyer reads another buyer's orders (IDOR)", async () => {
  const r = await go("GET", "/orders/buyer/99", { token: BUYER });
  assert.deepEqual([r.status, r.json.error], [403, "You can only view your own orders."]);
  H.actual("CHK-007", `HTTP ${r.status} "${r.json.error}"`);
});

test("CHK_008 Order with invalid id / invalid status filter / bad checkout reference", async () => {
  const a = await go("GET", "/orders/abc", { token: BUYER });
  const b = await go("GET", "/orders/buyer/5?status=Lost", { token: BUYER });
  const c = await go("GET", "/orders/checkout/bad-ref", { token: BUYER });
  assert.deepEqual([a.status, a.json.error], [400, "Invalid id."]);
  assert.deepEqual([b.status, b.json.error], [400, "Invalid status filter."]);
  assert.deepEqual([c.status, c.json.error], [400, "Invalid checkout reference."]);
  H.actual("CHK-008", `400 "${a.json.error}"; 400 "${b.json.error}"; 400 "${c.json.error}"`);
});

test("CHK_009 Order that does not belong to the buyer", async () => {
  const r = await go("GET", "/orders/123", { token: BUYER });
  assert.deepEqual([r.status, r.json.error], [404, "Order not found."]);
  assert.deepEqual(db.sent(/WHERE o.id = \$1 AND o.buyer_id = \$2/)[0].params, ["123", 5]);
  H.actual("CHK-009", `HTTP ${r.status} "${r.json.error}" (query filtered by buyer 5 from the token)`);
});

test("CHK_010 Cancel an order that is already delivered", async () => {
  const r = await go("PATCH", "/orders/100/cancel", { token: BUYER });
  assert.deepEqual([r.status, r.json.error], [400, "This order cannot be cancelled (not found, not yours, or already delivered/cancelled)."]);
  H.actual("CHK-010", `HTTP ${r.status} "${r.json.error.slice(0, 40)}…"`);
});

test("CHK_011 Buy-now order more than the stock", async () => {
  stockRules();
  const r = await go("POST", "/orders", { token: BUYER, json: { vegetable_id: 1, quantity: 150 } });
  assert.deepEqual([r.status, r.json.error], [400, "Only 100kg available."]);
  H.actual("CHK-011", `HTTP ${r.status} "${r.json.error}"`);
});

// ── PayHere payment ─────────────────────────────────────────────────────────
test("PAY_001 Start a PayHere payment (signed link, amount from the database)", async () => {
  unpaidCheckoutRule();
  const r = await go("POST", "/payments/payhere/start", { token: BUYER, json: { checkout_ref: REF } });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.amount, 8800);
  assert.match(r.json.data.checkoutUrl, new RegExp(`/payments/payhere/checkout/${REF}\\?b=5&exp=\\d+&sig=[a-f0-9]{40}$`));
  H.actual("PAY-001", `HTTP 200, amount Rs ${r.json.data.amount} (from DB), signed link valid 30 min, sandbox ${r.json.data.sandbox}`);
});

test("PAY_002 Start payment for a cash-on-delivery order", async () => {
  unpaidCheckoutRule("COD");
  const r = await go("POST", "/payments/payhere/start", { token: BUYER, json: { checkout_ref: REF } });
  assert.deepEqual([r.status, r.json.error], [400, "This order is cash on delivery."]);
  H.actual("PAY-002", `HTTP ${r.status} "${r.json.error}"`);
});

test("PAY_003 Start payment with an invalid reference / when PayHere is not configured", async () => {
  const a = await go("POST", "/payments/payhere/start", { token: BUYER, json: { checkout_ref: "1 OR 1=1" } });
  process.env.PAYHERE_MERCHANT_SECRET = "";
  const b = await go("POST", "/payments/payhere/start", { token: BUYER, json: { checkout_ref: REF } });
  assert.deepEqual([a.status, a.json.error], [400, "Invalid checkout reference."]);
  assert.equal(b.status, 503);
  assert.equal(b.json.error, "Online payment is not configured on the server. Please choose Cash on Delivery.");
  H.actual("PAY-003", `'1 OR 1=1' → 400 "${a.json.error}"; no secret → 503`);
});

test("PAY_004 Open the signed checkout page (PayHere form with server-side hash)", async () => {
  unpaidCheckoutRule();
  const start = await go("POST", "/payments/payhere/start", { token: BUYER, json: { checkout_ref: REF } });
  const url = new URL(start.json.data.checkoutUrl);
  const r = await go("GET", url.pathname + url.search);
  const hash = md5("1211149" + REF + "8800.00" + "LKR" + md5("test-merchant-secret"));
  assert.equal(r.status, 200);
  assert.match(r.text, /action="https:\/\/sandbox\.payhere\.lk\/pay\/checkout"/);
  assert.ok(r.text.includes(`name="hash" value="${hash}"`));
  assert.ok(!r.text.includes("test-merchant-secret"));
  H.actual("PAY-004", "HTTP 200 HTML form to sandbox.payhere.lk, correct MD5 hash, merchant secret not in the page");
});

test("PAY_005 Open the checkout page with a tampered signature", async () => {
  unpaidCheckoutRule();
  const r = await go("GET", `/payments/payhere/checkout/${REF}?b=6&exp=${Date.now() + 60000}&sig=${"0".repeat(40)}`);
  assert.equal(r.status, 400);
  assert.match(r.text, /Payment link expired/);
  H.actual("PAY-005", "HTTP 400 HTML 'Payment link expired' (buyer id changed, signature wrong)");
});

test("PAY_006 PayHere notify with a valid signature marks the orders Paid", async () => {
  db.on(/SELECT COALESCE\(SUM\(total_price\),0\) AS due/, [{ due: "8800.00" }]);
  db.on(/UPDATE orders SET payment_status = 'Paid'/, [{ id: 100, buyer_id: 5, farmer_id: 3, total_price: 8800 }]);
  const r = await go("POST", "/payments/notify", form(notifyBody()));
  assert.equal(r.status, 200);
  assert.equal(db.sent(/UPDATE orders SET payment_status = 'Paid'/).length, 1);
  assert.equal(db.sent(/INSERT INTO payments/)[0].params[5], true);
  assert.equal(db.sent(/INSERT INTO notifications/).length, 2);
  H.actual("PAY-006", "HTTP 200, payment logged verified=true, orders set to Paid, buyer + farmer notified");
});

test("PAY_007 PayHere notify with a forged signature is rejected", async () => {
  const r = await go("POST", "/payments/notify", form(notifyBody({ md5sig: "ABCDEF0123456789ABCDEF0123456789" })));
  assert.equal(r.status, 400);
  assert.equal(db.sent(/UPDATE orders SET payment_status = 'Paid'/).length, 0);
  assert.equal(db.sent(/INSERT INTO payments/)[0].params[5], false);
  H.actual("PAY-007", "HTTP 400, logged verified=false, order stays Unpaid");
});

test("PAY_008 PayHere notify with a changed amount is rejected", async () => {
  db.on(/SELECT COALESCE\(SUM\(total_price\),0\) AS due/, [{ due: "8800.00" }]);
  const r = await go("POST", "/payments/notify", form(notifyBody({ payhere_amount: "10.00" })));
  assert.equal(r.status, 400);
  assert.equal(db.sent(/UPDATE orders SET payment_status = 'Paid'/).length, 0);
  H.actual("PAY-008", "HTTP 400 (Rs 10.00 paid vs Rs 8,800 due), order stays Unpaid");
});

test("PAY_009 PayHere notify with an empty body", async () => {
  const r = await go("POST", "/payments/notify", form(""));
  assert.equal(r.status, 400);
  H.actual("PAY-009", `HTTP ${r.status}, nothing updated`);
});

test("PAY_010 Payment return and cancel pages", async () => {
  const a = await go("GET", "/payments/payhere/return?ref=" + REF);
  const b = await go("GET", "/payments/payhere/cancel?ref=" + REF);
  assert.equal(a.status, 200); assert.match(a.text, /Thank you!/);
  assert.equal(b.status, 200); assert.match(b.text, /No money was taken/);
  H.actual("PAY-010", "return → 200 'Thank you!'; cancel → 200 'Payment cancelled … No money was taken'");
});

// ── cart, saved farms, profile, messages, notifications ─────────────────────
test("CRT_001 Save the cart with items that are not a list", async () => {
  const r = await go("PUT", "/cart", { token: BUYER, json: { items: "carrot" } });
  assert.deepEqual([r.status, r.json.error], [400, "items must be a list."]);
  H.actual("CRT-001", `HTTP ${r.status} "${r.json.error}"`);
});

test("CRT_002 Save the cart with a zero quantity / invalid id", async () => {
  const a = await go("PUT", "/cart", { token: BUYER, json: { items: [{ vegetable_id: 1, quantity: 0 }] } });
  const b = await go("PUT", "/cart", { token: BUYER, json: { items: [{ vegetable_id: "x", quantity: 2 }] } });
  assert.deepEqual([a.status, a.json.error], [400, "Each quantity must be between 0.01 and 100,000 kg."]);
  assert.deepEqual([b.status, b.json.error], [400, "Each item needs a valid vegetable_id."]);
  H.actual("CRT-002", `400 "${a.json.error}"; 400 "${b.json.error}"`);
});

test("SAV_001 Save a farm with an invalid / unknown farmer", async () => {
  const a = await go("POST", "/saved-farms", { token: BUYER, json: { farmer_id: "x" } });
  const b = await go("POST", "/saved-farms", { token: BUYER, json: { farmer_id: 404 } });
  assert.deepEqual([a.status, a.json.error], [400, "A valid farmer_id is required."]);
  assert.deepEqual([b.status, b.json.error], [404, "Farmer not found."]);
  H.actual("SAV-001", `'x' → 400 "${a.json.error}"; 404 → 404 "${b.json.error}"`);
});

test("BPR_001 Buyer opens another buyer's profile", async () => {
  const r = await go("GET", "/buyers/9/profile", { token: BUYER });
  assert.deepEqual([r.status, r.json.error], [403, "Forbidden"]);
  H.actual("BPR-001", `HTTP ${r.status} "${r.json.error}"`);
});

test("MSG_003 Buyer sends a message longer than 1000 characters", async () => {
  const r = await go("POST", "/messages", { token: BUYER, json: { receiver_id: 3, receiver_type: "farmer", content: "a".repeat(1001) } });
  assert.deepEqual([r.status, r.json.error], [400, "A message can be at most 1000 characters."]);
  H.actual("MSG-003", `HTTP ${r.status} "${r.json.error}"`);
});

test("NTF_002 Buyer notifications list with unread count", async () => {
  db.on(/FROM notifications WHERE user_id/, [{ id: 1, is_read: false }, { id: 2, is_read: true }, { id: 3, is_read: false }]);
  const r = await go("GET", "/notifications", { token: BUYER });
  assert.equal(r.status, 200);
  assert.equal(r.json.unreadCount, 2);
  assert.deepEqual(db.sent(/FROM notifications WHERE user_id/)[0].params, [5, "buyer"]);
  H.actual("NTF-002", "HTTP 200, 3 notifications, unreadCount 2, filtered by buyer 5 from the token");
});
