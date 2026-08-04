// controllers/orderController.js (buyer-service)
const { pool } = require('../utils/db');

// POST /orders   { buyer_id, vegetable_id, quantity }
const placeOrder = async (req, res) => {
  const { buyer_id, vegetable_id, quantity } = req.body;

  if (!buyer_id || !vegetable_id || !quantity || quantity <= 0) {
    return res.status(400).json({ success: false, error: 'buyer_id, vegetable_id and a positive quantity are required.' });
  }

  try {
    const vegRes = await pool.query(
      `SELECT id, farmer_id, price, quantity AS available FROM vegetables WHERE id = $1`,
      [vegetable_id]
    );
    if (vegRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Listing not found.' });
    }
    const veg = vegRes.rows[0];
    if (Number(quantity) > Number(veg.available)) {
      return res.status(400).json({ success: false, error: `Only ${veg.available}kg available.` });
    }

    const totalPrice = Number(veg.price) * Number(quantity);

    const result = await pool.query(
      `INSERT INTO orders (buyer_id, farmer_id, vegetable_id, quantity, price_per_kg, total_price, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Pending')
       RETURNING id, status, total_price, created_at`,
      [buyer_id, veg.farmer_id, vegetable_id, quantity, veg.price, totalPrice]
    );

    res.status(201).json({ success: true, data: result.rows[0], message: 'Order placed.' });
  } catch (err) {
    console.error('placeOrder error:', err.message);
    res.status(500).json({ success: false, error: 'Could not place order.' });
  }
};

// GET /orders/buyer/:buyerId
const getOrdersForBuyer = async (req, res) => {
  const { buyerId } = req.params;
  try {
    const result = await pool.query(
      `SELECT o.id, o.quantity, o.price_per_kg, o.total_price, o.status, o.created_at,
              v.name AS vegetable_name,
              f.first_name AS farmer_first_name, f.last_name AS farmer_last_name, f.farm_name, f.mobile AS farmer_mobile, f.district
       FROM orders o
       JOIN vegetables v ON o.vegetable_id = v.id
       JOIN farmers f ON o.farmer_id = f.id
       WHERE o.buyer_id = $1
       ORDER BY o.created_at DESC`,
      [buyerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getOrdersForBuyer error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load orders.' });
  }
};

// GET /orders/buyer/:buyerId  (already above) — this is a separate stats summary
const getBuyerStats = async (req, res) => {
  const { buyerId } = req.params;
  try {
    const result = await pool.query(
      `SELECT
         COUNT(*)::int AS total_orders,
         COUNT(*) FILTER (WHERE status IN ('Pending','Confirmed'))::int AS active_orders,
         COALESCE(SUM(total_price) FILTER (WHERE status IN ('Confirmed','Delivered')), 0) AS total_spent
       FROM orders WHERE buyer_id = $1`,
      [buyerId]
    );
    const row = result.rows[0];
    res.json({
      success: true,
      data: {
        totalOrders: row.total_orders,
        activeOrders: row.active_orders,
        totalSpent: Number(row.total_spent),
      },
    });
  } catch (err) {
    console.error('getBuyerStats error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load stats.' });
  }
};

// GET /orders/:id  (single order detail, for OrderDetail.js)
const getOrderById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT o.id, o.quantity, o.price_per_kg, o.total_price, o.status, o.created_at, o.buyer_id, o.farmer_id,
              v.name AS vegetable_name,
              f.first_name AS farmer_first_name, f.last_name AS farmer_last_name, f.farm_name,
              f.district AS farmer_district, f.mobile AS farmer_mobile
       FROM orders o
       JOIN vegetables v ON o.vegetable_id = v.id
       JOIN farmers f ON o.farmer_id = f.id
       WHERE o.id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    const r = result.rows[0];
    res.json({
      success: true,
      data: {
        id: r.id,
        status: r.status,
        created_at: r.created_at,
        vegetable_name: r.vegetable_name,
        quantity_kg: Number(r.quantity),
        price_per_kg: Number(r.price_per_kg),
        total_amount: Number(r.total_price),
        farm_name: r.farm_name,
        farmer_name: `${r.farmer_first_name} ${r.farmer_last_name}`,
        farmer_district: r.farmer_district,
        farmer_mobile: r.farmer_mobile,
        farmer_id: r.farmer_id,
        buyer_id: r.buyer_id,
      },
    });
  } catch (err) {
    console.error('getOrderById error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load order.' });
  }
};

// PATCH /orders/:id/cancel   (buyer cancelling their own order — only if still Pending/Confirmed)
const cancelOrderAsBuyer = async (req, res) => {
  const { id } = req.params;
  const { buyer_id } = req.body;
  try {
    const result = await pool.query(
      `UPDATE orders SET status = 'Cancelled'
       WHERE id = $1 AND buyer_id = $2 AND status IN ('Pending', 'Confirmed')
       RETURNING id, status`,
      [id, buyer_id]
    );
    if (result.rows.length === 0) {
      return res.status(400).json({ success: false, error: 'This order cannot be cancelled (not found, not yours, or already past Pending/Confirmed).' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('cancelOrderAsBuyer error:', err.message);
    res.status(500).json({ success: false, error: 'Could not cancel order.' });
  }
};

module.exports = { placeOrder, getOrdersForBuyer, getBuyerStats, getOrderById, cancelOrderAsBuyer };