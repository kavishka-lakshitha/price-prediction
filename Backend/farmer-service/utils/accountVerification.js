// utils/accountVerification.js
// Email verification codes, email sending, and Google ID-token checks for
// routes/authRoutes.js.
//
// Everything here is optional and fails safe:
//   - If the database columns cannot be added, verification is switched off
//     and sign-up / sign-in work exactly as before.
//   - If SMTP_USER / SMTP_PASS are not set (or nodemailer is not installed),
//     the code is printed in this service's window and, outside production,
//     returned to the app as `devCode` so a demo still works offline.
//   - EMAIL_VERIFICATION=off in .env turns the email check off completely.
const crypto = require("crypto");

const CODE_TTL_MS = 10 * 60 * 1000;   // a code is valid for 10 minutes
const MAX_ATTEMPTS = 5;               // wrong guesses before the code is thrown away
const RESEND_GAP_MS = 30 * 1000;      // at most one new email every 30 seconds

const codes = new Map(); // "role:email" -> { codeHash, expiresAt, attempts, sentAt, emailSent, devCode }
const keyOf = (role, email) => `${role}:${email}`;
const hashCode = (code) => crypto.createHash("sha256").update(String(code)).digest("hex");

let schemaReady = false;

const enabled = () => String(process.env.EMAIL_VERIFICATION || "on").trim().toLowerCase() !== "off";
const isReady = () => schemaReady;

// Adds the two new columns if they are missing. Existing accounts get
// email_verified = TRUE (DEFAULT TRUE), so nobody who already signed up is locked out.
async function ensureSchema(pool) {
  try {
    await pool.query(`
      ALTER TABLE farmers ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE buyers  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE farmers ADD COLUMN IF NOT EXISTS google_id VARCHAR(64);
      ALTER TABLE buyers  ADD COLUMN IF NOT EXISTS google_id VARCHAR(64);
      CREATE UNIQUE INDEX IF NOT EXISTS farmers_google_id_key ON farmers(google_id) WHERE google_id IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS buyers_google_id_key  ON buyers(google_id)  WHERE google_id IS NOT NULL;
    `);
    schemaReady = true;
    console.log(`✉️  Email verification ${enabled() ? "ON" : "OFF"} | email sending ${mailConfigured() ? "via SMTP" : "not configured (codes are printed here)"} | Google sign-in ${googleClientIds().length ? "configured" : "not configured"}`);
  } catch (err) {
    schemaReady = false;
    console.error("⚠️  Could not add email_verified/google_id columns — email verification and Google sign-in are OFF:", err.message);
  }
}

// ─── Email ───────────────────────────────────────────────────────────────────
const mailConfigured = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);
let transporter; // undefined = not created yet, false = cannot send

function getTransporter() {
  if (transporter !== undefined) return transporter;
  if (!mailConfigured()) return (transporter = false);
  try {
    const nodemailer = require("nodemailer");
    const auth = { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS };
    if (process.env.SMTP_HOST) {
      const port = Number(process.env.SMTP_PORT || 587);
      transporter = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth });
    } else {
      transporter = nodemailer.createTransport({ service: process.env.SMTP_SERVICE || "gmail", auth });
    }
  } catch (err) {
    console.error("⚠️  nodemailer is not installed (run: npm install nodemailer). Codes will be printed here instead.");
    transporter = false;
  }
  return transporter;
}

async function sendCodeEmail(to, code, role) {
  const t = getTransporter();
  if (!t) return false;
  const who = role === "buyer" ? "buyer" : "farmer";
  try {
    await t.sendMail({
      from: process.env.SMTP_FROM || `FreshLanka <${process.env.SMTP_USER}>`,
      to,
      subject: `Your FreshLanka verification code: ${code}`,
      text: `Your FreshLanka ${who} account verification code is ${code}.\n\nIt expires in 10 minutes. If you did not create a FreshLanka account, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:420px">
        <h2 style="color:#2E7D32;margin:0 0 8px">FreshLanka</h2>
        <p>Your ${who} account verification code is:</p>
        <p style="font-size:30px;font-weight:bold;letter-spacing:6px;margin:12px 0">${code}</p>
        <p style="color:#666">It expires in 10 minutes. If you did not create a FreshLanka account, you can ignore this email.</p>
      </div>`,
    });
    return true;
  } catch (err) {
    console.error(`⚠️  Could not send the verification email to ${to}:`, err.message);
    return false;
  }
}

