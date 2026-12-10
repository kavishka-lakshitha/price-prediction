// tests/run_db_storage_tests.js — checks that photos and the cart are stored in PostgreSQL.
// Needs: farmer-service (:5002) + buyer-service (:5003) running, and the demo data
// (seed-demo-data.bat). Run:  node Backend/tests/run_db_storage_tests.js
const fs = require("fs");
const path = require("path");

const F = process.env.FARMER_URL || "http://localhost:5002";
const B = process.env.BUYER_URL || "http://localhost:5003";
const PASS = "Fresh1234";
const UPLOADS = path.join(__dirname, "../farmer-service/uploads");

const PNG = Buffer.from("89504E470D0A1A0A0000000D4948445200000001000000010806000000" +
  "1F15C4890000000D49444154789C6360000002000154A24F5D0000000049454E44AE426082", "hex");
// Smallest valid JPEG header + data (FF D8 FF ... FF D9)
const JPG = Buffer.from("FFD8FFE000104A46494600010100000100010000FFDB004300" + "08".repeat(64) +
  "FFC0000B080001000101011100FFC4001400010000000000000000000000000000000AFFC40014100100000000000000000000000000000000FFDA0008010100003F00D2CF20FFD9", "hex");

let passed = 0, failed = 0;
const ok = (id, name, cond, info = "") => {
  if (cond) passed++; else failed++;
  console.log(`${cond ? "PASS" : "FAIL"} ${id} ${name}${info ? "  " + info : ""}`);
};
async function api(method, url, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload = form;
  if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const res = await fetch(url, { method, headers, body: payload });
  const buf = Buffer.from(await res.arrayBuffer());
  let json = null;
  try { json = JSON.parse(buf.toString("utf8")); } catch {}
  return { status: res.status, json, buf, type: res.headers.get("content-type") || "" };
}
const login = async (role, email) => (await api("POST", `${F}/api/auth/login/${role}`, { body: { email, password: PASS } })).json?.token;
const countUploads = () => (fs.existsSync(UPLOADS) ? fs.readdirSync(UPLOADS).length : 0);
function form(fields, files = []) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v)));
  files.forEach((f) => fd.append("photos", new Blob([f.data], { type: f.type }), f.name));
  return fd;
}

