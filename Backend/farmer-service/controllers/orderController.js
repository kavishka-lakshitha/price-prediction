// controllers/orderController.js (farmer-service)
const { pool } = require('../utils/db');

// GET /orders/farmer/:farmerId?limit=3&status=Pending
const getOrdersForFarmer = async (req, res) => {
  const { farmerId } = req.params;
  const limit = parseInt(req.query.limit) || 50;
  const { status } = req.query;

  try {
    const params = [farmerId];
    let statusClause = "";
    if (status) {
      params.push(status);
      statusClause = `AND o.status = $${params.length}`;
    }
    params.push(limit);

    const result = await pool.query(
      `SELECT o.id, o.quantity, o.price_per_kg, o.total_price, o.status, o.created_at,
              v.name AS vegetable_name, v.photos,
              b.id AS buyer_id, b.first_name AS buyer_first_name, b.last_name AS buyer_last_name,
              b.mobile AS buyer_mobile, b.district AS buyer_district
       FROM orders o
       JOIN vegetables v ON o.vegetable_id = v.id
       JOIN buyers b ON o.buyer_id = b.id
       WHERE o.farmer_id = $1 ${statusClause}
       ORDER BY o.created_at DESC
       LIMIT $${params.length}`,
      params
    );

    const data = result.rows.map(r => ({
      id: r.id,
      date: r.created_at,
      product: {
        name: r.vegetable_name,
        photo: Array.isArray(r.photos) && r.photos[0]?.url ? r.photos[0].url : null,
      },
      quantity: Number(r.quantity),
      pricePerKg: Number(r.price_per_kg),
      totalPrice: Number(r.total_price),
      status: r.status,
      buyer: {
        name: `${r.buyer_first_name} ${r.buyer_last_name}`,
        phone: r.buyer_mobile,
        district: r.buyer_district,
      },
    }));

    res.json({ success: true, data });
  } catch (err) {
    console.error('getOrdersForFarmer error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load orders.' });
  }
};

// PATCH /orders/:id/status   { status: "Confirmed" | "Cancelled" | "Delivered", farmerId }
const ALLOWED_STATUSES = ['Pending', 'Confirmed', 'Delivered', 'Cancelled'];

const updateOrderStatus = async (req, res) => {
  const { id } = req.params;
  const { status, farmerId } = req.body;

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, error: `status must be one of: ${ALLOWED_STATUSES.join(', ')}` });
  }

  try {
    const result = await pool.query(
      `UPDATE orders SET status = $1 WHERE id = $2 AND farmer_id = $3 RETURNING id, status`,
      [status, id, farmerId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Order not found for this farmer.' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('updateOrderStatus error:', err.message);
    res.status(500).json({ success: false, error: 'Could not update order status.' });
  }
};

// GET /farmers/:farmerId/stats — real totals, used by the dashboard
const getFarmerStats = async (req, res) => {
  const { farmerId } = req.params;
  try {
    const result = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('Confirmed','Delivered'))::int AS total_sales,
         COALESCE(SUM(total_price) FILTER (WHERE status IN ('Confirmed','Delivered')), 0) AS revenue,
         (SELECT COUNT(*) FROM vegetables WHERE farmer_id = $1)::int AS active
       FROM orders WHERE farmer_id = $1`,
      [farmerId]
    );
    const row = result.rows[0];
    res.json({
      success: true,
      data: {
        totalSales: row.total_sales,
        revenue: Number(row.revenue),
        active: row.active,
      },
    });
  } catch (err) {
    console.error('getFarmerStats error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load stats.' });
  }
};

module.exports = { getOrdersForFarmer, updateOrderStatus, getFarmerStats };