// ─── Codes ───────────────────────────────────────────────────────────────────
// Creates a new code (or reuses a recent one) and emails it.
// Returns what the app may show: { emailSent, devCode?, expiresInMinutes }.
async function issueCode(role, email, { reuseRecent = false } = {}) {
  const key = keyOf(role, email);
  const now = Date.now();
  const existing = codes.get(key);
  if (existing && existing.expiresAt > now && now - existing.sentAt < RESEND_GAP_MS) {
    // Too soon for another email — keep the code that was just sent.
    return publicInfo(existing, true);
  }
  if (reuseRecent && existing && existing.expiresAt > now) return publicInfo(existing, true);

  const code = String(crypto.randomInt(100000, 1000000));
  const emailSent = await sendCodeEmail(email, code, role);
  const entry = {
    codeHash: hashCode(code),
    expiresAt: now + CODE_TTL_MS,
    attempts: 0,
    sentAt: now,
    emailSent,
    devCode: emailSent ? null : code,
  };
  codes.set(key, entry);
  console.log(`[email-verify] ${role} ${email} code: ${code}${emailSent ? " (emailed)" : " (email not sent — show this code)"}`);
  return publicInfo(entry, false);
}

function publicInfo(entry, reused) {
  const info = { emailSent: entry.emailSent, expiresInMinutes: 10, reused };
  // Development convenience only, like the password-reset devCode.
  if (!entry.emailSent && entry.devCode && process.env.NODE_ENV !== "production") info.devCode = entry.devCode;
  return info;
}

// "ok" | "missing" | "too_many" | "wrong"
function checkCode(role, email, code) {
  const key = keyOf(role, email);
  const entry = codes.get(key);
  if (!entry || entry.expiresAt < Date.now()) { codes.delete(key); return "missing"; }
  if (entry.attempts >= MAX_ATTEMPTS) { codes.delete(key); return "too_many"; }
  if (entry.codeHash !== hashCode(code)) { entry.attempts += 1; return "wrong"; }
  codes.delete(key);
  return "ok";
}

// ─── Google ──────────────────────────────────────────────────────────────────
const googleClientIds = () =>
  String(process.env.GOOGLE_CLIENT_IDS || process.env.GOOGLE_WEB_CLIENT_ID || "")
    .split(",").map((s) => s.trim()).filter(Boolean);

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Checks a Google ID token with Google's tokeninfo endpoint (no extra package needed).
// Returns { sub, email, firstName, lastName }.
async function verifyGoogleIdToken(idToken) {
  const ids = googleClientIds();
  if (!ids.length) throw httpError(503, "Google sign-in is not set up on the server yet (GOOGLE_WEB_CLIENT_ID is missing in .env).");
  if (typeof idToken !== "string" || idToken.length < 20) throw httpError(400, "Missing Google sign-in token.");

  let r;
  try {
    r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  } catch {
    throw httpError(502, "The server cannot reach Google. Check the PC's internet connection.");
  }
  if (!r.ok) throw httpError(401, "Google sign-in failed or expired. Please try again.");
  const p = await r.json().catch(() => ({}));

  if (!ids.includes(p.aud)) throw httpError(401, "This Google sign-in was not issued for FreshLanka.");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(p.iss)) throw httpError(401, "Invalid Google sign-in.");
  if (!p.exp || Number(p.exp) * 1000 < Date.now()) throw httpError(401, "Google sign-in expired. Please try again.");
  if (String(p.email_verified) !== "true" || !p.email) throw httpError(401, "Your Google account email is not verified.");

  return {
    sub: String(p.sub),
    email: String(p.email).trim().toLowerCase(),
    firstName: p.given_name || "",
    lastName: p.family_name || "",
  };
}

module.exports = { ensureSchema, enabled, isReady, issueCode, checkCode, verifyGoogleIdToken };
