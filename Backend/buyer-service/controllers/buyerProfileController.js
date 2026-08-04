// controllers/buyerProfileController.js
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const pool = new Pool({
  user: process.env.DB_USER, host: process.env.DB_HOST,
  database: process.env.DB_NAME, password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

async function getBuyerProfile(req, res) {
  try {
    const { id } = req.params;
    if (parseInt(id) !== req.user.id) return res.status(403).json({ success: false, error: "Forbidden" });
    const result = await pool.query(
      `SELECT id, first_name, last_name, business_name, business_reg_no,
              business_type, mobile, email, district, volume_requirement,
              payment_method, created_at
       FROM buyers WHERE id = $1`,
      [id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, error: "Buyer not found" });
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("getBuyerProfile error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

async function updateBuyerProfile(req, res) {
  try {
    const { id } = req.params;
    if (parseInt(id) !== req.user.id) return res.status(403).json({ success: false, error: "Forbidden" });
    const { firstName, lastName, mobile, district, volume, payment, currentPassword, newPassword } = req.body;

    // If changing password, verify current password first
    if (newPassword) {
      const userResult = await pool.query(`SELECT password FROM buyers WHERE id = $1`, [id]);
      const isValid = await bcrypt.compare(currentPassword || "", userResult.rows[0].password);
      if (!isValid) return res.status(400).json({ success: false, error: "Current password is incorrect" });
    }

    const hashedPassword = newPassword ? await bcrypt.hash(newPassword, 10) : null;

    const result = await pool.query(
      `UPDATE buyers SET
         first_name         = COALESCE($1, first_name),
         last_name          = COALESCE($2, last_name),
         mobile             = COALESCE($3, mobile),
         district           = COALESCE($4, district),
         volume_requirement = COALESCE($5, volume_requirement),
         payment_method     = COALESCE($6, payment_method),
         password           = COALESCE($7, password)
       WHERE id = $8
       RETURNING id, first_name, last_name, business_name, mobile, email, district`,
      [firstName, lastName, mobile, district, volume, payment, hashedPassword, id]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("updateBuyerProfile error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

module.exports = { getBuyerProfile, updateBuyerProfile };