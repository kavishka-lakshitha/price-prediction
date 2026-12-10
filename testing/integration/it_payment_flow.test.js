// testing/integration/it_payment_flow.test.js — INTEGRATION: checkout → PayHere → payment notify → order status.
// One buyer goes through the whole online-payment flow of the buyer-service. The fake
// database keeps state between the steps (orders are stored and updated in memory).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const H = require("../helpers/harness");
const { db } = H;

const BUYER = H.token("buyer", 5);
const md5 = (s) => crypto.createHash("md5").update(String(s)).digest("hex").toUpperCase();
let svc;
const go = (m, p, o) => H.call(svc.base, m, p, o);

function statefulShop() {
  const stock = new Map([[1, { id: 1, farmer_id: 3, name: "Carrot", price: 220, available: 100, is_active: true }]]);
  const orders = [];
  db.on(/FROM vegetables v WHERE v.id = ANY/, () => [...stock.values()].map((v) => ({ ...v })));
  db.on(/UPDATE vegetables SET quantity = quantity - \$1/, (s, p) => { stock.get(p[1]).available -= p[0]; return []; });
  db.on(/INSERT INTO orders/, (s, p) => {
    const o = { id: 500 + orders.length, buyer_id: p[0], farmer_id: p[1], vegetable_id: p[2], quantity: p[3], price_per_kg: p[4], total_price: p[5],
      status: "Pending", checkout_ref: p[6], payment_method: p[7], payment_status: "Unpaid", delivery_address: p[8], contact_mobile: p[9], created_at: new Date().toISOString() };
    orders.push(o); return [o];
  });
  const withNames = (o) => ({ ...o, vegetable_name: "Carrot", first_name: "Kasun", last_name: "Silva", email: "kasun@example.com", mobile: "0771234567",
    district: "Kurunegala", farmer_first_name: "Nimal", farmer_last_name: "Perera", photos: [] });
  db.on(/WHERE o.checkout_ref = \$1 AND o.buyer_id = \$2/, (s, p) => orders.filter((o) => o.checkout_ref === p[0] && o.buyer_id === Number(p[1])).map(withNames));
  db.on(/SELECT COALESCE\(SUM\(total_price\),0\) AS due/, (s, p) => [{ due: orders.filter((o) => o.checkout_ref === p[0] && o.status !== "Cancelled").reduce((a, o) => a + o.total_price, 0) }]);
  db.on(/UPDATE orders SET payment_status = 'Paid'/, (s, p) => orders.filter((o) => o.checkout_ref === p[0] && o.payment_status !== "Paid")
    .map((o) => { o.payment_status = "Paid"; return { id: o.id, buyer_id: o.buyer_id, farmer_id: o.farmer_id, total_price: o.total_price }; }));
  return { stock, orders };
}
function notify(ref, amount, sig) {
  const b = { merchant_id: "1211149", order_id: ref, payment_id: "320099", payhere_amount: amount, payhere_currency: "LKR", status_code: "2" };
  b.md5sig = sig || md5(b.merchant_id + ref + amount + "LKR" + "2" + md5("test-merchant-secret"));
  return { raw: new URLSearchParams(b).toString(), headers: { "Content-Type": "application/x-www-form-urlencoded" } };
}
async function checkout() {
  return go("POST", "/orders/checkout", { token: BUYER, json: { items: [{ vegetable_id: 1, quantity: 40 }], delivery_address: "No 12, Main Street, Kurunegala",
    contact_mobile: "0771234567", payment_method: "PayHere" } });
}

test.before(async () => { svc = await H.loadService("buyer-service"); });
test.after(async () => { await svc.close(); });
test.beforeEach(() => db.reset());

test("IT_011 Checkout → PayHere link → PayHere form → payment notify → order shows Paid", async () => {
  const shop = statefulShop();
  const c = await checkout();
  const ref = c.json.data.checkout_ref;
  const start = await go("POST", "/payments/payhere/start", { token: BUYER, json: { checkout_ref: ref } });
  const link = new URL(start.json.data.checkoutUrl);
  const page = await go("GET", link.pathname + link.search);
  const amount = page.text.match(/name="amount" value="([\d.]+)"/)[1];
  const hook = await go("POST", "/payments/notify", notify(ref, amount));
  const after = await go("GET", `/orders/checkout/${ref}`, { token: BUYER });
  assert.equal(c.status, 201);
  assert.equal(shop.stock.get(1).available, 60);               // 100 − 40 kg
  assert.equal(start.json.data.amount, 8800);
  assert.equal(amount, "8800.00");
  assert.equal(hook.status, 200);
  assert.deepEqual([after.status, after.json.data.payment_status, after.json.data.total], [200, "Paid", 8800]);
  H.actual("IT-011", "checkout 201 (stock 100→60 kg) → start 200 (Rs 8,800) → PayHere form 200 → notify 200 → checkout status 'Paid'");
});

test("IT_012 Forged payment notification during the flow leaves the order Unpaid", async () => {
  statefulShop();
  const c = await checkout();
  const ref = c.json.data.checkout_ref;
  const fake = await go("POST", "/payments/notify", notify(ref, "8800.00", "0123456789ABCDEF0123456789ABCDEF"));
  const cheap = await go("POST", "/payments/notify", notify(ref, "1.00"));
  const after = await go("GET", `/orders/checkout/${ref}`, { token: BUYER });
  assert.equal(fake.status, 400);
  assert.equal(cheap.status, 400);
  assert.equal(after.json.data.payment_status, "Unpaid");
  H.actual("IT-012", "forged signature → 400; correctly signed Rs 1.00 → 400 (amount check); order still 'Unpaid'");
});
