// Backend/shared/notify.js
// Creates an in-app notification. Called AFTER the main database work has been
// committed, and never throws: a failed notification must not undo an order.
async function notify(db, { userId, userType, title, message, type = "info", orderId = null }) {
  try {
    await db.query(
      `INSERT INTO notifications (user_id, user_type, title, message, type, order_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, userType, String(title).slice(0, 120), String(message).slice(0, 400), type, orderId]
    );
  } catch (err) {
    console.error("notify failed:", err.message);
  }
}
module.exports = { notify };
