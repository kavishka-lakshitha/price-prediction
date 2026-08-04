// farmer-service/routes/authRoutes.js

const express = require("express");
const router = express.Router();
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

const hashPassword = (password) => bcrypt.hash(password, 10);
const generateToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, error: "Too many attempts. Try later." },
});

// ─── REGISTER FARMER ───────────────────────────────────────
router.post("/farmer", async (req, res) => {
  try {
    const { firstName, lastName, nic, phone, email, district, farmName, landSize, practice, surplus, password } = req.body;

    if (!firstName || !lastName || !nic || !phone || !district || !farmName || !password)
      return res.status(400).json({ success: false, error: "Missing required fields" });

    const cleanEmail = email ? email.trim().toLowerCase() : null;

    const nicCheck = await pool.query("SELECT id FROM farmers WHERE nic = $1", [nic]);
    if (nicCheck.rows.length > 0)
      return res.status(409).json({ success: false, error: "NIC already exists" });

    if (cleanEmail) {
      const emailCheck = await pool.query("SELECT id FROM farmers WHERE email = $1", [cleanEmail]);
      if (emailCheck.rows.length > 0)
        return res.status(409).json({ success: false, error: "Email already exists" });
    }

    const hashedPassword = await hashPassword(password);
    const result = await pool.query(
      `INSERT INTO farmers (first_name, last_name, nic, mobile, email, district, farm_name, land_size, farming_practice, surplus_capacity, password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [firstName.trim(), lastName.trim(), nic.trim(), phone.trim(), cleanEmail, district, farmName.trim(), landSize || null, practice || null, surplus || null, hashedPassword]
    );

    res.status(201).json({ success: true, token: generateToken(result.rows[0].id, "farmer"), user: result.rows[0] });
  } catch (err) {
    console.error("🔥 FARMER REGISTER ERROR:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── REGISTER BUYER ────────────────────────────────────────
router.post("/buyer", async (req, res) => {
  try {
    const { firstName, lastName, bizName, bizReg, bizType, phone, email, district, volume, payment, password } = req.body;

    if (!firstName || !lastName || !bizName || !bizReg || !bizType || !phone || !district || !password)
      return res.status(400).json({ success: false, error: "Missing required fields" });

    const cleanEmail = email ? email.trim().toLowerCase() : null;

    if (cleanEmail) {
      const emailCheck = await pool.query("SELECT id FROM buyers WHERE email = $1", [cleanEmail]);
      if (emailCheck.rows.length > 0)
        return res.status(409).json({ success: false, error: "Email already exists" });
    }

    const bizCheck = await pool.query("SELECT id FROM buyers WHERE business_reg_no = $1", [bizReg]);
    if (bizCheck.rows.length > 0)
      return res.status(409).json({ success: false, error: "Business already exists" });

    const hashedPassword = await hashPassword(password);
    const result = await pool.query(
      `INSERT INTO buyers (first_name, last_name, business_name, business_reg_no, business_type, mobile, email, district, volume_requirement, payment_method, password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [firstName.trim(), lastName.trim(), bizName.trim(), bizReg.trim(), bizType, phone.trim(), cleanEmail, district, volume || null, payment || null, hashedPassword]
    );

    res.status(201).json({ success: true, token: generateToken(result.rows[0].id, "buyer"), user: result.rows[0] });
  } catch (err) {
    console.error("🔥 BUYER REGISTER ERROR:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── LOGIN FARMER ──────────────────────────────────────────
router.post("/login/farmer", loginLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ success: false, error: "Email & password required" });

  const result = await pool.query("SELECT * FROM farmers WHERE email = $1", [email]);
  if (!result.rows.length || !(await bcrypt.compare(password, result.rows[0].password)))
    return res.status(401).json({ success: false, error: "Invalid credentials" });

  const { password: _, ...userData } = result.rows[0];
  res.json({ success: true, token: generateToken(userData.id, "farmer"), user: userData });
});

// ─── LOGIN BUYER ───────────────────────────────────────────
router.post("/login/buyer", loginLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ success: false, error: "Email & password required" });

  const result = await pool.query("SELECT * FROM buyers WHERE email = $1", [email]);
  if (!result.rows.length || !(await bcrypt.compare(password, result.rows[0].password)))
    return res.status(401).json({ success: false, error: "Invalid credentials" });

  const { password: _, ...userData } = result.rows[0];
  res.json({ success: true, token: generateToken(userData.id, "buyer"), user: userData });
});

module.exports = router;