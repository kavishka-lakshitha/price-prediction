// controllers/buyerProfileController.js
const bcrypt = require("bcryptjs");
const { pool } = require("../utils/db");
const { rules, check, reject, normalizeMobile, str } = require("../../shared/validation");

async function getBuyerProfile(req, res) {
  try {
    const { id } = req.params;
    if (parseInt(id) !== req.user.id) return res.status(403).json({ success: false, error: "Forbidden" });
    const result = await pool.query(
      `SELECT id, first_name, last_name, business_name, business_reg_no,
              business_type, mobile, email, district, volume_requirement,
              payment_method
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
    const { firstName, lastName, mobile, district, volume, payment, currentPassword, newPassword } = req.body || {};
    const given = (v) => v !== undefined && v !== null && v !== "";
    const e = {};
    if (given(firstName)) check(e, "firstName", rules.name(firstName), "Enter a valid first name (letters only, 2–50).");
    if (given(lastName)) check(e, "lastName", rules.name(lastName), "Enter a valid last name (letters only, 2–50).");
    if (given(mobile)) check(e, "mobile", rules.mobile(mobile), "Enter a valid Sri Lankan mobile number (07XXXXXXXX).");
    if (given(district)) check(e, "district", rules.district(district), "Select a valid district.");
    if (given(volume)) check(e, "volume", rules.text(50)(volume), "Volume is too long.");
    if (given(payment)) check(e, "payment", rules.text(50)(payment), "Payment preference is too long.");
    if (given(newPassword)) {
      check(e, "newPassword", rules.password(newPassword), "New password must be 8–72 characters and include letters and numbers.");
      check(e, "currentPassword", given(currentPassword), "Enter your current password.");
    }
    if (reject(res, e)) return;

    // If changing password, verify current password first
    if (given(newPassword)) {
      const userResult = await pool.query(`SELECT password FROM buyers WHERE id = $1`, [id]);
      const isValid = await bcrypt.compare(String(currentPassword), userResult.rows[0].password);
      if (!isValid) return res.status(400).json({ success: false, error: "Current password is incorrect", fields: { currentPassword: "Current password is incorrect." } });
    }

    const hashedPassword = given(newPassword) ? await bcrypt.hash(newPassword, 10) : null;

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
       RETURNING id, first_name, last_name, business_name, business_type, mobile, email, district, volume_requirement, payment_method`,
      [given(firstName) ? str(firstName) : null, given(lastName) ? str(lastName) : null,
       given(mobile) ? normalizeMobile(mobile) : null, given(district) ? str(district) : null,
       given(volume) ? str(volume) : null, given(payment) ? str(payment) : null, hashedPassword, id]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("updateBuyerProfile error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

module.exports = { getBuyerProfile, updateBuyerProfile };