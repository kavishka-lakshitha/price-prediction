// farmer-service/routes/authRoutes.js

const express = require("express");
const router = express.Router();
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");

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

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: { success: false, error: "Too many reset attempts. Try again later." },
});

// In-memory reset codes. They expire after 10 minutes and are cleared after a
// successful reset or when the attempt limit is reached. A production setup
// should deliver the code by email/SMS and store it in Redis or PostgreSQL.
const resetCodes = new Map();
const RESET_TTL_MS = 10 * 60 * 1000;
const RESET_MAX_ATTEMPTS = 5;
const hashResetCode = (code) => crypto.createHash("sha256").update(String(code)).digest("hex");
const resetKey = (role, email) => `${role}:${email}`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const isStrongPassword = (p) =>
  typeof p === "string" && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);

const { rules, check, reject, normalizeMobile, str } = require("../../shared/validation");
const publicUser = ({ password, ...u }) => u; // never send the password hash to the app

// ─── REGISTER FARMER ───────────────────────────────────────
router.post("/farmer", async (req, res) => {
  try {
    const { firstName, lastName, nic, phone, email, district, farmName, landSize, practice, surplus, password } = req.body;
    const e = {};
    check(e, "firstName", rules.name(firstName), "Enter a valid first name (letters only, 2–50).");
    check(e, "lastName", rules.name(lastName), "Enter a valid last name (letters only, 2–50).");
    check(e, "nic", rules.nic(nic), "Enter a valid NIC (9 digits + V/X, or 12 digits).");
    check(e, "phone", rules.mobile(phone), "Enter a valid Sri Lankan mobile number (07XXXXXXXX).");
    check(e, "email", rules.email(email), "Enter a valid email address.");
    check(e, "district", rules.district(district), "Select a valid district.");
    check(e, "password", rules.password(password), "Password must be 8–72 characters and include letters and numbers.");
    check(e, "farmName", rules.text(150)(farmName), "Farm name is too long (max 150).");
    if (reject(res, e)) return;

    const cleanEmail = str(email).toLowerCase();
    const cleanNic = str(nic).toUpperCase();
    const dup = await pool.query(
      "SELECT (SELECT 1 FROM farmers WHERE nic = $1) AS nic, (SELECT 1 FROM farmers WHERE email = $2) AS email",
      [cleanNic, cleanEmail]
    );
    if (dup.rows[0].nic) return res.status(409).json({ success: false, error: "An account with this NIC already exists.", fields: { nic: "NIC already registered." } });
    if (dup.rows[0].email) return res.status(409).json({ success: false, error: "An account with this email already exists.", fields: { email: "Email already registered." } });

    const hashedPassword = await hashPassword(password);
    const resolvedFarmName = str(farmName) || `${str(firstName)}'s Farm`;
    const result = await pool.query(
      `INSERT INTO farmers (first_name, last_name, nic, mobile, email, district, farm_name, land_size, farming_practice, surplus_capacity, password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [str(firstName), str(lastName), cleanNic, normalizeMobile(phone), cleanEmail, str(district), resolvedFarmName,
       str(landSize).slice(0, 50) || null, str(practice).slice(0, 50) || null, str(surplus).slice(0, 50) || null, hashedPassword]
    );
    res.status(201).json({ success: true, token: generateToken(result.rows[0].id, "farmer"), user: publicUser(result.rows[0]) });
  } catch (err) {
    console.error("FARMER REGISTER ERROR:", err);
    res.status(500).json({ success: false, error: "Could not create the account. Please try again." });
  }
});

// ─── REGISTER BUYER ────────────────────────────────────────
router.post("/buyer", async (req, res) => {
  try {
    const { firstName, lastName, bizName, bizReg, bizType, phone, email, district, volume, payment, password } = req.body;
    const e = {};
    check(e, "firstName", rules.name(firstName), "Enter a valid first name (letters only, 2–50).");
    check(e, "lastName", rules.name(lastName), "Enter a valid last name (letters only, 2–50).");
    check(e, "bizName", rules.businessName(bizName), "Enter a valid business name (3–100 characters).");
    check(e, "bizReg", rules.businessReg(bizReg), "Enter a valid business registration number.");
    check(e, "bizType", rules.businessType(bizType), "Select a business type.");
    check(e, "phone", rules.mobile(phone), "Enter a valid Sri Lankan mobile number (07XXXXXXXX).");
    check(e, "email", rules.email(email), "Enter a valid email address.");
    check(e, "district", rules.district(district), "Select a valid district.");
    check(e, "password", rules.password(password), "Password must be 8–72 characters and include letters and numbers.");
    if (reject(res, e)) return;

    const cleanEmail = str(email).toLowerCase();
    const cleanReg = str(bizReg).toUpperCase();
    const dup = await pool.query(
      "SELECT (SELECT 1 FROM buyers WHERE email = $1) AS email, (SELECT 1 FROM buyers WHERE UPPER(business_reg_no) = $2) AS reg",
      [cleanEmail, cleanReg]
    );
    if (dup.rows[0].email) return res.status(409).json({ success: false, error: "An account with this email already exists.", fields: { email: "Email already registered." } });
    if (dup.rows[0].reg) return res.status(409).json({ success: false, error: "This business is already registered.", fields: { bizReg: "Registration number already used." } });

    const hashedPassword = await hashPassword(password);
    const result = await pool.query(
      `INSERT INTO buyers (first_name, last_name, business_name, business_reg_no, business_type, mobile, email, district, volume_requirement, payment_method, password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [str(firstName), str(lastName), str(bizName), cleanReg, str(bizType), normalizeMobile(phone), cleanEmail, str(district),
       str(volume).slice(0, 50) || null, str(payment).slice(0, 50) || null, hashedPassword]
    );
    res.status(201).json({ success: true, token: generateToken(result.rows[0].id, "buyer"), user: publicUser(result.rows[0]) });
  } catch (err) {
    console.error("BUYER REGISTER ERROR:", err);
    res.status(500).json({ success: false, error: "Could not create the account. Please try again." });
  }
});

// ─── LOGIN (farmer or buyer) ───────────────────────────────
function login(role) {
  const table = role === "buyer" ? "buyers" : "farmers";
  return async (req, res) => {
    try {
      const email = str(req.body.email).toLowerCase();
      const { password } = req.body;
      if (!email || typeof password !== "string" || !password)
        return res.status(400).json({ success: false, error: "Email and password are required." });
      if (!rules.email(email))
        return res.status(400).json({ success: false, error: "Enter a valid email address." });

      const result = await pool.query(`SELECT * FROM ${table} WHERE email = $1`, [email]);
      // Same message for "no such email" and "wrong password" so accounts cannot be guessed
      if (!result.rows.length || !(await bcrypt.compare(password, result.rows[0].password)))
        return res.status(401).json({ success: false, error: "Incorrect email or password." });

      const user = publicUser(result.rows[0]);
      res.json({ success: true, token: generateToken(user.id, role), user });
    } catch (err) {
      console.error(`LOGIN ${role} ERROR:`, err);
      res.status(500).json({ success: false, error: "Could not sign in. Please try again." });
    }
  };
}
router.post("/login/farmer", loginLimiter, login("farmer"));
router.post("/login/buyer", loginLimiter, login("buyer"));

// ─── FORGOT PASSWORD ─────────────────────────────────────────────────────────
router.post("/forgot-password", resetLimiter, async (req, res) => {
  try {
    const role = req.body.role === "buyer" ? "buyer" : "farmer";
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!EMAIL_RE.test(email))
      return res.status(400).json({ success: false, error: "Enter a valid email address" });

    const table = role === "buyer" ? "buyers" : "farmers";
    const result = await pool.query(`SELECT id FROM ${table} WHERE email = $1`, [email]);

    // Always report success so the endpoint cannot be used to enumerate accounts.
    if (!result.rows.length)
      return res.json({
        success: true,
        message: "If that email is registered, a reset code has been created.",
      });

    const code = String(crypto.randomInt(100000, 1000000));
    resetCodes.set(resetKey(role, email), {
      codeHash: hashResetCode(code),
      expiresAt: Date.now() + RESET_TTL_MS,
      attempts: 0,
    });

    console.log(`[password-reset] ${role} ${email} code: ${code}`);

    const response = {
      success: true,
      message: "Reset code created. It expires in 10 minutes.",
      expiresInMinutes: 10,
    };

    // Development convenience: the app can display the code until an email/SMS
    // provider is connected. Never expose this in production.
    if (process.env.NODE_ENV !== "production") response.devCode = code;

    res.json(response);
  } catch (err) {
    console.error("FORGOT PASSWORD ERROR:", err);
    res.status(500).json({ success: false, error: "Could not start password reset" });
  }
});

