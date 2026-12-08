// GET /api/farmers/me  and  PUT /api/farmers/me  — the signed-in farmer's own profile.
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const farmerAuth = require("../middleware/farmerAuth");
const { pool } = require("../utils/db");
const { rules, check, reject, normalizeMobile, str } = require("../../shared/validation");

const FIELDS = "id, first_name, last_name, nic, mobile, email, district, farm_name, land_size, farming_practice, surplus_capacity, created_at";

router.use(farmerAuth);

router.get("/me", async (req, res) => {
  try {
    const r = await pool.query(`SELECT ${FIELDS} FROM farmers WHERE id = $1`, [req.user.id]);
    if (!r.rows.length) return res.status(404).json({ success: false, error: "Account not found." });
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    console.error("farmer profile get error:", err.message);
    res.status(500).json({ success: false, error: "Could not load your profile." });
  }
});

router.put("/me", async (req, res) => {
  const b = req.body || {};
  const given = (v) => v !== undefined && v !== null && v !== "";
  const e = {};
  if (given(b.firstName)) check(e, "firstName", rules.name(b.firstName), "Enter a valid first name (letters only, 2–50).");
  if (given(b.lastName)) check(e, "lastName", rules.name(b.lastName), "Enter a valid last name (letters only, 2–50).");
  if (given(b.mobile)) check(e, "mobile", rules.mobile(b.mobile), "Enter a valid Sri Lankan mobile number (07XXXXXXXX).");
  if (given(b.district)) check(e, "district", rules.district(b.district), "Select a valid district.");
  if (given(b.farmName)) check(e, "farmName", str(b.farmName).length >= 2 && str(b.farmName).length <= 150, "Farm name must be 2–150 characters.");
  ["landSize", "practice", "surplus"].forEach((k) => { if (given(b[k])) check(e, k, rules.text(50)(b[k]), "Too long (max 50)."); });
  if (given(b.newPassword)) {
    check(e, "newPassword", rules.password(b.newPassword), "New password must be 8–72 characters and include letters and numbers.");
    check(e, "currentPassword", given(b.currentPassword), "Enter your current password.");
  }
  if (reject(res, e)) return;
  try {
    let hashed = null;
    if (given(b.newPassword)) {
      const cur = await pool.query("SELECT password FROM farmers WHERE id = $1", [req.user.id]);
      if (!cur.rows.length || !(await bcrypt.compare(String(b.currentPassword), cur.rows[0].password))) {
        return res.status(400).json({ success: false, error: "Current password is incorrect.", fields: { currentPassword: "Current password is incorrect." } });
      }
      hashed = await bcrypt.hash(b.newPassword, 10);
    }
    const v = (k, f = str) => (given(b[k]) ? f(b[k]) : null);
    const r = await pool.query(
      `UPDATE farmers SET first_name = COALESCE($1, first_name), last_name = COALESCE($2, last_name),
              mobile = COALESCE($3, mobile), district = COALESCE($4, district), farm_name = COALESCE($5, farm_name),
              land_size = COALESCE($6, land_size), farming_practice = COALESCE($7, farming_practice),
              surplus_capacity = COALESCE($8, surplus_capacity), password = COALESCE($9, password)
        WHERE id = $10 RETURNING ${FIELDS}`,
      [v("firstName"), v("lastName"), v("mobile", normalizeMobile), v("district"), v("farmName"), v("landSize"), v("practice"), v("surplus"), hashed, req.user.id]
    );
    res.json({ success: true, data: r.rows[0], message: "Profile updated." });
  } catch (err) {
    console.error("farmer profile update error:", err.message);
    res.status(500).json({ success: false, error: "Could not update your profile." });
  }
});

module.exports = router;
