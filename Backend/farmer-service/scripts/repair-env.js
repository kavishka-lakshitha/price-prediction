// scripts/repair-env.js — makes sure farmer-service/.env has the database settings.
//
// The farmer-service and buyer-service use the SAME PostgreSQL database and the SAME
// JWT secret (a token from one service is checked by the other). If farmer-service/.env
// is missing any of those lines, they are copied from buyer-service/.env. Lines that are
// already there are never changed. A copy of the old file is kept as .env.backup.
// start-backend.bat runs this automatically. It prints key NAMES only, never values.
const fs = require("fs");
const path = require("path");

const farmerEnv = path.join(__dirname, "../.env");
const buyerEnv = path.join(__dirname, "../../buyer-service/.env");

const COPY_FROM_BUYER = ["DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME", "JWT_SECRET", "ANTHROPIC_API_KEY"];
const DEFAULTS = { FARMER_PORT: "5002", ML_SERVICE_URL: "http://localhost:8001" };

function parse(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (m && !(m[1] in out)) out[m[1]] = m[2];
  }
  return out;
}

const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").replace(/^﻿/, "") : "");
const farmerText = read(farmerEnv);
const farmer = parse(farmerText);
const buyer = parse(read(buyerEnv));

const add = [];
for (const k of COPY_FROM_BUYER) {
  const has = farmer[k] !== undefined && String(farmer[k]).trim() !== "";
  if (!has && buyer[k] !== undefined && String(buyer[k]).trim() !== "") add.push([k, buyer[k]]);
}
for (const [k, v] of Object.entries(DEFAULTS)) {
  if (farmer[k] === undefined || String(farmer[k]).trim() === "") add.push([k, v]);
}

if (!add.length) {
  console.log("✓ farmer-service/.env already has the database settings.");
} else {
  if (farmerText) fs.writeFileSync(farmerEnv + ".backup", farmerText);
  const block = ["# Database + login settings (added by repair-env.js from buyer-service/.env)", ...add.map(([k, v]) => `${k}=${v}`), ""].join("\r\n");
  // Put them first and keep every line that was already there underneath.
  fs.writeFileSync(farmerEnv, block + "\r\n" + farmerText);
  console.log("✓ farmer-service/.env repaired — added: " + add.map(([k]) => k).join(", "));
}

const after = parse(read(farmerEnv));
const stillMissing = ["DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME", "JWT_SECRET"].filter((k) => !after[k] || !String(after[k]).trim());
if (stillMissing.length) {
  console.log("✗ Still missing in farmer-service/.env: " + stillMissing.join(", ") + " (buyer-service/.env does not have them either).");
  process.exitCode = 1;
}
