// utils/mailer.js — sends FreshLanka emails (verification + password-reset codes).
//
// Real email: set these in farmer-service/.env (Gmail example):
//   SMTP_HOST=smtp.gmail.com
//   SMTP_PORT=465
//   SMTP_USER=yourname@gmail.com
//   SMTP_PASS=your 16-letter Google "App password"
//   MAIL_FROM="FreshLanka <yourname@gmail.com>"
//
// Without SMTP settings nothing is sent: the code is printed in this service's
// console instead, so the app still works during development.
const nodemailer = require("nodemailer");

let transporter = null;
function getTransporter() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      // Google shows App passwords as "abcd efgh ijkl mnop" — remove the spaces.
      auth: { user: process.env.SMTP_USER.trim(), pass: process.env.SMTP_PASS.replace(/\s+/g, "") },
    });
  }
  return transporter;
}

const isEmailConfigured = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

function codeEmail({ title, intro, code, minutes }) {
  const text = `${title}\n\n${intro}\n\nYour code: ${code}\n\nIt expires in ${minutes} minutes. If you did not ask for this, ignore this email.\n\n— FreshLanka`;
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:460px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">
    <h2 style="color:#2E7D32;margin:0 0 12px">🌱 FreshLanka</h2>
    <h3 style="margin:0 0 8px;color:#111">${title}</h3>
    <p style="color:#444;line-height:1.5">${intro}</p>
    <div style="font-size:32px;letter-spacing:8px;font-weight:bold;text-align:center;background:#F1F8F0;color:#205C2B;padding:16px;border-radius:10px;margin:16px 0">${code}</div>
    <p style="color:#666;font-size:13px">This code expires in ${minutes} minutes. If you did not ask for this, you can ignore this email.</p>
  </div>`;
  return { text, html };
}

/** Sends a 6-digit code. Returns true if an email was sent, false if only logged. */
async function sendCodeEmail(to, { subject, title, intro, code, minutes = 10, logTag = "email" }) {
  const t = getTransporter();
  if (!t) {
    console.log(`[${logTag}] (SMTP not set — not emailed) ${to} code: ${code}`);
    return false;
  }
  const { text, html } = codeEmail({ title, intro, code, minutes });
  await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text, html });
  console.log(`[${logTag}] code emailed to ${to}`);
  return true;
}

module.exports = { sendCodeEmail, isEmailConfigured };
