// utils/transportSetup.js — makes sure Find Transport always has what it needs:
//   1. the transport tables (migration 009) — checked on every request until it succeeds,
//      so it also works when PostgreSQL was not ready when the server started;
//   2. at least a starter list of vehicles — if the transporters table is EMPTY, the same
//      8 vehicles as the demo data are added (never when vehicles already exist).
const fs = require("fs");
const path = require("path");
const { pool } = require("./db");

const MIGRATION = path.join(__dirname, "../../migrations/009_transport.sql");
// 011 only ADDS the driver-confirmation-link columns (IF NOT EXISTS) — safe on every start
const MIGRATION_DRIVER_LINK = path.join(__dirname, "../../migrations/011_transport_driver_link.sql");

// Same vehicles as Backend/seed/seed_demo_data.js (UNIQUE mobile → never added twice)
const STARTER_VEHICLES = [
  ["Sunil Rathnayake", "Rathnayake Transport", "0771112233", "Lorry", "CP LB-4521", 3500, "Nuwara Eliya", 95, 3000, false, 4.8, 214],
  ["Ruwan Bandara", "Highland Cold Chain", "0712223344", "Refrigerated truck", "UP LH-7720", 5000, "Nuwara Eliya", 160, 6000, true, 4.9, 132],
  ["Nimal Senanayake", "Dambulla Fast Movers", "0753334455", "Lorry", "CP LC-3318", 4000, "Matale", 90, 2500, false, 4.6, 301],
  ["Kasun Jayawardena", null, "0704445566", "Mini truck", "CP PY-2241", 1500, "Matale", 70, 1500, false, 4.5, 88],
  ["Pradeep Wickramasinghe", "Wayamba Logistics", "0775556677", "Large lorry", "NW LK-9045", 8000, "Kurunegala", 130, 5000, false, 4.7, 176],
  ["Chaminda Perera", null, "0716667788", "Three-wheeler", "NW QA-5532", 400, "Kurunegala", 45, 500, false, 4.4, 512],
  ["Asanka Dissanayake", "Kandy City Deliveries", "0767778899", "Mini truck", "CP PZ-8812", 2000, "Kandy", 75, 1800, false, 4.6, 143],
  ["Mohamed Rizwan", "Colombo Fresh Freight", "0778889900", "Refrigerated truck", "WP LJ-6610", 6000, "Colombo", 170, 7000, true, 4.8, 95],
];

let ready = null;

async function setup() {
  await pool.query(fs.readFileSync(MIGRATION, "utf8"));
  await pool.query(fs.readFileSync(MIGRATION_DRIVER_LINK, "utf8"));
  const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM transporters");
  if (rows[0].n === 0) {
    for (const v of STARTER_VEHICLES) {
      await pool.query(
        `INSERT INTO transporters (driver_name, business_name, mobile, vehicle_type, vehicle_number, capacity_kg, district,
           rate_per_km, min_charge, is_refrigerated, rating, trips_completed)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (mobile) DO NOTHING`,
        v
      );
    }
    console.log(`🚚 Added ${STARTER_VEHICLES.length} starter vehicles (the transporters table was empty).`);
  }
  console.log("🚚 Transport ready");
  return true;
}

/** Resolves when the transport tables exist. Retries on the next call after a failure. */
function ensureTransport() {
  if (!ready) {
    ready = setup().catch((err) => {
      ready = null;
      console.error("⚠️  Transport tables not ready:", err.message);
      throw err;
    });
  }
  return ready;
}

module.exports = { ensureTransport, STARTER_VEHICLES };
