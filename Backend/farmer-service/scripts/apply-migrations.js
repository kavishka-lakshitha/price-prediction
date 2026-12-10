// scripts/apply-migrations.js — creates the newer tables/columns in PostgreSQL right now:
//   008 email verification + Google columns, 009 transporters + transport_requests,
//   010 listing_images + cart_items, 011 transport driver-confirmation link.
// Safe to run any number of times (every statement is "IF NOT EXISTS"). Nothing is deleted.
// Uses the database settings in farmer-service/.env.
require("child_process").execFileSync(process.execPath, [require("path").join(__dirname, "repair-env.js")], { stdio: "inherit" });
require("dotenv").config({ path: require("path").join(__dirname, "../.env"), quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const FILES = ["008_email_verification_google.sql", "009_transport.sql", "010_images_and_cart_in_db.sql", "011_transport_driver_link.sql"];
const pool = new Pool({
  user: process.env.DB_USER, host: process.env.DB_HOST, database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD, port: process.env.DB_PORT || 5432,
});

(async () => {
  console.log(`\nDatabase: ${process.env.DB_NAME} on ${process.env.DB_HOST}:${process.env.DB_PORT || 5432}`);
  try {
    for (const f of FILES) {
      await pool.query(fs.readFileSync(path.join(__dirname, "../../migrations", f), "utf8"));
      console.log("✓ applied", f);
    }
    const r = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1"
    );
    console.log(`\nTables now in the database (${r.rows.length}):`);
    r.rows.forEach((x) => console.log("   - " + x.table_name));
    console.log("\nIn pgAdmin: right-click 'Tables' → Refresh to see them.");
  } catch (err) {
    console.log("\n✗ Failed:", err.message);
    if (/password authentication|ECONNREFUSED|does not exist/i.test(err.message)) {
      console.log("  Check that PostgreSQL is running and DB_USER / DB_PASSWORD / DB_NAME in Backend\\farmer-service\\.env are right.");
    }
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