(async () => {
  const farmer = await login("farmer", "kithmal.tharinda@demo.freshlanka.lk");
  const buyer = await login("buyer", "theekshana.dunalajana@demo.freshlanka.lk");
  const buyer2 = await login("buyer", "ovini.galathure@demo.freshlanka.lk");
  if (!farmer || !buyer || !buyer2) { console.log("Demo accounts missing — run seed-demo-data.bat first."); process.exit(1); }

  // ── Photos ──────────────────────────────────────────────────────────────
  const before = countUploads();
  const fields = { name: "Carrot", category: "Root Vegetables", price: 250, quantity: 40, district: "Kandy", harvest_date: new Date().toISOString().slice(0, 10) };
  let r = await api("POST", `${F}/api/vegetables`, { token: farmer, form: form(fields, [{ data: PNG, type: "image/png", name: "a.png" }, { data: JPG, type: "image/jpeg", name: "b.jpg" }]) });
  const listing = r.json?.data;
  const photos = listing?.photos || [];
  ok("DB-01", "listing with 2 photos is created", r.status === 201 && photos.length === 2, `HTTP ${r.status}`);
  ok("DB-02", "photo URLs point to the database (/api/images/:id)", photos.every((p) => /^\/api\/images\/\d+$/.test(p.url) && p.storage === "database"), JSON.stringify(photos.map((p) => p.url)));
  ok("DB-03", "first photo is the cover", photos[0]?.is_cover === true && photos[1]?.is_cover === false);
  ok("DB-04", "no file was written to uploads/", countUploads() === before, `${before} → ${countUploads()}`);

  r = await api("GET", `${F}${photos[0]?.url}`);
  ok("DB-05", "PNG is served from the database byte-for-byte", r.status === 200 && r.type.startsWith("image/png") && r.buf.equals(PNG), `HTTP ${r.status} ${r.type}`);
  r = await api("GET", `${F}${photos[1]?.url}`);
  ok("DB-06", "JPEG is served with the right type", r.status === 200 && r.type.startsWith("image/jpeg") && r.buf.equals(JPG), `HTTP ${r.status} ${r.type}`);

  r = await api("POST", `${F}/api/vegetables`, { token: farmer, form: form(fields, [{ data: Buffer.from("not really an image, just text....."), type: "image/png", name: "fake.png" }]) });
  ok("DB-07", "a text file renamed to .png is rejected", r.status === 400, `HTTP ${r.status} – ${r.json?.error}`);
  r = await api("GET", `${F}/api/images/999999`);
  ok("DB-08", "unknown image id → 404 JSON", r.status === 404 && r.json?.success === false);
  r = await api("GET", `${F}/api/images/1;DROP`);
  ok("DB-09", "bad image id → 400", r.status === 400);

  // ── Cart ────────────────────────────────────────────────────────────────
  const all = (await api("GET", `${F}/api/vegetables`)).json?.data || [];
  const ids = all.map((v) => v.id || v.vegetable_id).filter(Boolean);
  const [a, b] = [listing.id, ids.find((id) => id !== listing.id)];

  await api("PUT", `${B}/cart`, { token: buyer, body: { items: [] } });
  r = await api("GET", `${B}/cart`, { token: buyer });
  ok("DB-10", "empty cart loads from the database", r.status === 200 && Array.isArray(r.json?.data) && r.json.data.length === 0, `HTTP ${r.status}`);

  r = await api("PUT", `${B}/cart`, { token: buyer, body: { items: [{ vegetable_id: a, quantity: 2.5 }, { vegetable_id: b, quantity: 1 }] } });
  const cart = r.json?.data || [];
  ok("DB-11", "cart saved: 2 items with name, price, stock, farm", r.status === 200 && cart.length === 2 && cart.every((i) => i.name && i.price > 0 && i.available >= 0 && i.farm_name), `HTTP ${r.status}`);
  ok("DB-12", "cart keeps the order the buyer added items", cart[0]?.vegetable_id === a && cart[1]?.vegetable_id === b);
  ok("DB-13", "cart item shows the listing photo from the database", cart[0]?.photo === photos[0]?.url, String(cart[0]?.photo));

  r = await api("GET", `${B}/cart`, { token: buyer }); // e.g. the same buyer on another phone
  ok("DB-14", "same cart is returned on the next load (not phone-only)", r.json?.data?.length === 2 && Number(r.json.data[0].quantity) === 2.5);
  r = await api("GET", `${B}/cart`, { token: buyer2 });
  ok("DB-15", "another buyer cannot see this cart", r.status === 200 && !(r.json?.data || []).some((i) => i.vegetable_id === a));

  r = await api("PUT", `${B}/cart`, { token: buyer, body: { items: [{ vegetable_id: b, quantity: 3 }, { vegetable_id: a, quantity: 2.5 }] } });
  ok("DB-16", "changing a quantity keeps the item's place", r.json?.data?.[0]?.vegetable_id === a && Number(r.json?.data?.[1]?.quantity) === 3);

  r = await api("PUT", `${B}/cart`, { token: buyer, body: { items: [{ vegetable_id: a, quantity: 0 }] } });
  ok("DB-17", "quantity 0 is rejected", r.status === 400);
  r = await api("PUT", `${B}/cart`, { token: buyer, body: { items: Array.from({ length: 21 }, (_, i) => ({ vegetable_id: i + 1, quantity: 1 })) } });
  ok("DB-18", "more than 20 items is rejected", r.status === 400);
  r = await api("PUT", `${B}/cart`, { token: buyer, body: { items: [{ vegetable_id: "abc", quantity: 1 }] } });
  ok("DB-19", "invalid vegetable_id is rejected", r.status === 400);
  r = await api("GET", `${B}/cart`);
  ok("DB-20", "cart needs a buyer token", r.status === 401);
  r = await api("GET", `${B}/cart`, { token: farmer });
  ok("DB-21", "a farmer token cannot open a buyer cart", r.status === 403 || r.status === 401, `HTTP ${r.status}`);
  r = await api("PUT", `${B}/cart`, { token: buyer, body: { items: [{ vegetable_id: a, quantity: 1 }, { vegetable_id: 99999999, quantity: 1 }] } });
  ok("DB-22", "a listing that does not exist is dropped", r.status === 200 && r.json?.data?.length === 1);

  // ── Deleting a listing removes its photos and cart rows ─────────────────
  r = await api("DELETE", `${F}/api/vegetables/${a}`, { token: farmer });
  ok("DB-23", "listing with no orders is deleted", r.status === 200, `HTTP ${r.status}`);
  r = await api("GET", `${F}${photos[0]?.url}`);
  ok("DB-24", "its photos are deleted from the database too", r.status === 404, `HTTP ${r.status}`);
  r = await api("GET", `${B}/cart`, { token: buyer });
  ok("DB-25", "and it disappears from carts", r.status === 200 && !(r.json?.data || []).some((i) => i.vegetable_id === a));
  await api("PUT", `${B}/cart`, { token: buyer, body: { items: [] } });

  console.log(`\n${passed}/${passed + failed} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
