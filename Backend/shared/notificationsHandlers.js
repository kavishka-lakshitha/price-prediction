// Backend/shared/notificationsHandlers.js
// The same notification endpoints for both services. The user id and type
// always come from the verified token (req.user), so nobody can read or change
// another person's notifications.
function makeHandlers(pool) {
  async function list(req, res) {
    try {
      const r = await pool.query(
        `SELECT id, title, message, type, order_id, is_read, created_at
           FROM notifications WHERE user_id = $1 AND user_type = $2
          ORDER BY created_at DESC LIMIT 100`,
        [req.user.id, req.user.role]
      );
      res.json({ success: true, data: r.rows, unreadCount: r.rows.filter((n) => !n.is_read).length });
    } catch (err) {
      console.error("notifications list error:", err.message);
      res.status(500).json({ success: false, error: "Could not load notifications." });
    }
  }
  async function markRead(req, res) {
    try {
      const r = await pool.query(
        `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 AND user_type = $3 RETURNING id`,
        [req.params.id, req.user.id, req.user.role]
      );
      if (!r.rows.length) return res.status(404).json({ success: false, error: "Notification not found." });
      res.json({ success: true });
    } catch (err) {
      console.error("notifications markRead error:", err.message);
      res.status(500).json({ success: false, error: "Could not update the notification." });
    }
  }
  async function markAll(req, res) {
    try {
      await pool.query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND user_type = $2 AND NOT is_read`, [req.user.id, req.user.role]);
      res.json({ success: true });
    } catch (err) {
      console.error("notifications markAll error:", err.message);
      res.status(500).json({ success: false, error: "Could not update notifications." });
    }
  }
  return { list, markRead, markAll };
}
module.exports = { makeHandlers };
