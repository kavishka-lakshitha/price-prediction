// Backend/seed/seed_demo_data.js — adds FreshLanka demo data for the viva.
//
//   3 farmers : Kithmal Tharinda, Hirushi Herath, Malithi Induwari
//   2 buyers  : Theekshana Dunalajana, Ovini Galathure
//   + 9 listings, 7 orders (Pending / Confirmed / Delivered / Cancelled),
//     chats, notifications, saved farms, price watchlists,
//     8 transport providers (lorries, trucks, three-wheeler) and 2 transport bookings.
//
// SAFE: it only ADDS data. Nothing is deleted or changed for other users.
// Running it again does not make duplicates (it skips what already exists).
//
// HOW TO RUN (PostgreSQL + farmer-service + buyer-service must be running):
//   seed-demo-data.bat            (double-click, in the project folder)
//   or:  node Backend/seed/seed_demo_data.js
//
// All demo accounts: password  Fresh1234   (emails are listed at the end)
const path = require("path");
const FS = path.join(__dirname, "../farmer-service");
require(path.join(FS, "node_modules/dotenv")).config({ path: path.join(FS, ".env"), quiet: true });
const bcrypt = require(path.join(FS, "node_modules/bcryptjs"));
const { pool } = require(path.join(FS, "utils/db"));

const FARMER = process.env.SEED_FARMER_URL || "http://localhost:5002";
const BUYER = process.env.SEED_BUYER_URL || "http://localhost:5003";
const PASSWORD = "Fresh1234";
const MAIL = "demo.freshlanka.lk";

// ── The people ───────────────────────────────────────────────────────────────
const FARMERS = [
  { key: "kithmal", first: "Kithmal", last: "Tharinda", nic: "200015301234", mobile: "0771234561",
    district: "Nuwara Eliya", farm: "Tharinda Highland Farm", land: "3 acres", practice: "Conventional", surplus: "500 kg / week",
    listings: [
      { name: "Carrot",  category: "Root Vegetables",  price: 280, qty: 150, daysAgo: 1, organic: false, desc: "Fresh up-country carrots, washed and graded. Harvested in Nuwara Eliya." },
      { name: "Cabbage", category: "Leafy Greens",     price: 180, qty: 200, daysAgo: 2, organic: false, desc: "Firm, medium-size cabbage heads. Good for hotels and supermarkets." },
      { name: "Potato",  category: "Root Vegetables",  price: 260, qty: 300, daysAgo: 3, organic: false, desc: "Nuwara Eliya potatoes, cleaned. Bulk orders welcome." },
    ] },
  { key: "hirushi", first: "Hirushi", last: "Herath", nic: "200168702345", mobile: "0712345672",
    district: "Matale", farm: "Herath Organic Gardens", land: "2 acres", practice: "Organic", surplus: "250 kg / week",
    listings: [
      { name: "Tomato",  category: "Fruit Vegetables", price: 320, qty: 120, daysAgo: 1, organic: true, desc: "Organic red tomatoes, no chemical sprays. Picked this week." },
      { name: "Brinjal", category: "Fruit Vegetables", price: 220, qty: 80,  daysAgo: 2, organic: true, desc: "Organic purple brinjal (wambatu), shiny and fresh." },
      { name: "Beans",   category: "Beans & Pods",     price: 450, qty: 60,  daysAgo: 1, organic: true, desc: "Tender green beans, organically grown near Dambulla." },
    ] },
  { key: "malithi", first: "Malithi", last: "Induwari", nic: "200275403456", mobile: "0759876543",
    district: "Kurunegala", farm: "Induwari Family Farm", land: "4 acres", practice: "Mixed", surplus: "400 kg / week",
    listings: [
      { name: "Pumpkin",     category: "Gourds",          price: 150, qty: 250, daysAgo: 4, organic: false, desc: "Large ripe pumpkins (wattakka). Long shelf life." },
      { name: "Snake Gourd", category: "Gourds",          price: 200, qty: 90,  daysAgo: 2, organic: false, desc: "Fresh snake gourd (pathola), long and tender." },
      { name: "Onion",       category: "Bulb Vegetables", price: 340, qty: 180, daysAgo: 5, organic: false, desc: "Dry big onions, sorted. Stores well." },
    ] },
];

