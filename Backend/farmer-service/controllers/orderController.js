// controllers/orderController.js (farmer-service)
const { pool } = require('../utils/db');
const { notify } = require('../../shared/notify');
const ORDER_STATUSES = ['Pending', 'Confirmed', 'Delivered', 'Cancelled'];

// GET /orders/farmer/:farmerId?limit=3&status=Pending
const getOrdersForFarmer = async (req, res) => {
  if (Number(req.params.farmerId) !== Number(req.user.id)) {
    return res.status(403).json({ success: false, error: 'You can only view your own orders.' });
  }
  const farmerId = req.user.id;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  const { status } = req.query;
  if (status && !ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, error: `status must be one of: ${ORDER_STATUSES.join(', ')}` });
  }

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
              o.payment_method, o.payment_status, o.delivery_address, o.contact_mobile, o.buyer_note,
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
      paymentMethod: r.payment_method,
      paymentStatus: r.payment_status,
      deliveryAddress: r.delivery_address,
      note: r.buyer_note,
      buyer: {
        id: r.buyer_id,
        name: `${r.buyer_first_name} ${r.buyer_last_name}`,
        phone: r.contact_mobile || r.buyer_mobile,
        district: r.buyer_district,
      },
    }));

    res.json({ success: true, data });
  } catch (err) {
    console.error('getOrdersForFarmer error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load orders.' });
  }
};

// PATCH /orders/:id/status   { status: "Confirmed" | "Delivered" | "Cancelled" }
// Allowed life cycle:  Pending -> Confirmed -> Delivered, and Pending/Confirmed -> Cancelled.
// Delivered and Cancelled are final. Cancelling returns the ordered quantity to the listing.
const ALLOWED_STATUSES = ['Pending', 'Confirmed', 'Delivered', 'Cancelled'];
const ALLOWED_TRANSITIONS = {
  Pending:   ['Confirmed', 'Cancelled'],
  Confirmed: ['Delivered', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
};

const updateOrderStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const farmerId = req.user.id; // from the verified token, not the request body

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ success: false, error: `status must be one of: ${ALLOWED_STATUSES.join(', ')}` });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query(
      `SELECT o.id, o.status, o.vegetable_id, o.quantity, o.buyer_id, o.payment_status, v.name AS vegetable_name
         FROM orders o JOIN vegetables v ON v.id = o.vegetable_id
        WHERE o.id = $1 AND o.farmer_id = $2 FOR UPDATE OF o`,
      [id, farmerId]
    );
    if (cur.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Order not found for this farmer.' });
    }
    const order = cur.rows[0];
    if (!ALLOWED_TRANSITIONS[order.status].includes(status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        error: `An order that is ${order.status} cannot be changed to ${status}.`,
      });
    }
    const result = await client.query(
      `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status`,
      [status, id]
    );
    if (status === 'Cancelled') {
      await client.query(`UPDATE vegetables SET quantity = quantity + $1 WHERE id = $2`, [order.quantity, order.vegetable_id]);
    }
    await client.query('COMMIT');
    const msg = {
      Confirmed: `The farmer confirmed your order #${id} (${order.vegetable_name}, ${Number(order.quantity)} kg).`,
      Delivered: `Your order #${id} (${order.vegetable_name}) was marked as delivered.`,
      Cancelled: `The farmer cancelled your order #${id} (${order.vegetable_name}).${order.payment_status === 'Paid' ? ' Your payment will be refunded.' : ''}`,
    }[status];
    await notify(pool, { userId: order.buyer_id, userType: 'buyer', title: `Order ${status}`, message: msg, type: 'order', orderId: Number(id) });
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('updateOrderStatus error:', err.message);
    res.status(500).json({ success: false, error: 'Could not update order status.' });
  } finally {
    client.release();
  }
};

// GET /farmers/:farmerId/stats — real totals, used by the dashboard
const getFarmerStats = async (req, res) => {
  if (Number(req.params.farmerId) !== Number(req.user.id)) {
    return res.status(403).json({ success: false, error: 'You can only view your own statistics.' });
  }
  const farmerId = req.user.id;
  try {
    const result = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('Confirmed','Delivered'))::int AS total_sales,
         COALESCE(SUM(total_price) FILTER (WHERE status IN ('Confirmed','Delivered')), 0) AS revenue,
         (SELECT COUNT(*) FROM vegetables WHERE farmer_id = $1 AND is_active AND quantity > 0)::int AS active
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
