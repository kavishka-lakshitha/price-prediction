// buyer-service/controllers/orderController.js
// Buyer orders: checkout (cart -> orders), list, detail, cancel.
//
// Checkout runs in ONE database transaction:
//   1. lock every listing in the cart (SELECT ... FOR UPDATE, in id order to avoid deadlocks)
//   2. check each listing is still active and has enough stock
//   3. take the price from the database (never from the app), reduce stock, insert orders
//   4. COMMIT - or ROLLBACK everything if any item fails
// So two buyers can never buy the same last kilograms, and a half-placed cart is impossible.

const crypto = require('crypto');
const { pool } = require('../utils/db');
const { rules, check, reject, normalizeMobile, str } = require('../../shared/validation');
const { notify } = require('../../shared/notify');

const PAYMENT_METHODS = ['COD', 'PayHere'];
const MAX_ITEMS = 20;

const newCheckoutRef = () => 'FL' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(3).toString('hex').toUpperCase();
const kg = (n) => Math.round(Number(n) * 100) / 100;

function validateCheckout(body) {
  const e = {};
  const items = Array.isArray(body.items) ? body.items : [];
  check(e, 'items', items.length >= 1 && items.length <= MAX_ITEMS, `Your cart must have between 1 and ${MAX_ITEMS} items.`);
  const ids = new Set();
  items.forEach((it, i) => {
    check(e, 'items', it && rules.id(it.vegetable_id), `Item ${i + 1}: invalid product.`);
    check(e, 'items', it && rules.quantity(it.quantity) && kg(it.quantity) === Number(it.quantity), `Item ${i + 1}: quantity must be between 0.01 and 100,000 kg.`);
    if (it && ids.has(String(it.vegetable_id))) check(e, 'items', false, 'The same product appears twice in the cart.');
    if (it) ids.add(String(it.vegetable_id));
  });
  const address = str(body.delivery_address);
  check(e, 'delivery_address', address.length >= 10 && address.length <= 300, 'Enter a full delivery address (10–300 characters).');
  check(e, 'contact_mobile', rules.mobile(body.contact_mobile), 'Enter a valid Sri Lankan mobile number (07XXXXXXXX).');
  check(e, 'payment_method', PAYMENT_METHODS.includes(body.payment_method), 'Choose Cash on Delivery or PayHere.');
  check(e, 'note', rules.text(300)(body.note), 'The note can be at most 300 characters.');
  return { errors: e, items };
}