const BUYERS = [
  { key: "theekshana", first: "Theekshana", last: "Dunalajana", bizName: "Dunalajana Super Mart", bizReg: "PV 00215678",
    bizType: "Supermarket", mobile: "0778765432", district: "Colombo", volume: "300 kg / week", payment: "Cash on Delivery",
    address: "No 45, Galle Road, Colombo 03" },
  { key: "ovini", first: "Ovini", last: "Galathure", bizName: "Ovini's Fresh Kitchen", bizReg: "PV 00318765",
    bizType: "Restaurant / Hotel", mobile: "0701239876", district: "Kandy", volume: "120 kg / week", payment: "Cash on Delivery",
    address: "No 12, Peradeniya Road, Kandy" },
];

// Orders: buyer, farmer, vegetable, kg, final status, how many days ago, note
const ORDERS = [
  ["theekshana", "kithmal", "Carrot",      20, "Delivered", 6, "Please deliver before 10 a.m."],
  ["theekshana", "hirushi", "Tomato",      10, "Confirmed", 2, "Need ripe ones for the weekend."],
  ["theekshana", "malithi", "Pumpkin",     30, "Pending",   0, ""],
  ["ovini",      "kithmal", "Cabbage",     15, "Confirmed", 1, "For the restaurant kitchen."],
  ["ovini",      "hirushi", "Beans",        5, "Delivered", 5, "Organic only, please."],
  ["ovini",      "malithi", "Snake Gourd",  8, "Pending",   0, ""],
  ["ovini",      "kithmal", "Potato",      10, "Cancelled", 3, "Ordered by mistake."],
];

// Chats: [buyer, farmer, [ [from "b"|"f", text], ... ]]
const CHATS = [
  ["theekshana", "kithmal", [
    ["b", "Hi Kithmal, are your carrots available for a weekly order of about 50 kg?"],
    ["f", "Yes, I can supply 50 kg every week. Delivery to Colombo on Mondays."],
    ["b", "Great. Can you keep the price at Rs. 280 per kg?"],
    ["f", "Yes, Rs. 280 for weekly orders. I will confirm each order in the app."],
  ]],
  ["ovini", "hirushi", [
    ["b", "Hello Hirushi, are the tomatoes fully organic?"],
    ["f", "Yes, no chemical fertiliser or sprays. Grown in Matale."],
    ["b", "Perfect, I will order beans and tomatoes for the restaurant."],
  ]],
  ["ovini", "malithi", [
    ["b", "Hi Malithi, how long does the snake gourd stay fresh?"],
    ["f", "About 4–5 days in a cool place. I harvest it the day before delivery."],
  ]],
];

const SAVED = [["theekshana", "kithmal"], ["theekshana", "hirushi"], ["ovini", "hirushi"], ["ovini", "malithi"]];
const WATCH = [["kithmal", "Carrot"], ["kithmal", "Potato"], ["hirushi", "Tomato"], ["malithi", "Onion"]];

