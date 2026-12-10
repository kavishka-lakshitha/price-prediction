// controllers/cartController.js — the buyer's shopping cart, stored in PostgreSQL (cart_items).
//   GET /cart  → the signed-in buyer's cart, with today's price and stock from the database
//   PUT /cart  → { items: [{ vegetable_id, quantity }] } replaces the whole cart (max 20 items)
// The app keeps no cart of its own on the phone; it reads and writes this table.
const fs = require("fs");
const path = require("path");
const { pool } = require("../utils/db");

const MAX_ITEMS = 20;
const MIGRATION = path.join(__dirname, "../../migrations/010_images_and_cart_in_db.sql");

let ready = null;
function ensureTables() {
  if (!ready) {
    ready = pool.query(fs.readFileSync(MIGRATION, "utf8")).catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function loadCart(db, buyerId) {
  const r = await db.query(
    `SELECT c.vegetable_id, c.quantity::float AS quantity, c.updated_at,
            v.name, v.price::float AS price,
            CASE WHEN v.is_active THEN v.quantity::float ELSE 0 END AS available,
            v.farmer_id, v.district, v.photos,
            COALESCE(NULLIF(f.farm_name, ''), f.first_name || ' ' || f.last_name) AS farm_name
       FROM cart_items c
       JOIN vegetables v ON v.id = c.vegetable_id
       JOIN farmers f ON f.id = v.farmer_id
      WHERE c.buyer_id = $1
      ORDER BY c.added_at, c.vegetable_id`,
    [buyerId]
  );
  return r.rows.map(({ photos, updated_at, ...row }) => ({
    ...row,
    photo: Array.isArray(photos) && photos[0]?.url ? photos[0].url : null, // e.g. /api/images/12 (farmer-service)
  }));
}

async function getCart(req, res) {
  try {
    await ensureTables();
    res.json({ success: true, data: await loadCart(pool, req.user.id) });
  } catch (err) {
    console.error("getCart error:", err.message);
    res.status(500).json({ success: false, error: "Could not load your cart." });
  }
}

async function replaceCart(req, res) {
  const items = req.body?.items;
  if (!Array.isArray(items)) return res.status(400).json({ success: false, error: "items must be a list." });
  if (items.length > MAX_ITEMS) return res.status(400).json({ success: false, error: `Your cart can hold up to ${MAX_ITEMS} items.` });

  const clean = new Map(); // vegetable_id → quantity (a repeated id keeps the last quantity)
  for (const it of items) {
    const id = String(it?.vegetable_id ?? "");
    const qty = Math.round(Number(it?.quantity) * 100) / 100;
    if (!/^\d{1,9}$/.test(id)) return res.status(400).json({ success: false, error: "Each item needs a valid vegetable_id." });
    if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) return res.status(400).json({ success: false, error: "Each quantity must be between 0.01 and 100,000 kg." });
    clean.set(Number(id), qty);
  }

  let client;
  try {
    await ensureTables();
    client = await pool.connect();
  } catch (err) {
    console.error("replaceCart error:", err.message);
    return res.status(500).json({ success: false, error: "Could not save your cart." });
  }
  try {
    await client.query("BEGIN");
    const ids = [...clean.keys()];
    // Only real, active listings can be in a cart; others are dropped quietly.
    const active = new Set(ids.length
      ? (await client.query("SELECT id FROM vegetables WHERE id = ANY($1::int[]) AND is_active", [ids])).rows.map((r) => r.id)
      : []);
    const keep = ids.filter((id) => active.has(id)); // in the order the app sent them
    await client.query("DELETE FROM cart_items WHERE buyer_id = $1 AND NOT (vegetable_id = ANY($2::int[]))", [req.user.id, keep]);
    for (const id of keep) {
      // Items already in the cart keep their place (added_at); new ones go to the end.
      await client.query(
        `INSERT INTO cart_items (buyer_id, vegetable_id, quantity, added_at) VALUES ($1, $2, $3, clock_timestamp())
         ON CONFLICT (buyer_id, vegetable_id) DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = NOW()`,
        [req.user.id, id, clean.get(id)]
      );
    }
    await client.query("COMMIT");
    res.json({ success: true, data: await loadCart(pool, req.user.id) });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("replaceCart error:", err.message);
    res.status(500).json({ success: false, error: "Could not save your cart." });
  } finally {
    client.release();
  }
}

module.exports = { getCart, replaceCart, ensureTables };