// Places all items in one transaction. Returns { ref, orders, total }.
async function createOrders(buyerId, items, { address, mobile, method, note }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ids = items.map((i) => Number(i.vegetable_id)).sort((a, b) => a - b);
    const vegRes = await client.query(
      `SELECT v.id, v.farmer_id, v.name, v.price, v.quantity AS available, v.is_active
         FROM vegetables v WHERE v.id = ANY($1::int[]) ORDER BY v.id FOR UPDATE`,
      [ids]
    );
    const byId = new Map(vegRes.rows.map((r) => [Number(r.id), r]));
    const problems = [];
    for (const it of items) {
      const v = byId.get(Number(it.vegetable_id));
      if (!v || !v.is_active) problems.push({ vegetable_id: Number(it.vegetable_id), error: 'This product is no longer available.' });
      else if (Number(it.quantity) > Number(v.available)) problems.push({ vegetable_id: v.id, name: v.name, available: Number(v.available), error: `Only ${Number(v.available)} kg of ${v.name} is available.` });
    }
    if (problems.length) {
      await client.query('ROLLBACK');
      const err = new Error(problems[0].error);
      err.status = 409; err.problems = problems;
      throw err;
    }

    const ref = newCheckoutRef();
    const orders = [];
    for (const it of items) {
      const v = byId.get(Number(it.vegetable_id));
      const qty = kg(it.quantity);
      const total = Math.round(Number(v.price) * qty * 100) / 100;
      await client.query('UPDATE vegetables SET quantity = quantity - $1, updated_at = NOW() WHERE id = $2', [qty, v.id]);
      const r = await client.query(
        `INSERT INTO orders (buyer_id, farmer_id, vegetable_id, quantity, price_per_kg, total_price, status,
                             checkout_ref, payment_method, payment_status, delivery_address, contact_mobile, buyer_note)
         VALUES ($1, $2, $3, $4, $5, $6, 'Pending', $7, $8, 'Unpaid', $9, $10, $11)
         RETURNING id, farmer_id, vegetable_id, quantity, price_per_kg, total_price, status, payment_method, payment_status, created_at`,
        [buyerId, v.farmer_id, v.id, qty, v.price, total, ref, method, address, mobile, note || null]
      );
      orders.push({ ...r.rows[0], vegetable_name: v.name });
    }
    await client.query('COMMIT');
    return { ref, orders, total: Math.round(orders.reduce((s, o) => s + Number(o.total_price), 0) * 100) / 100 };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function notifyNewOrders(buyerId, orders, method) {
  for (const o of orders) {
    await notify(pool, {
      userId: o.farmer_id, userType: 'farmer', type: 'order', orderId: o.id,
      title: 'New order received',
      message: `Order #${o.id}: ${Number(o.quantity)} kg of ${o.vegetable_name} (Rs ${Number(o.total_price).toLocaleString('en-LK')}, ${method === 'COD' ? 'cash on delivery' : 'online payment'}).`,
    });
  }
  await notify(pool, {
    userId: buyerId, userType: 'buyer', type: 'order', orderId: orders[0]?.id,
    title: 'Order placed',
    message: `Your order of ${orders.length} item(s) was sent to the farmer${orders.length > 1 ? 's' : ''}. You will be notified when it is confirmed.`,
  });
}

// POST /orders/checkout
const checkout = async (req, res) => {
  const { errors, items } = validateCheckout(req.body || {});
  if (reject(res, errors)) return;
  try {
    const result = await createOrders(req.user.id, items, {
      address: str(req.body.delivery_address),
      mobile: normalizeMobile(req.body.contact_mobile),
      method: req.body.payment_method,
      note: str(req.body.note),
    });
    await notifyNewOrders(req.user.id, result.orders, req.body.payment_method);
    res.status(201).json({
      success: true,
      message: 'Order placed.',
      data: {
        checkout_ref: result.ref,
        total: result.total,
        payment_method: req.body.payment_method,
        payment_status: 'Unpaid',
        orders: result.orders.map((o) => ({ ...o, quantity: Number(o.quantity), price_per_kg: Number(o.price_per_kg), total_price: Number(o.total_price) })),
      },
    });
  } catch (err) {
    if (err.status === 409) return res.status(409).json({ success: false, error: err.message, problems: err.problems });
    console.error('checkout error:', err.message);
    res.status(500).json({ success: false, error: 'Could not place the order. Please try again.' });
  }
};

// POST /orders   { vegetable_id, quantity }  — single item ("Buy now"; kept for older app versions)
const placeOrder = async (req, res) => {
  const quantity = Number(req.body?.quantity);
  if (!rules.id(req.body?.vegetable_id) || !rules.quantity(quantity)) {
    return res.status(400).json({ success: false, error: 'vegetable_id and a quantity between 0.01 and 100,000 kg are required.' });
  }
  const mobile = req.body.contact_mobile;
  if (mobile !== undefined && !rules.mobile(mobile)) {
    return res.status(400).json({ success: false, error: 'Enter a valid Sri Lankan mobile number (07XXXXXXXX).' });
  }
  try {
    const result = await createOrders(req.user.id, [{ vegetable_id: req.body.vegetable_id, quantity }], {
      address: str(req.body.delivery_address).slice(0, 300) || null,
      mobile: mobile ? normalizeMobile(mobile) : null,
      method: 'COD',
      note: str(req.body.note).slice(0, 300),
    });
    await notifyNewOrders(req.user.id, result.orders, 'COD');
    const o = result.orders[0];
    res.status(201).json({ success: true, data: { id: o.id, status: o.status, total_price: Number(o.total_price), created_at: o.created_at, checkout_ref: result.ref }, message: 'Order placed.' });
  } catch (err) {
    if (err.status === 409) {
      const p = err.problems?.[0];
      return res.status(p && p.available !== undefined ? 400 : 404).json({ success: false, error: p?.available !== undefined ? `Only ${p.available}kg available.` : 'Listing not found.' });
    }
    console.error('placeOrder error:', err.message);
    res.status(500).json({ success: false, error: 'Could not place order.' });
  }
};

const ORDER_SELECT = `
  SELECT o.id, o.quantity, o.price_per_kg, o.total_price, o.status, o.created_at, o.updated_at,
         o.checkout_ref, o.payment_method, o.payment_status, o.paid_at, o.delivery_address, o.contact_mobile, o.buyer_note,
         o.buyer_id, o.farmer_id, o.vegetable_id,
         v.name AS vegetable_name, v.photos,
         f.first_name AS farmer_first_name, f.last_name AS farmer_last_name, f.farm_name,
         f.mobile AS farmer_mobile, f.district
    FROM orders o
    JOIN vegetables v ON o.vegetable_id = v.id
    JOIN farmers f ON o.farmer_id = f.id`;

const shapeOrder = (r) => ({
  ...r,
  quantity: Number(r.quantity),
  price_per_kg: Number(r.price_per_kg),
  total_price: Number(r.total_price),
  photo: Array.isArray(r.photos) && r.photos[0]?.url ? r.photos[0].url : null,
  farmer_name: `${r.farmer_first_name} ${r.farmer_last_name}`,
  // fields used by OrderDetail.js
  quantity_kg: Number(r.quantity),
  total_amount: Number(r.total_price),
  farmer_district: r.district,
});

// GET /orders/buyer/:buyerId?limit=&status=
const getOrdersForBuyer = async (req, res) => {
  if (Number(req.params.buyerId) !== Number(req.user.id)) {
    return res.status(403).json({ success: false, error: 'You can only view your own orders.' });
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200);
  const { status } = req.query;
  if (status && !['Pending', 'Confirmed', 'Delivered', 'Cancelled'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status filter.' });
  }
  try {
    const params = [req.user.id];
    let where = 'WHERE o.buyer_id = $1';
    if (status) { params.push(status); where += ` AND o.status = $${params.length}`; }
    params.push(limit);
    const result = await pool.query(`${ORDER_SELECT} ${where} ORDER BY o.created_at DESC, o.id DESC LIMIT $${params.length}`, params);
    res.json({ success: true, data: result.rows.map(shapeOrder) });
  } catch (err) {
    console.error('getOrdersForBuyer error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load orders.' });
  }
};

// GET /buyers/:buyerId/stats
const getBuyerStats = async (req, res) => {
  if (Number(req.params.buyerId) !== Number(req.user.id)) {
    return res.status(403).json({ success: false, error: 'You can only view your own statistics.' });
  }
  try {
    const result = await pool.query(
      `SELECT COUNT(*)::int AS total_orders,
              COUNT(*) FILTER (WHERE status IN ('Pending','Confirmed'))::int AS active_orders,
              COALESCE(SUM(total_price) FILTER (WHERE status IN ('Confirmed','Delivered')), 0) AS total_spent
         FROM orders WHERE buyer_id = $1`,
      [req.user.id]
    );
    const row = result.rows[0];
    res.json({ success: true, data: { totalOrders: row.total_orders, activeOrders: row.active_orders, totalSpent: Number(row.total_spent) } });
  } catch (err) {
    console.error('getBuyerStats error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load stats.' });
  }
};

