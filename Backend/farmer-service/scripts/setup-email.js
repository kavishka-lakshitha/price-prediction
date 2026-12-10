// scripts/setup-email.js — asks for your Gmail + App password and writes the SMTP lines
// into farmer-service/.env (keeps every other line). Then run test-email.js.
const fs = require("fs");
const path = require("path");
const readline = require("readline");

const envPath = path.join(__dirname, "../.env");
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((r) => rl.question(q, (a) => r(a.trim())));

(async () => {
  console.log("\n=== FreshLanka email setup ===");
  console.log("File:", envPath, fs.existsSync(envPath) ? "(found)" : "(will be created)");

  let gmail = "";
  while (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) {
    gmail = await ask("\nYour Gmail address (the one you made the App password in): ");
  }
  let pass = "";
  while (pass.length !== 16) {
    pass = (await ask("16-letter App password (spaces are OK): ")).replace(/\s+/g, "");
    if (pass.length !== 16) console.log(`  That has ${pass.length} letters — an App password has 16. Try again.`);
  }
  rl.close();

  const old = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  if (old) fs.writeFileSync(envPath + ".backup", old); // safety copy
  const kept = old
    .split(/\r?\n/)
    .filter((l) => !/^\s*(SMTP_HOST|SMTP_PORT|SMTP_USER|SMTP_PASS|MAIL_FROM)\s*=/.test(l) && l !== "# Email (Gmail SMTP)")
    .join("\r\n")
    .replace(/\s+$/, "");
  const block = [
    "",
    "",
    "# Email (Gmail SMTP)",
    "SMTP_HOST=smtp.gmail.com",
    "SMTP_PORT=465",
    `SMTP_USER=${gmail}`,
    `SMTP_PASS=${pass}`,
    `MAIL_FROM=FreshLanka <${gmail}>`,
    "",
  ].join("\r\n");
  fs.writeFileSync(envPath, kept + block);
  console.log("\n✓ Saved to .env (old copy kept as .env.backup). Now testing...\n");
})();
