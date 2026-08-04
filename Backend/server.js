require("dotenv").config();
const express    = require("express");
const cors       = require("cors");
const bodyParser = require("body-parser");
const { Pool }   = require("pg");
const bcrypt     = require("bcryptjs");
const jwt        = require("jsonwebtoken");
const rateLimit  = require("express-rate-limit");

const app = express();

// ─── MIDDLEWARE ─────────────────────────────────────────────
app.use(cors());
app.use(bodyParser.json());
console.log("🟢 Auth Service is starting...");

// ─── DATABASE ───────────────────────────────────────────────
const pool = new Pool({
  user:     String(process.env.DB_USER     || "postgres"),
  host:     String(process.env.DB_HOST     || "localhost"),
  database: String(process.env.DB_NAME     || "freshlanka"),
  password: String(process.env.DB_PASSWORD || "freshlanka"), // ✅ String() fix
  port:     Number(process.env.DB_PORT)    || 5432,
});

// ── DB Connection Test ──────────────────────────────────────
pool.connect((err, client, release) => {
  if (err) {
    console.error("❌ Database connection failed:", err.message);
  } else {
    console.log("✅ Database connected successfully!");
    release();
  }
});

// ─── RATE LIMIT ─────────────────────────────────────────────
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, error: "Too many attempts. Try later." },
});

// ─── HELPERS ────────────────────────────────────────────────
const hashPassword  = async (password) => bcrypt.hash(password, 10);
const generateToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET || "mysecretkey", { expiresIn: "7d" });

// ─── LOGIN ──────────────────────────────────────────────────
const loginUser = async (table, role, req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, error: "Email & password required" });

    const result = await pool.query(`SELECT * FROM ${table} WHERE email = $1`, [email]);
    if (result.rows.length === 0)
      return res.status(401).json({ success: false, error: "Invalid credentials" });

    const user  = result.rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid)
      return res.status(401).json({ success: false, error: "Invalid credentials" });

    const { password: _, ...userData } = user;
    res.json({
      success: true,
      token: generateToken(user.id, role),
      user: userData,
    });
  } catch (err) {
    console.error("❌ LOGIN ERROR:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ────────────────────────────────────────────────────────────
// REGISTER FARMER
// ────────────────────────────────────────────────────────────
app.post("/register/farmer", async (req, res) => {
  try {
    const { firstName, lastName, nic, phone, email, district, password } = req.body;

    if (!firstName || !lastName || !nic || !phone || !district || !password)
      return res.status(400).json({ success: false, error: "Missing required fields" });

    const cleanEmail = email ? email.trim().toLowerCase() : null;

    // Duplicate NIC check
    const nicCheck = await pool.query("SELECT id FROM farmers WHERE nic = $1", [nic.trim()]);
    if (nicCheck.rows.length > 0)
      return res.status(409).json({ success: false, error: "NIC already registered" });

    // Duplicate email check
    if (cleanEmail) {
      const emailCheck = await pool.query("SELECT id FROM farmers WHERE email = $1", [cleanEmail]);
      if (emailCheck.rows.length > 0)
        return res.status(409).json({ success: false, error: "Email already registered" });
    }

    const hashedPassword = await hashPassword(password);

    const result = await pool.query(
      `INSERT INTO farmers
        (first_name, last_name, nic, mobile, email, district, password)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, first_name, last_name, nic, mobile, email, district`,
      [
        firstName.trim(),
        lastName.trim(),
        nic.trim(),
        phone.trim(),
        cleanEmail,
        district,
        hashedPassword,
      ]
    );

    console.log("✅ Farmer registered:", result.rows[0].id);
    res.status(201).json({
      success: true,
      token: generateToken(result.rows[0].id, "farmer"),
      user:  result.rows[0],
    });
  } catch (err) {
    console.error("🔥 FARMER REGISTER ERROR:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ────────────────────────────────────────────────────────────
// REGISTER BUYER
// ────────────────────────────────────────────────────────────
app.post("/register/buyer", async (req, res) => {
  try {
    const {
      firstName, lastName, bizName, bizReg, bizType,
      phone, email, district, volume, payment, password,
    } = req.body;

    if (!firstName || !lastName || !bizName || !bizReg || !bizType || !phone || !district || !password)
      return res.status(400).json({ success: false, error: "Missing required fields" });

    const cleanEmail = email ? email.trim().toLowerCase() : null;

    // Duplicate email check
    if (cleanEmail) {
      const emailCheck = await pool.query("SELECT id FROM buyers WHERE email = $1", [cleanEmail]);
      if (emailCheck.rows.length > 0)
        return res.status(409).json({ success: false, error: "Email already registered" });
    }

    // Duplicate business reg check
    const bizCheck = await pool.query("SELECT id FROM buyers WHERE business_reg_no = $1", [bizReg.trim()]);
    if (bizCheck.rows.length > 0)
      return res.status(409).json({ success: false, error: "Business Reg. No already registered" });

    const hashedPassword = await hashPassword(password);

    const result = await pool.query(
      `INSERT INTO buyers
        (first_name, last_name, business_name, business_reg_no, business_type,
         mobile, email, district, volume_requirement, payment_method, password)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, first_name, last_name, business_name, business_reg_no,
                 business_type, mobile, email, district`,
      [
        firstName.trim(),
        lastName.trim(),
        bizName.trim(),
        bizReg.trim(),
        bizType,
        phone.trim(),
        cleanEmail,
        district,
        volume  || null,
        payment || null,
        hashedPassword,
      ]
    );

    console.log("✅ Buyer registered:", result.rows[0].id);
    res.status(201).json({
      success: true,
      token: generateToken(result.rows[0].id, "buyer"),
      user:  result.rows[0],
    });
  } catch (err) {
    console.error("🔥 BUYER REGISTER ERROR:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── LOGIN ROUTES ───────────────────────────────────────────
app.post("/login/farmer", loginLimiter, (req, res) =>
  loginUser("farmers", "farmer", req, res)
);
app.post("/login/buyer", loginLimiter, (req, res) =>
  loginUser("buyers", "buyer", req, res)
);

// ─── HEALTH CHECK ───────────────────────────────────────────
app.get("/health", (_, res) => res.json({ status: "ok", service: "auth-service" }));

// ─── START ──────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Auth Service running on port ${PORT}`);
});