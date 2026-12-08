// buyer-service/controllers/paymentController.js
// Online payment with PayHere (Sri Lanka). The app NEVER sees card numbers:
//
//  1. App -> POST /payments/payhere/start {checkout_ref}          (buyer token)
//     Server checks the orders belong to the buyer and are unpaid, totals the
//     amount FROM THE DATABASE, and returns a short-lived signed URL.
//  2. App opens that URL in the browser -> GET /payments/payhere/checkout/:ref
//     Server builds the PayHere form (with the MD5 hash made with the merchant
//     secret, which stays on the server) and auto-submits it to PayHere.
//  3. The buyer pays on PayHere's own page (card / eZ Cash / etc.).
//  4. PayHere -> POST /payments/notify (server to server). We recompute md5sig;
//     only a matching signature with status_code 2 marks the orders Paid.
//  5. The app asks GET /orders/checkout/:ref to show the result.
//
// Settings (.env): PAYHERE_MERCHANT_ID, PAYHERE_MERCHANT_SECRET, PAYHERE_SANDBOX=true|false,
//                  PUBLIC_URL (address PayHere can reach for notify; e.g. an ngrok URL)

const crypto = require('crypto');
const { pool } = require('../utils/db');
const { notify } = require('../../shared/notify');

const md5u = (s) => crypto.createHash('md5').update(String(s)).digest('hex').toUpperCase();
const MERCHANT_ID = () => process.env.PAYHERE_MERCHANT_ID;
const SECRET = () => process.env.PAYHERE_MERCHANT_SECRET;
const SANDBOX = () => String(process.env.PAYHERE_SANDBOX ?? 'true') !== 'false';
const CHECKOUT_URL = () => (SANDBOX() ? 'https://sandbox.payhere.lk/pay/checkout' : 'https://www.payhere.lk/pay/checkout');
const LINK_TTL_MS = 30 * 60 * 1000;
const REF_RE = /^FL[A-Z0-9]{6,30}$/;

const publicUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
const sign = (ref, buyerId, exp) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${ref}|${buyerId}|${exp}`).digest('hex').slice(0, 40);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// PayHere checkout hash (documented formula)
const checkoutHash = (orderId, amount, currency) =>
  md5u(MERCHANT_ID() + orderId + Number(amount).toFixed(2) + currency + md5u(SECRET()));
// PayHere notify signature
const notifySignature = ({ merchant_id, order_id, payhere_amount, payhere_currency, status_code }) =>
  md5u(merchant_id + order_id + payhere_amount + payhere_currency + status_code + md5u(SECRET()));

async function unpaidCheckout(ref, buyerId) {
  const r = await pool.query(
    `SELECT o.id, o.total_price, o.payment_method, o.payment_status, o.status, o.farmer_id, o.delivery_address, o.contact_mobile,
            v.name AS vegetable_name, b.first_name, b.last_name, b.email, b.mobile, b.district
       FROM orders o JOIN vegetables v ON v.id = o.vegetable_id JOIN buyers b ON b.id = o.buyer_id
      WHERE o.checkout_ref = $1 AND o.buyer_id = $2 ORDER BY o.id`,
    [ref, buyerId]
  );
  const live = r.rows.filter((o) => o.status !== 'Cancelled');
  return { rows: r.rows, live, amount: Math.round(live.reduce((s, o) => s + Number(o.total_price), 0) * 100) / 100 };
}

// POST /payments/payhere/start  { checkout_ref }
const startPayHere = async (req, res) => {
  if (!MERCHANT_ID() || !SECRET()) {
    return res.status(503).json({ success: false, error: 'Online payment is not configured on the server. Please choose Cash on Delivery.' });
  }
  const ref = String(req.body?.checkout_ref || '');
  if (!REF_RE.test(ref)) return res.status(400).json({ success: false, error: 'Invalid checkout reference.' });
  try {
    const c = await unpaidCheckout(ref, req.user.id);
    if (!c.rows.length) return res.status(404).json({ success: false, error: 'Checkout not found.' });
    if (c.rows[0].payment_method !== 'PayHere') return res.status(400).json({ success: false, error: 'This order is cash on delivery.' });
    if (!c.live.length) return res.status(409).json({ success: false, error: 'These orders were cancelled.' });
    if (c.live.every((o) => o.payment_status === 'Paid')) return res.status(409).json({ success: false, error: 'This order is already paid.' });
    const exp = Date.now() + LINK_TTL_MS;
    const url = `${publicUrl(req)}/payments/payhere/checkout/${ref}?b=${req.user.id}&exp=${exp}&sig=${sign(ref, req.user.id, exp)}`;
    res.json({ success: true, data: { checkoutUrl: url, amount: c.amount, currency: 'LKR', sandbox: SANDBOX() } });
  } catch (err) {
    console.error('startPayHere error:', err.message);
    res.status(500).json({ success: false, error: 'Could not start the payment.' });
  }
};

const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>body{font-family:system-ui,sans-serif;background:#F6F8F4;color:#1a2410;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
.c{background:#fff;border-radius:16px;padding:28px;max-width:360px;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.08)}h1{font-size:20px;color:#2E7D32}p{color:#555;line-height:1.5}</style></head>
<body><div class="c">${body}</div></body></html>`;

