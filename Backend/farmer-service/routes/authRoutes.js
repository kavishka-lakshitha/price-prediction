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

// Blocks password guessing: 10 WRONG attempts per 15 minutes. Successful
// sign-ins are not counted, so a real user (or a demo) is never locked out.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: { success: false, error: "Too many wrong attempts. Please wait 15 minutes and try again." },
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
// Never send the password hash or verification secrets to the app
const publicUser = ({ password, email_verify_code_hash, email_verify_expires, email_verify_attempts, google_id, ...u }) => u;

const { sendCodeEmail, isEmailConfigured } = require("../utils/mailer");

// ─── EMAIL VERIFICATION SETTINGS ───────────────────────────
// New email/password accounts must confirm their email with a 6-digit code
// before they can sign in. Set REQUIRE_EMAIL_VERIFICATION=false in .env to
// switch this off (the old behaviour). Accounts created before this feature
// were marked verified by migration 008.
const REQUIRE_VERIFY = () => process.env.REQUIRE_EMAIL_VERIFICATION !== "false";
const VERIFY_TTL_MIN = 15;
const VERIFY_MAX_ATTEMPTS = 5;
const isDev = () => process.env.NODE_ENV !== "production";
const tableFor = (role) => (role === "buyer" ? "buyers" : "farmers");

// Make sure the columns from migration 008 exist (safe to run every start-up),
// so sign-up keeps working even if the migration was not run by hand.
(async () => {
  try {
    const sql = require("fs").readFileSync(
      require("path").join(__dirname, "../../migrations/008_email_verification_google.sql"), "utf8");
    await pool.query(sql);
    console.log("🔐 Email verification + Google sign-in ready");
  } catch (err) {
    console.error("⚠️  Could not apply migration 008 (email verification):", err.message);
  }
})();

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, error: "Too many attempts. Try again in a few minutes." },
});

// Creates a new code for this account, stores only its hash, and emails it.
async function startVerification(role, id, email) {
  const code = String(crypto.randomInt(100000, 1000000));
  await pool.query(
    `UPDATE ${tableFor(role)} SET email_verify_code_hash = $1,
       email_verify_expires = NOW() + ($2 || ' minutes')::interval, email_verify_attempts = 0 WHERE id = $3`,
    [hashResetCode(code), String(VERIFY_TTL_MIN), id]
  );
  let emailSent = false;
  try {
    emailSent = await sendCodeEmail(email, {
      subject: "Verify your FreshLanka email",
      title: "Confirm your email address",
      intro: `Welcome to FreshLanka! Enter this code in the app to activate your ${role} account.`,
      code, minutes: VERIFY_TTL_MIN, logTag: "email-verify",
    });
  } catch (err) {
    console.error("[email-verify] could not send email:", err.message);
  }
  // Development convenience (like password reset): the app can show the code
  // when no email was sent. Never exposed when NODE_ENV=production.
  return { emailSent, devCode: !emailSent && isDev() ? code : undefined };
}

// Reads a Google sign-up ticket made by /google/callback (proves Google checked this email).
function readGoogleTicket(ticket, role) {
  try {
    const t = jwt.verify(String(ticket), process.env.JWT_SECRET);
    if (t.purpose !== "google-signup" || t.role !== role || !t.email || !t.sub) return null;
    return t;
  } catch {
    return null;
  }
}

// Sends the right reply after a new account is inserted.
async function finishRegistration(res, role, row, googleTicket) {
  const table = tableFor(role);
  if (googleTicket) {
    const upd = await pool.query(
      `UPDATE ${table} SET email_verified = TRUE, google_id = $1 WHERE id = $2 RETURNING *`,
      [googleTicket.sub, row.id]
    );
    return res.status(201).json({ success: true, token: generateToken(row.id, role), user: publicUser(upd.rows[0]) });
  }
  if (!REQUIRE_VERIFY()) {
    return res.status(201).json({ success: true, token: generateToken(row.id, role), user: publicUser(row) });
  }
  const v = await startVerification(role, row.id, row.email);
  return res.status(201).json({
    success: true,
    needsVerification: true,
    role,
    email: row.email,
    emailSent: v.emailSent,
    devCode: v.devCode,
    message: v.emailSent
      ? `We sent a 6-digit code to ${row.email}. Enter it to activate your account.`
      : "Account created. Enter the 6-digit verification code to activate it.",
    user: publicUser(row),
  });
}

