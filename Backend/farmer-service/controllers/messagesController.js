// controllers/messagesController.js (farmer-service)
const { pool } = require('../utils/db');

// GET /messages/:farmerId — all conversations for a farmer, one row per buyer
async function getConversations(req, res) {
  try {
    const farmerId = req.user.id; // from the verified token, not the URL
    const result = await pool.query(
      `SELECT DISTINCT ON (b.id)
         b.id AS buyer_id, b.first_name, b.last_name, b.business_name,
         m.content AS content, m.created_at AS created_at,
         (SELECT COUNT(*) FROM messages
          WHERE receiver_id = $1 AND receiver_type = 'farmer'
          AND sender_id = b.id AND sender_type = 'buyer' AND is_read = FALSE) AS unread_count
       FROM messages m
       JOIN buyers b ON (
         (m.sender_id = b.id AND m.sender_type = 'buyer') OR
         (m.receiver_id = b.id AND m.receiver_type = 'buyer')
       )
       WHERE (m.sender_id = $1 AND m.sender_type = 'farmer')
          OR (m.receiver_id = $1 AND m.receiver_type = 'farmer')
       ORDER BY b.id, m.created_at DESC`,
      [farmerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("getConversations error:", err.message);
    res.status(500).json({ success: false, error: "Could not load conversations." });
  }
}

// GET /messages/buyer/:buyerId — messages between this farmer and one buyer
async function getMessages(req, res) {
  try {
    const farmerId = req.user.id;
    const buyerId  = req.params.buyerId;
    const result = await pool.query(
      `SELECT * FROM messages
       WHERE (sender_id = $1 AND sender_type = 'farmer' AND receiver_id = $2 AND receiver_type = 'buyer')
          OR (sender_id = $2 AND sender_type = 'buyer'  AND receiver_id = $1 AND receiver_type = 'farmer')
       ORDER BY created_at ASC`,
      [farmerId, buyerId]
    );
    await pool.query(
      `UPDATE messages SET is_read = TRUE
       WHERE receiver_id = $1 AND receiver_type = 'farmer' AND sender_id = $2 AND sender_type = 'buyer' AND is_read = FALSE`,
      [farmerId, buyerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("getMessages error:", err.message);
    res.status(500).json({ success: false, error: "Could not load messages." });
  }
}

// POST /messages   { receiver_id, receiver_type, content, order_id }
async function sendMessage(req, res) {
  try {
    const { receiver_id, receiver_type, content, order_id } = req.body;
    const senderId   = req.user.id;
    const senderType = req.user.role; // "farmer"

    const text = typeof content === "string" ? content.trim() : "";
    if (!/^\d{1,9}$/.test(String(receiver_id || "")) || !text) {
      return res.status(400).json({ success: false, error: "receiver_id and a message are required." });
    }
    if (text.length > 1000) {
      return res.status(400).json({ success: false, error: "A message can be at most 1000 characters." });
    }
    if (order_id !== undefined && order_id !== null && order_id !== "" && !/^\d{1,9}$/.test(String(order_id))) {
      return res.status(400).json({ success: false, error: "Invalid order_id." });
    }
    // You can only message a buyer that exists
    const exists = await pool.query("SELECT 1 FROM buyers WHERE id = $1", [receiver_id]);
    if (!exists.rows.length) {
      return res.status(404).json({ success: false, error: "That buyer account was not found." });
    }

    const result = await pool.query(
      `INSERT INTO messages (sender_id, sender_type, receiver_id, receiver_type, content, order_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [senderId, senderType, receiver_id, "buyer", text, order_id || null]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("sendMessage error:", err.message);
    res.status(500).json({ success: false, error: "Could not send message." });
  }
}

module.exports = { getConversations, getMessages, sendMessage };