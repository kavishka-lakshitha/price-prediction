// controllers/notificationsController.js
const { Pool } = require("pg");
const pool = new Pool({
  user: process.env.DB_USER, host: process.env.DB_HOST,
  database: process.env.DB_NAME, password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

async function getNotifications(req, res) {
  try {
    const userId   = req.params.user_id;
    const userType = req.query.type || "buyer";
    if (parseInt(userId) !== req.user.id) return res.status(403).json({ success: false, error: "Forbidden" });
    const result = await pool.query(
      `SELECT * FROM notifications WHERE user_id = $1 AND user_type = $2 ORDER BY created_at DESC LIMIT 50`,
      [userId, userType]
    );
    const unreadCount = result.rows.filter(n => !n.is_read).length;
    res.json({ success: true, data: result.rows, unreadCount });
  } catch (err) {
    console.error("getNotifications error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

async function markNotificationRead(req, res) {
  try {
    const { id } = req.params;
    await pool.query(`UPDATE notifications SET is_read = TRUE WHERE id = $1`, [id]);
    res.json({ success: true });
  } catch (err) {
    console.error("markNotificationRead error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

async function markAllRead(req, res) {
  try {
    const userId   = req.user.id;
    const userType = req.query.type || "buyer";
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND user_type = $2`,
      [userId, userType]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("markAllRead error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

module.exports = { getNotifications, markNotificationRead, markAllRead };