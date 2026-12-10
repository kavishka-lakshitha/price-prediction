// GET /api/images/:id — sends a vegetable photo straight from PostgreSQL (listing_images).
// Public, like the listings themselves. A photo never changes once saved (a new photo gets
// a new id), so phones may cache it for a long time.
const express = require("express");
const router = express.Router();
const { pool } = require("../utils/db");
const { ensureImageTables } = require("../utils/imageStore");

router.get("/:id", async (req, res) => {
  const id = String(req.params.id || "");
  if (!/^\d{1,9}$/.test(id)) return res.status(400).json({ success: false, error: "Invalid image id." });
  try {
    await ensureImageTables();
    const r = await pool.query("SELECT mime_type, data, size_bytes FROM listing_images WHERE id = $1", [id]);
    if (!r.rows.length) return res.status(404).json({ success: false, error: "Image not found." });
    const etag = `"img-${id}"`;
    res.set({ "Cache-Control": "public, max-age=31536000, immutable", ETag: etag });
    if (req.headers["if-none-match"] === etag) return res.status(304).end();
    res.type(r.rows[0].mime_type).set("Content-Length", String(r.rows[0].size_bytes)).send(r.rows[0].data);
  } catch (err) {
    console.error("image read error:", err.message);
    res.status(500).json({ success: false, error: "Could not load the image." });
  }
});

module.exports = router;
