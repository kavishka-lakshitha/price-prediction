// controllers/messagesController.js
const { Pool } = require("pg");
const pool = new Pool({
  user: process.env.DB_USER, host: process.env.DB_HOST,
  database: process.env.DB_NAME, password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

// Get all conversations for a buyer (grouped by farmer)
async function getConversations(req, res) {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT DISTINCT ON (
         LEAST(m.sender_id, m.receiver_id),
         GREATEST(m.sender_id, m.receiver_id)
       )
         m.id, m.content, m.created_at, m.is_read,
         m.sender_id, m.sender_type, m.receiver_id, m.receiver_type,
         f.id AS farmer_id, f.first_name, f.last_name, f.farm_name,
         (SELECT COUNT(*) FROM messages
          WHERE receiver_id = $1 AND receiver_type = 'buyer'
          AND sender_id = f.id AND is_read = FALSE) AS unread_count
       FROM messages m
       JOIN farmers f ON (
         (m.sender_id = f.id AND m.sender_type = 'farmer') OR
         (m.receiver_id = f.id AND m.receiver_type = 'farmer')
       )
       WHERE (m.sender_id = $1 AND m.sender_type = 'buyer')
          OR (m.receiver_id = $1 AND m.receiver_type = 'buyer')
       ORDER BY
         LEAST(m.sender_id, m.receiver_id),
         GREATEST(m.sender_id, m.receiver_id),
         m.created_at DESC`,
      [userId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("getConversations error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

// Get messages between buyer and a specific farmer
async function getMessages(req, res) {
  try {
    const buyerId  = req.user.id;
    const farmerId = req.params.farmer_id;
    const result = await pool.query(
      `SELECT * FROM messages
       WHERE (sender_id = $1 AND sender_type = 'buyer'   AND receiver_id = $2 AND receiver_type = 'farmer')
          OR (sender_id = $2 AND sender_type = 'farmer'  AND receiver_id = $1 AND receiver_type = 'buyer')
       ORDER BY created_at ASC`,
      [buyerId, farmerId]
    );
    // Mark received messages as read
    await pool.query(
      `UPDATE messages SET is_read = TRUE
       WHERE receiver_id = $1 AND receiver_type = 'buyer' AND sender_id = $2 AND is_read = FALSE`,
      [buyerId, farmerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("getMessages error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

// Send a message
async function sendMessage(req, res) {
  try {
    const { receiver_id, receiver_type, content, order_id } = req.body;
    const senderId   = req.user.id;
    const senderType = req.user.role; // buyer or farmer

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
    // You can only message a farmer that exists
    const exists = await pool.query("SELECT 1 FROM farmers WHERE id = $1", [receiver_id]);
    if (!exists.rows.length) {
      return res.status(404).json({ success: false, error: "That farmer account was not found." });
    }

    const result = await pool.query(
      `INSERT INTO messages (sender_id, sender_type, receiver_id, receiver_type, content, order_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [senderId, senderType, receiver_id, "farmer", text, order_id || null]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("sendMessage error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

module.exports = { getConversations, getMessages, sendMessage };