// Transport: drivers who carry produce (they have no app account — farmers call / WhatsApp them)
const TRANSPORTERS = [
  { driver: "Sunil Rathnayake",   biz: "Rathnayake Transport",     mobile: "0771112233", type: "Lorry",              no: "CP LB-4521", cap: 3500, district: "Nuwara Eliya", rate: 95,  min: 3000, fridge: false, rating: 4.8, trips: 214 },
  { driver: "Ruwan Bandara",      biz: "Highland Cold Chain",      mobile: "0712223344", type: "Refrigerated truck", no: "UP LH-7720", cap: 5000, district: "Nuwara Eliya", rate: 160, min: 6000, fridge: true,  rating: 4.9, trips: 132 },
  { driver: "Nimal Senanayake",   biz: "Dambulla Fast Movers",     mobile: "0753334455", type: "Lorry",              no: "CP LC-3318", cap: 4000, district: "Matale",       rate: 90,  min: 2500, fridge: false, rating: 4.6, trips: 301 },
  { driver: "Kasun Jayawardena",  biz: null,                       mobile: "0704445566", type: "Mini truck",         no: "CP PY-2241", cap: 1500, district: "Matale",       rate: 70,  min: 1500, fridge: false, rating: 4.5, trips: 88 },
  { driver: "Pradeep Wickramasinghe", biz: "Wayamba Logistics",    mobile: "0775556677", type: "Large lorry",        no: "NW LK-9045", cap: 8000, district: "Kurunegala",   rate: 130, min: 5000, fridge: false, rating: 4.7, trips: 176 },
  { driver: "Chaminda Perera",    biz: null,                       mobile: "0716667788", type: "Three-wheeler",      no: "NW QA-5532", cap: 400,  district: "Kurunegala",   rate: 45,  min: 500,  fridge: false, rating: 4.4, trips: 512 },
  { driver: "Asanka Dissanayake", biz: "Kandy City Deliveries",    mobile: "0767778899", type: "Mini truck",         no: "CP PZ-8812", cap: 2000, district: "Kandy",        rate: 75,  min: 1800, fridge: false, rating: 4.6, trips: 143 },
  { driver: "Mohamed Rizwan",     biz: "Colombo Fresh Freight",    mobile: "0778889900", type: "Refrigerated truck", no: "WP LJ-6610", cap: 6000, district: "Colombo",      rate: 170, min: 7000, fridge: true,  rating: 4.8, trips: 95 },
];

// Bookings: [farmer, buyer of the order, vegetable, driver mobile, status, pickup in N days]
const TRANSPORT_BOOKINGS = [
  ["kithmal", "ovini",      "Cabbage", "0771112233", "Confirmed", 1],
  ["hirushi", "theekshana", "Tomato",  "0753334455", "Requested", 2],
];

// ── Helpers ──────────────────────────────────────────────────────────────────
const emailOf = (p) => `${p.first}.${p.last}@${MAIL}`.toLowerCase().replace(/\s+/g, "");
const dateDaysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const log = (...a) => console.log(...a);

async function api(base, method, url, body, token) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const res = await fetch(base + url, { method, headers, body: payload });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err = new Error(`${method} ${url} → ${res.status} ${json.error || ""}`);
    err.status = res.status; err.body = json; throw err;
  }
  return json;
}

async function ensureFarmer(f, hash) {
  const email = emailOf(f);
  const found = await pool.query("SELECT id FROM farmers WHERE email = $1", [email]);
  if (found.rows.length) {
    // make sure the demo account can always sign in (verified)
    await pool.query("UPDATE farmers SET email_verified = TRUE WHERE id = $1", [found.rows[0].id]);
    return { id: found.rows[0].id, email, created: false };
  }
  const nicTaken = await pool.query("SELECT 1 FROM farmers WHERE nic = $1", [f.nic]);
  if (nicTaken.rows.length) throw new Error(`NIC ${f.nic} is already used by another farmer — change it in the seed file.`);
  const r = await pool.query(
    `INSERT INTO farmers (first_name, last_name, nic, mobile, email, district, farm_name, land_size,
       farming_practice, surplus_capacity, password, email_verified, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, TRUE, NOW() - INTERVAL '30 days') RETURNING id`,
    [f.first, f.last, f.nic, f.mobile, email, f.district, f.farm, f.land, f.practice, f.surplus, hash]
  );
  return { id: r.rows[0].id, email, created: true };
}