// ─── RESET PASSWORD ──────────────────────────────────────────────────────────
router.post("/reset-password", resetLimiter, async (req, res) => {
  try {
    const role = req.body.role === "buyer" ? "buyer" : "farmer";
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();
    const newPassword = req.body.newPassword;

    if (!EMAIL_RE.test(email) || !/^\d{6}$/.test(code))
      return res.status(400).json({ success: false, error: "Enter a valid email and 6-digit code" });
    if (!rules.password(newPassword))
      return res.status(400).json({
        success: false,
        error: "Password must be at least 8 characters and include letters and numbers",
      });

    const key = resetKey(role, email);
    const entry = resetCodes.get(key);
    if (!entry || entry.expiresAt < Date.now()) {
      resetCodes.delete(key);
      return res.status(400).json({ success: false, error: "Reset code is invalid or has expired" });
    }

    if (entry.attempts >= RESET_MAX_ATTEMPTS) {
      resetCodes.delete(key);
      return res.status(429).json({ success: false, error: "Too many incorrect codes. Request a new one." });
    }

    if (entry.codeHash !== hashResetCode(code)) {
      entry.attempts += 1;
      return res.status(400).json({ success: false, error: "Incorrect reset code" });
    }

    const table = role === "buyer" ? "buyers" : "farmers";
    const hashed = await hashPassword(newPassword);
    const updated = await pool.query(
      `UPDATE ${table} SET password = $1 WHERE email = $2 RETURNING id`,
      [hashed, email]
    );
    if (!updated.rows.length)
      return res.status(404).json({ success: false, error: "Account not found" });

    resetCodes.delete(key);
    res.json({ success: true, message: "Password updated. You can sign in now." });
  } catch (err) {
    console.error("RESET PASSWORD ERROR:", err);
    res.status(500).json({ success: false, error: "Could not reset password" });
  }
});

module.exports = router;