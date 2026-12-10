// test-email.js — checks that FreshLanka can send email through Gmail.
// Run from Backend/farmer-service:   node scripts/test-email.js            (sends to SMTP_USER)
//                                    node scripts/test-email.js you@x.com  (sends to another address)
// Or double-click scripts\test-email.bat in the project folder.
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const nodemailer = require("nodemailer");

const user = (process.env.SMTP_USER || "").trim();
const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "");
const host = process.env.SMTP_HOST || "smtp.gmail.com";
const port = Number(process.env.SMTP_PORT) || 465;
const to = process.argv[2] || user;

console.log("\n=== FreshLanka email test ===");
console.log("SMTP_HOST :", host);
console.log("SMTP_PORT :", port);
console.log("SMTP_USER :", user || "(missing)");
console.log("SMTP_PASS :", pass ? `${pass.length} characters` : "(missing)");

if (!user || !pass) {
  console.log("\n✗ SMTP_USER / SMTP_PASS are not in farmer-service/.env.");
  console.log("  Add the 5 SMTP lines (see docs/GOOGLE_AND_EMAIL_SETUP.md), save, and run this again.");
  process.exit(1);
}
if (pass.length !== 16) {
  console.log(`\n⚠ A Gmail App password has 16 letters — yours has ${pass.length}. Your normal Gmail password will NOT work.`);
}

const t = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });

(async () => {
  try {
    await t.verify();
    console.log("\n✓ Logged in to Gmail SMTP.");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await t.sendMail({
      from: process.env.MAIL_FROM || user,
      to,
      subject: "FreshLanka email test",
      text: `FreshLanka email is working. Test code: ${code}`,
    });
    console.log(`✓ Test email sent to ${to} (code ${code}). Check Inbox and Spam.`);
    console.log("  Now restart the farmer-service — verification codes will be emailed.\n");
  } catch (e) {
    console.log("\n✗ Failed:", e.code || "", e.message);
    if (e.code === "EAUTH" || /535|Username and Password not accepted/i.test(e.message)) {
      console.log("  → Wrong password. Use a 16-letter Google *App password* (2-Step Verification must be ON),");
      console.log("    not your normal Gmail password: https://myaccount.google.com/apppasswords");
    } else if (["ETIMEDOUT", "ECONNECTION", "ESOCKET", "ENOTFOUND", "ECONNREFUSED"].includes(e.code)) {
      console.log("  → Cannot reach smtp.gmail.com. Check internet; try SMTP_PORT=587; some networks/antivirus block SMTP.");
    }
    process.exit(1);
  }
})();