// GET /orders/:id
const getOrderById = async (req, res) => {
  try {
    const result = await pool.query(`${ORDER_SELECT} WHERE o.id = $1 AND o.buyer_id = $2`, [req.params.id, req.user.id]);
    if (!result.rows.length) return res.status(404).json({ success: false, error: 'Order not found.' });
    res.json({ success: true, data: shapeOrder(result.rows[0]) });
  } catch (err) {
    console.error('getOrderById error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load order.' });
  }
};

// GET /orders/checkout/:ref  — every order created by one checkout (used after payment)
const getCheckout = async (req, res) => {
  const ref = str(req.params.ref);
  if (!/^FL[A-Z0-9]{6,30}$/.test(ref)) return res.status(400).json({ success: false, error: 'Invalid checkout reference.' });
  try {
    const result = await pool.query(`${ORDER_SELECT} WHERE o.checkout_ref = $1 AND o.buyer_id = $2 ORDER BY o.id`, [ref, req.user.id]);
    if (!result.rows.length) return res.status(404).json({ success: false, error: 'Checkout not found.' });
    const orders = result.rows.map(shapeOrder);
    const live = orders.filter((o) => o.status !== 'Cancelled');
    const paymentStatus = live.length && live.every((o) => o.payment_status === 'Paid') ? 'Paid'
      : live.some((o) => o.payment_status === 'Failed') ? 'Failed' : 'Unpaid';
    res.json({
      success: true,
      data: {
        checkout_ref: ref,
        payment_method: orders[0].payment_method,
        payment_status: paymentStatus,
        total: Math.round(live.reduce((s, o) => s + o.total_price, 0) * 100) / 100,
        orders,
      },
    });
  } catch (err) {
    console.error('getCheckout error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load the checkout.' });
  }
};

// PATCH /orders/:id/cancel — only while Pending or Confirmed; stock goes back to the listing
const cancelOrderAsBuyer = async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE orders o SET status = 'Cancelled', updated_at = NOW()
         FROM vegetables v
        WHERE o.id = $1 AND o.buyer_id = $2 AND o.status IN ('Pending', 'Confirmed') AND v.id = o.vegetable_id
        RETURNING o.id, o.status, o.vegetable_id, o.quantity, o.farmer_id, o.payment_status, v.name AS vegetable_name`,
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, error: 'This order cannot be cancelled (not found, not yours, or already delivered/cancelled).' });
    }
    const o = result.rows[0];
    await client.query('UPDATE vegetables SET quantity = quantity + $1 WHERE id = $2', [o.quantity, o.vegetable_id]);
    await client.query('COMMIT');
    await notify(pool, {
      userId: o.farmer_id, userType: 'farmer', type: 'order', orderId: o.id,
      title: 'Order cancelled by buyer',
      message: `Order #${o.id} (${o.vegetable_name}, ${Number(o.quantity)} kg) was cancelled by the buyer. The stock was added back to your listing.${o.payment_status === 'Paid' ? ' This order was paid online — arrange the refund.' : ''}`,
    });
    res.json({ success: true, data: { id: o.id, status: o.status } });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('cancelOrderAsBuyer error:', err.message);
    res.status(500).json({ success: false, error: 'Could not cancel order.' });
  } finally {
    client.release();
  }
};

module.exports = { checkout, placeOrder, getOrdersForBuyer, getBuyerStats, getOrderById, getCheckout, cancelOrderAsBuyer };