async function ensureBuyer(b, hash) {
  const email = emailOf(b);
  const found = await pool.query("SELECT id FROM buyers WHERE email = $1", [email]);
  if (found.rows.length) {
    await pool.query("UPDATE buyers SET email_verified = TRUE WHERE id = $1", [found.rows[0].id]);
    return { id: found.rows[0].id, email, created: false };
  }
  const regTaken = await pool.query("SELECT 1 FROM buyers WHERE business_reg_no = $1", [b.bizReg]);
  if (regTaken.rows.length) throw new Error(`Business reg ${b.bizReg} is already used — change it in the seed file.`);
  const r = await pool.query(
    `INSERT INTO buyers (first_name, last_name, business_name, business_reg_no, business_type, mobile, email,
       district, volume_requirement, payment_method, password, email_verified, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, TRUE, NOW() - INTERVAL '25 days') RETURNING id`,
    [b.first, b.last, b.bizName, b.bizReg, b.bizType, b.mobile, email, b.district, b.volume, b.payment, hash]
  );
  return { id: r.rows[0].id, email, created: true };
}

async function login(role, email) {
  const r = await api(FARMER, "POST", `/api/auth/login/${role}`, { email, password: PASSWORD });
  return r.token;
}

// ── Main ─────────────────────────────────────────────────────────────────────
(async () => {
  log("🌱 FreshLanka demo data\n");

  // 0) Services must be up (the listings, orders and chats go through the real APIs)
  for (const [name, url] of [["farmer-service", FARMER], ["buyer-service", BUYER]]) {
    try { await fetch(url + "/health"); } catch {
      throw new Error(`${name} is not running at ${url}. Run start-backend.bat first, then try again.`);
    }
  }
  await pool.query("SELECT 1 FROM farmers LIMIT 1").catch(() => {
    throw new Error("Cannot reach the database. Is PostgreSQL running and are the DB_* values in farmer-service/.env right?");
  });

  const hash = await bcrypt.hash(PASSWORD, 10);
  const F = {}, B = {};

  // 1) Accounts (already verified so they can sign in straight away)
  log("1) Accounts");
  for (const f of FARMERS) {
    const r = await ensureFarmer(f, hash);
    F[f.key] = { ...f, ...r, token: await login("farmer", r.email), veg: {} };
    log(`   ${r.created ? "+ added  " : "= exists "} farmer  ${f.first} ${f.last}  <${r.email}>`);
  }
  for (const b of BUYERS) {
    const r = await ensureBuyer(b, hash);
    B[b.key] = { ...b, ...r, token: await login("buyer", r.email) };
    log(`   ${r.created ? "+ added  " : "= exists "} buyer   ${b.first} ${b.last}  <${r.email}>`);
  }

  // 2) Listings (through POST /api/vegetables, same as the Add Vegetable screen)
  log("2) Listings");
  for (const f of Object.values(F)) {
    for (const l of f.listings) {
      const ex = await pool.query(
        "SELECT id FROM vegetables WHERE farmer_id = $1 AND name = $2 AND is_active = TRUE ORDER BY id LIMIT 1", [f.id, l.name]);
      if (ex.rows.length) { f.veg[l.name] = ex.rows[0].id; log(`   = exists  ${l.name} (${f.first})`); continue; }
      const fd = new FormData();
      Object.entries({ name: l.name, category: l.category, price: String(l.price), quantity: String(l.qty),
        district: f.district, harvest_date: dateDaysAgo(l.daysAgo), description: l.desc }).forEach(([k, v]) => fd.append(k, v));
      const r = await api(FARMER, "POST", "/api/vegetables", fd, f.token);
      f.veg[l.name] = r.data.id;
      await pool.query(
        "UPDATE vegetables SET is_organic = $1, created_at = NOW() - ($2 || ' days')::interval, updated_at = NOW() WHERE id = $3",
        [l.organic, String(l.daysAgo), r.data.id]);
      log(`   + added   ${l.name}  Rs.${l.price}/kg  ${l.qty} kg  (${f.first})`);
    }
  }

  // 3) Orders (checkout → farmer confirms/delivers → buyer cancels), only once per buyer
  log("3) Orders");
  for (const b of Object.values(B)) {
    const has = await pool.query("SELECT COUNT(*)::int AS n FROM orders WHERE buyer_id = $1", [b.id]);
    if (has.rows[0].n > 0) { log(`   = ${b.first} already has ${has.rows[0].n} order(s) — skipped`); continue; }
    for (const [bk, fk, veg, kg, status, daysAgo, note] of ORDERS.filter((o) => o[0] === b.key)) {
      const f = F[fk];
      const r = await api(BUYER, "POST", "/orders/checkout", {
        items: [{ vegetable_id: f.veg[veg], quantity: kg }],
        delivery_address: b.address, contact_mobile: b.mobile, payment_method: "COD", ...(note ? { note } : {}),
      }, b.token);
      const orderId = r.data?.orders?.[0]?.id ?? r.data?.order_ids?.[0] ?? r.orders?.[0]?.id;
      const oid = orderId || (await pool.query(
        "SELECT id FROM orders WHERE buyer_id = $1 AND vegetable_id = $2 ORDER BY id DESC LIMIT 1", [b.id, f.veg[veg]])).rows[0].id;
      if (status === "Confirmed" || status === "Delivered")
        await api(FARMER, "PATCH", `/orders/${oid}/status`, { status: "Confirmed" }, f.token);
      if (status === "Delivered")
        await api(FARMER, "PATCH", `/orders/${oid}/status`, { status: "Delivered" }, f.token);
      if (status === "Cancelled")
        await api(BUYER, "PATCH", `/orders/${oid}/cancel`, undefined, b.token);
      // spread the orders over the last week so the history looks real
      const when = `${daysAgo} days`;
      await pool.query("UPDATE orders SET created_at = NOW() - $1::interval, updated_at = NOW() - $1::interval + INTERVAL '3 hours' WHERE id = $2", [when, oid]);
      await pool.query("UPDATE notifications SET created_at = NOW() - $1::interval + INTERVAL '1 hour' WHERE order_id = $2", [when, oid]);
      if (status === "Delivered") await pool.query("UPDATE orders SET payment_status = 'Paid', paid_at = NOW() - $1::interval + INTERVAL '1 day' WHERE id = $2 AND payment_method = 'COD'", [when, oid]);
      log(`   + #${oid}  ${b.first} → ${f.first}: ${veg} ${kg} kg  [${status}]`);
    }
  }

  // 4) Chats
  log("4) Chats");
  for (const [bk, fk, lines] of CHATS) {
    const b = B[bk], f = F[fk];
    const has = await pool.query(
      `SELECT COUNT(*)::int AS n FROM messages WHERE (sender_type='buyer' AND sender_id=$1 AND receiver_id=$2)
         OR (sender_type='farmer' AND sender_id=$2 AND receiver_id=$1)`, [b.id, f.id]);
    if (has.rows[0].n > 0) { log(`   = ${b.first} ↔ ${f.first} chat exists — skipped`); continue; }
    let minutes = lines.length * 7 + 60;
    for (const [who, text] of lines) {
      const r = who === "b"
        ? await api(BUYER, "POST", "/messages", { receiver_id: f.id, content: text }, b.token)
        : await api(FARMER, "POST", "/messages", { receiver_id: b.id, content: text }, f.token);
      if (r.data?.id) await pool.query("UPDATE messages SET created_at = NOW() - ($1 || ' minutes')::interval WHERE id = $2", [String(minutes), r.data.id]);
      minutes -= 7;
    }
    log(`   + ${b.first} ↔ ${f.first}: ${lines.length} messages`);
  }

  // 5) Saved farms + price watchlist
  log("5) Saved farms & watchlist");
  for (const [bk, fk] of SAVED) {
    const already = await pool.query("SELECT 1 FROM saved_farms WHERE buyer_id = $1 AND farmer_id = $2", [B[bk].id, F[fk].id]);
    if (already.rows.length) { log(`   = ${B[bk].first} already saved ${F[fk].farm}`); continue; }
    try { await api(BUYER, "POST", "/saved-farms", { farmer_id: F[fk].id }, B[bk].token); log(`   + ${B[bk].first} saved ${F[fk].farm}`); }
    catch (e) { if (e.status === 409) log(`   = ${B[bk].first} already saved ${F[fk].farm}`); else throw e; }
  }
  for (const [fk, veg] of WATCH) {
    const f = F[fk];
    const has = await pool.query("SELECT 1 FROM farmer_watchlist WHERE farmer_id = $1 AND vegetable = $2", [f.id, veg]);
    if (has.rows.length) { log(`   = ${f.first} already watches ${veg}`); continue; }
    try { await api(FARMER, "POST", "/api/watchlist", { vegetable: veg, district: f.district }, f.token); log(`   + ${f.first} watches ${veg} prices`); }
    catch (e) { log(`   ! watchlist ${veg} (${f.first}) skipped: ${e.message}`); }
  }

  // 6) Transport providers + sample bookings
  log("6) Transport");
  const hasTransport = await pool.query("SELECT to_regclass('public.transporters') AS t");
  if (!hasTransport.rows[0].t) {
    log("   ! transport tables not found — restart farmer-service (it creates them), then run this again");
  } else {
    for (const t of TRANSPORTERS) {
      const r = await pool.query(
        `INSERT INTO transporters (driver_name, business_name, mobile, vehicle_type, vehicle_number, capacity_kg, district,
           rate_per_km, min_charge, is_refrigerated, rating, trips_completed)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (mobile) DO NOTHING RETURNING id`,
        [t.driver, t.biz, t.mobile, t.type, t.no, t.cap, t.district, t.rate, t.min, t.fridge, t.rating, t.trips]);
      log(`   ${r.rows.length ? "+ added  " : "= exists "} ${t.type.padEnd(18)} ${t.driver} (${t.district})`);
    }
    for (const [fk, bk, veg, driverMobile, status, inDays] of TRANSPORT_BOOKINGS) {
      const f = F[fk], b = B[bk];
      const o = (await pool.query(
        `SELECT o.id, o.quantity, o.delivery_address, o.status FROM orders o JOIN vegetables v ON v.id = o.vegetable_id
         WHERE o.farmer_id = $1 AND o.buyer_id = $2 AND v.name = $3 ORDER BY o.id DESC LIMIT 1`, [f.id, b.id, veg])).rows[0];
      if (!o || !["Pending", "Confirmed"].includes(o.status)) { log(`   ! no open ${veg} order ${f.first} → ${b.first}, booking skipped`); continue; }
      const exists = await pool.query("SELECT 1 FROM transport_requests WHERE order_id = $1", [o.id]);
      if (exists.rows.length) { log(`   = booking for order #${o.id} exists`); continue; }
      const tId = (await pool.query("SELECT id FROM transporters WHERE mobile = $1", [driverMobile])).rows[0].id;
      const r = await api(FARMER, "POST", "/api/transport/requests", {
        transporterId: tId, orderId: o.id, pickupAddress: `${f.farm}, ${f.district}`, pickupDistrict: f.district,
        dropAddress: o.delivery_address, dropDistrict: b.district, loadKg: Number(o.quantity), produce: veg,
        pickupDate: dateDaysAgo(-inDays), note: "Please bring crates and a cover for the load.",
      }, f.token);
      if (status !== "Requested") await api(FARMER, "PATCH", `/api/transport/requests/${r.data.id}/status`, { status }, f.token);
      log(`   + booking #${r.data.id}: ${veg} ${f.district} → ${b.district}, ~${r.data.estDistanceKm} km, Rs.${r.data.estCost} [${status}]`);
    }
  }

  // ── Summary ──
  log("\n✅ Demo data ready. Sign in with password:  " + PASSWORD);
  log("   Farmers:");
  for (const f of Object.values(F)) log(`     ${(f.first + " " + f.last).padEnd(22)} ${f.email}`);
  log("   Buyers:");
  for (const b of Object.values(B)) log(`     ${(b.first + " " + b.last).padEnd(22)} ${b.email}`);
  await pool.end();
})().catch(async (err) => {
  console.error("\n❌ " + err.message);
  if (err.body) console.error("   Server said:", JSON.stringify(err.body));
  try { await pool.end(); } catch {}
  process.exit(1);
});