// ─── REGISTER FARMER ───────────────────────────────────────
router.post("/farmer", async (req, res) => {
  try {
    const { firstName, lastName, nic, phone, district, farmName, landSize, practice, surplus } = req.body;
    let { email, password } = req.body;
    // Sign-up that started with "Continue with Google": no password needed, email comes from Google
    const gTicket = req.body.googleTicket ? readGoogleTicket(req.body.googleTicket, "farmer") : null;
    if (req.body.googleTicket && !gTicket)
      return res.status(400).json({ success: false, error: "Google sign-up expired. Please tap “Continue with Google” again." });
    if (gTicket) { email = gTicket.email; password = crypto.randomBytes(24).toString("hex") + "A1"; }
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
    await finishRegistration(res, "farmer", result.rows[0], gTicket);
  } catch (err) {
    console.error("FARMER REGISTER ERROR:", err);
    res.status(500).json({ success: false, error: "Could not create the account. Please try again." });
  }
});

// ─── REGISTER BUYER ────────────────────────────────────────
router.post("/buyer", async (req, res) => {
  try {
    const { firstName, lastName, bizName, bizReg, bizType, phone, district, volume, payment } = req.body;
    let { email, password } = req.body;
    const gTicket = req.body.googleTicket ? readGoogleTicket(req.body.googleTicket, "buyer") : null;
    if (req.body.googleTicket && !gTicket)
      return res.status(400).json({ success: false, error: "Google sign-up expired. Please tap “Continue with Google” again." });
    if (gTicket) { email = gTicket.email; password = crypto.randomBytes(24).toString("hex") + "A1"; }
    const e = {};
    check(e, "firstName", rules.name(firstName), "Enter a valid first name (letters only, 2–50).");
    check(e, "lastName", rules.name(lastName), "Enter a valid last name (letters only, 2–50).");
    check(e, "bizName", rules.businessName(bizName), "Enter a valid business name (3–100 characters).");
    // Business registration number is optional; when given it must be valid and unique.
    const hasReg = str(bizReg) !== "";
    if (hasReg) check(e, "bizReg", rules.businessReg(bizReg), "Enter a valid business registration number.");
    check(e, "bizType", rules.businessType(bizType), "Select a business type.");
    check(e, "phone", rules.mobile(phone), "Enter a valid Sri Lankan mobile number (07XXXXXXXX).");
    check(e, "email", rules.email(email), "Enter a valid email address.");
    check(e, "district", rules.district(district), "Select a valid district.");
    check(e, "password", rules.password(password), "Password must be 8–72 characters and include letters and numbers.");
    if (reject(res, e)) return;

    const cleanEmail = str(email).toLowerCase();
    const cleanReg = hasReg ? str(bizReg).toUpperCase() : null;
    // EXISTS (not a sub-select) so old duplicate rows can never make this query fail
    const dup = await pool.query(
      "SELECT EXISTS (SELECT 1 FROM buyers WHERE LOWER(email) = $1) AS email, ($2::text IS NOT NULL AND EXISTS (SELECT 1 FROM buyers WHERE UPPER(business_reg_no) = $2)) AS reg",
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
    await finishRegistration(res, "buyer", result.rows[0], gTicket);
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

      const row = result.rows[0];
      if (REQUIRE_VERIFY() && row.email_verified === false) {
        // Send a fresh code if the last one has expired, so the user can finish verifying
        let v = {};
        if (!row.email_verify_expires || new Date(row.email_verify_expires) < new Date())
          v = await startVerification(role, row.id, row.email);
        return res.status(403).json({
          success: false,
          code: "EMAIL_NOT_VERIFIED",
          needsVerification: true,
          role,
          email: row.email,
          devCode: v.devCode,
          error: "Please verify your email first. Enter the 6-digit code we sent you.",
        });
      }
      const user = publicUser(row);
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

    let emailed = false;
    try {
      emailed = await sendCodeEmail(email, {
        subject: "Your FreshLanka password reset code",
        title: "Reset your password",
        intro: "Use this code in the app to choose a new password.",
        code, minutes: 10, logTag: "password-reset",
      });
    } catch (mailErr) {
      console.error("[password-reset] could not send email:", mailErr.message);
      console.log(`[password-reset] ${role} ${email} code: ${code}`);
    }

    const response = {
      success: true,
      message: emailed ? `We emailed a reset code to ${email}. It expires in 10 minutes.` : "Reset code created. It expires in 10 minutes.",
      expiresInMinutes: 10,
    };

    // Development convenience: the app can display the code until an email/SMS
    // provider is connected. Never expose this in production.
    if (process.env.NODE_ENV !== "production" && !emailed) response.devCode = code;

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

// ─── EMAIL VERIFICATION ─────────────────────────────────────────────────────
// POST /api/auth/verify-email  { role, email, code }  → signs the user in
router.post("/verify-email", verifyLimiter, async (req, res) => {
  try {
    const role = req.body.role === "buyer" ? "buyer" : "farmer";
    const email = str(req.body.email).toLowerCase();
    const code = str(req.body.code);
    if (!EMAIL_RE.test(email) || !/^\d{6}$/.test(code))
      return res.status(400).json({ success: false, error: "Enter the 6-digit code from your email." });

    const table = tableFor(role);
    const { rows } = await pool.query(`SELECT * FROM ${table} WHERE email = $1`, [email]);
    const row = rows[0];
    if (!row) return res.status(400).json({ success: false, error: "Code is invalid or has expired. Tap “Resend code”." });
    if (row.email_verified) return res.status(400).json({ success: false, code: "ALREADY_VERIFIED", error: "This email is already verified. Please sign in." });
    if (!row.email_verify_code_hash || !row.email_verify_expires || new Date(row.email_verify_expires) < new Date())
      return res.status(400).json({ success: false, error: "Code has expired. Tap “Resend code” for a new one." });
    if (row.email_verify_attempts >= VERIFY_MAX_ATTEMPTS)
      return res.status(429).json({ success: false, error: "Too many wrong codes. Tap “Resend code” for a new one." });

    if (row.email_verify_code_hash !== hashResetCode(code)) {
      await pool.query(`UPDATE ${table} SET email_verify_attempts = email_verify_attempts + 1 WHERE id = $1`, [row.id]);
      const left = VERIFY_MAX_ATTEMPTS - row.email_verify_attempts - 1;
      return res.status(400).json({ success: false, error: left > 0 ? `Incorrect code. ${left} attempt(s) left.` : "Too many wrong codes. Tap “Resend code”." });
    }

    const upd = await pool.query(
      `UPDATE ${table} SET email_verified = TRUE, email_verify_code_hash = NULL, email_verify_expires = NULL,
         email_verify_attempts = 0 WHERE id = $1 RETURNING *`,
      [row.id]
    );
    res.json({ success: true, message: "Email verified!", token: generateToken(row.id, role), user: publicUser(upd.rows[0]) });
  } catch (err) {
    console.error("VERIFY EMAIL ERROR:", err);
    res.status(500).json({ success: false, error: "Could not verify the email. Please try again." });
  }
});

// POST /api/auth/resend-verification  { role, email }
router.post("/resend-verification", verifyLimiter, async (req, res) => {
  try {
    const role = req.body.role === "buyer" ? "buyer" : "farmer";
    const email = str(req.body.email).toLowerCase();
    if (!EMAIL_RE.test(email)) return res.status(400).json({ success: false, error: "Enter a valid email address." });

    const { rows } = await pool.query(`SELECT id, email, email_verified FROM ${tableFor(role)} WHERE email = $1`, [email]);
    // Same reply whether or not the account exists, so emails cannot be guessed
    const reply = { success: true, message: "If this account needs verifying, a new code has been sent." };
    if (rows[0] && !rows[0].email_verified) {
      const v = await startVerification(role, rows[0].id, rows[0].email);
      if (v.emailSent) reply.message = `A new code was sent to ${rows[0].email}.`;
      if (v.devCode) reply.devCode = v.devCode;
    }
    res.json(reply);
  } catch (err) {
    console.error("RESEND VERIFICATION ERROR:", err);
    res.status(500).json({ success: false, error: "Could not send a new code. Please try again." });
  }
});

// ─── GOOGLE SIGN-IN (farmers and buyers) ────────────────────────────────────
// Flow: app opens /google/start in a browser → Google account picker →
// Google sends the browser to /google/callback → we check the Google account
// and send the browser back into the app with either a FreshLanka token
// (existing account) or a sign-up ticket (new account: the app shows the
// sign-up form with name + email filled in, no password needed).
//
// .env (farmer-service):
//   GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com      (Web application client)
//   GOOGLE_CLIENT_SECRET=xxxxx
//   GOOGLE_REDIRECT_URI=http://localhost:5002/api/auth/google/callback   (optional, this is the default)
const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const googleRedirectUri = () =>
  process.env.GOOGLE_REDIRECT_URI || `http://localhost:${process.env.FARMER_PORT || 5002}/api/auth/google/callback`;
// Only send people back into the FreshLanka app (Expo Go "exp://" or the installed app)
const APP_RETURN_RE = /^(exp|exps|freshlanka|com\.freshlanka\.app):\/\/[^\s]*$/i;

function backToApp(res, returnTo, params) {
  const sep = returnTo.includes("?") ? "&" : "?";
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  const url = `${returnTo}${sep}${qs}`;
  // A redirect plus a button, in case the browser does not follow app links by itself
  res.status(302).set("Location", url).send(
    `<html><body style="font-family:sans-serif;text-align:center;padding:40px">
       <p>Returning to FreshLanka…</p><p><a href="${url.replace(/"/g, "&quot;")}">Tap here if the app does not open</a></p>
     </body></html>`
  );
}

function simplePage(res, status, title, text) {
  res.status(status).send(
    `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
     <body style="font-family:sans-serif;text-align:center;padding:40px"><h2>${title}</h2><p>${text}</p></body></html>`
  );
}

// GET /api/auth/google/config → lets the app know if the Google button can work
router.get("/google/config", (_req, res) => {
  res.json({ success: true, enabled: googleConfigured(), emailConfigured: isEmailConfigured() });
});

// GET /api/auth/google/start?role=farmer|buyer&returnTo=exp://...
router.get("/google/start", (req, res) => {
  const role = req.query.role === "buyer" ? "buyer" : "farmer";
  const returnTo = str(req.query.returnTo);
  if (!APP_RETURN_RE.test(returnTo)) return simplePage(res, 400, "Invalid request", "Please start Google sign-in from the FreshLanka app.");
  if (!googleConfigured())
    return backToApp(res, returnTo, { status: "error", message: "Google sign-in is not set up on the server yet." });

  const state = jwt.sign({ purpose: "google-state", role, returnTo }, process.env.JWT_SECRET, { expiresIn: "10m" });
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

// GET /api/auth/google/callback?code=...&state=...   (Google sends the browser here)
router.get("/google/callback", async (req, res) => {
  let st;
  try {
    st = jwt.verify(str(req.query.state), process.env.JWT_SECRET);
    if (st.purpose !== "google-state" || !APP_RETURN_RE.test(st.returnTo)) throw new Error("bad state");
  } catch {
    return simplePage(res, 400, "Sign-in expired", "Please go back to the FreshLanka app and tap “Continue with Google” again.");
  }
  const { role, returnTo } = st;
  if (req.query.error) return backToApp(res, returnTo, { status: "cancelled" });

  try {
    // 1) Swap the one-time code for Google's ID token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: str(req.query.code),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: googleRedirectUri(),
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok || !tokens.id_token) throw new Error(tokens.error_description || tokens.error || "no id_token");

    // 2) Ask Google to check the ID token (signature, expiry) and read the account
    const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`);
    const g = await infoRes.json();
    if (!infoRes.ok || g.aud !== process.env.GOOGLE_CLIENT_ID ||
        !["accounts.google.com", "https://accounts.google.com"].includes(g.iss))
      throw new Error("Google token could not be verified");
    if (String(g.email_verified) !== "true" || !g.email)
      return backToApp(res, returnTo, { status: "error", message: "Your Google email is not verified." });

    const email = String(g.email).toLowerCase();
    const table = tableFor(role);

    // 3) Existing FreshLanka account (same Google account, or same email) → sign in
    const found = await pool.query(
      `SELECT * FROM ${table} WHERE google_id = $1 OR email = $2 ORDER BY (google_id = $1) DESC NULLS LAST LIMIT 1`,
      [g.sub, email]
    );
    if (found.rows.length) {
      const row = found.rows[0];
      if (row.google_id && row.google_id !== g.sub)
        return backToApp(res, returnTo, { status: "error", message: "This email is linked to a different Google account." });
      // Google has confirmed the email, so the account counts as verified
      const upd = await pool.query(
        `UPDATE ${table} SET google_id = $1, email_verified = TRUE, email_verify_code_hash = NULL,
           email_verify_expires = NULL, email_verify_attempts = 0 WHERE id = $2 RETURNING *`,
        [g.sub, row.id]
      );
      const user = publicUser(upd.rows[0]);
      return backToApp(res, returnTo, {
        status: "ok", role, token: generateToken(user.id, role), user: JSON.stringify(user),
      });
    }

    // 4) New user → short-lived ticket; the app finishes sign-up (NIC / business details etc.)
    const ticket = jwt.sign(
      { purpose: "google-signup", role, email, sub: g.sub, firstName: g.given_name || "", lastName: g.family_name || "" },
      process.env.JWT_SECRET,
      { expiresIn: "30m" }
    );
    return backToApp(res, returnTo, {
      status: "signup", role, ticket, email, firstName: g.given_name || "", lastName: g.family_name || "",
    });
  } catch (err) {
    console.error("GOOGLE CALLBACK ERROR:", err.message);
    return backToApp(res, returnTo, { status: "error", message: "Google sign-in failed. Please try again." });
  }
});

module.exports = router;