// GET /payments/payhere/checkout/:ref?b=&exp=&sig=   (opened in the phone's browser)
const checkoutPage = async (req, res) => {
  const ref = String(req.params.ref);
  const { b, exp, sig } = req.query;
  const valid = REF_RE.test(ref) && /^\d+$/.test(String(b)) && /^\d+$/.test(String(exp)) && Number(exp) > Date.now()
    && typeof sig === 'string' && sig.length === 40
    && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(ref, b, exp)));
  if (!valid) return res.status(400).send(page('Link expired', '<h1>Payment link expired</h1><p>Go back to the FreshLanka app and tap “Pay now” again.</p>'));
  try {
    const c = await unpaidCheckout(ref, Number(b));
    if (!c.live.length || c.live.every((o) => o.payment_status === 'Paid')) {
      return res.send(page('Nothing to pay', '<h1>Nothing to pay</h1><p>This order is already paid or was cancelled. You can return to the app.</p>'));
    }
    const o = c.rows[0];
    const base = publicUrl(req);
    const fields = {
      merchant_id: MERCHANT_ID(),
      return_url: `${base}/payments/payhere/return?ref=${ref}`,
      cancel_url: `${base}/payments/payhere/cancel?ref=${ref}`,
      notify_url: `${base}/payments/notify`,
      order_id: ref,
      items: c.live.map((x) => x.vegetable_name).join(', ').slice(0, 100),
      currency: 'LKR',
      amount: c.amount.toFixed(2),
      first_name: o.first_name, last_name: o.last_name, email: o.email,
      phone: o.contact_mobile || o.mobile,
      address: (o.delivery_address || o.district || 'Sri Lanka').slice(0, 100),
      city: o.district || 'Colombo', country: 'Sri Lanka',
      hash: checkoutHash(ref, c.amount, 'LKR'),
    };
    const inputs = Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
    res.send(page('Redirecting to PayHere', `<h1>Redirecting to PayHere…</h1><p>Amount: <b>Rs ${esc(c.amount.toFixed(2))}</b></p>
<form id="f" method="post" action="${CHECKOUT_URL()}">${inputs}<button type="submit">Continue</button></form>
<script>document.getElementById('f').submit();</script>`));
  } catch (err) {
    console.error('checkoutPage error:', err.message);
    res.status(500).send(page('Error', '<h1>Something went wrong</h1><p>Please go back to the app and try again.</p>'));
  }
};

const returnPage = (_req, res) =>
  res.send(page('Payment submitted', '<h1>Thank you!</h1><p>Your payment was submitted. Return to the FreshLanka app and tap “Check payment status”.</p>'));
const cancelPage = (_req, res) =>
  res.send(page('Payment cancelled', '<h1>Payment cancelled</h1><p>No money was taken. Return to the FreshLanka app to try again or change to Cash on Delivery.</p>'));

// POST /payments/notify   (application/x-www-form-urlencoded, from PayHere's servers)
const paymentNotify = async (req, res) => {
  const b = req.body || {};
  const ref = String(b.order_id || '');
  const verified = !!SECRET() && !!b.md5sig && String(b.merchant_id) === String(MERCHANT_ID()) && notifySignature(b) === String(b.md5sig).toUpperCase();
  try {
    await pool.query(
      `INSERT INTO payments (checkout_ref, amount, currency, status_code, payment_id, verified, raw)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [ref.slice(0, 40), Number(b.payhere_amount) || null, String(b.payhere_currency || '').slice(0, 5), Number(b.status_code) || null,
       String(b.payment_id || '').slice(0, 60), verified, JSON.stringify({ ...b, md5sig: undefined })]
    );
    if (!verified || !REF_RE.test(ref)) {
      console.warn('PayHere notify rejected (bad signature) for', ref);
      return res.sendStatus(400);
    }
    const code = Number(b.status_code);
    if (code === 2) {
      // amount must match what we expected (sum of live orders)
      const due = await pool.query(`SELECT COALESCE(SUM(total_price),0) AS due FROM orders WHERE checkout_ref = $1 AND status <> 'Cancelled'`, [ref]);
      if (Math.abs(Number(due.rows[0].due) - Number(b.payhere_amount)) > 0.01) {
        console.warn('PayHere amount mismatch for', ref);
        return res.sendStatus(400);
      }
      const upd = await pool.query(
        `UPDATE orders SET payment_status = 'Paid', paid_at = NOW(), updated_at = NOW()
          WHERE checkout_ref = $1 AND status <> 'Cancelled' AND payment_status <> 'Paid'
          RETURNING id, buyer_id, farmer_id, total_price`,
        [ref]
      );
      if (upd.rows.length) {
        await notify(pool, { userId: upd.rows[0].buyer_id, userType: 'buyer', type: 'payment', orderId: upd.rows[0].id,
          title: 'Payment received', message: `We received your payment of Rs ${Number(b.payhere_amount).toFixed(2)} for checkout ${ref}.` });
        for (const o of upd.rows) {
          await notify(pool, { userId: o.farmer_id, userType: 'farmer', type: 'payment', orderId: o.id,
            title: 'Order paid', message: `Order #${o.id} was paid online (Rs ${Number(o.total_price).toFixed(2)}).` });
        }
      }
    } else if (code === -1 || code === -2) {
      await pool.query(`UPDATE orders SET payment_status = 'Failed', updated_at = NOW() WHERE checkout_ref = $1 AND payment_status = 'Unpaid'`, [ref]);
    }
    res.sendStatus(200);
  } catch (err) {
    console.error('paymentNotify error:', err.message);
    res.sendStatus(500);
  }
};

module.exports = { startPayHere, checkoutPage, returnPage, cancelPage, paymentNotify, checkoutHash, notifySignature };
