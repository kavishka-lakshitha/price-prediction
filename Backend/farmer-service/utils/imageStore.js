// utils/imageStore.js — vegetable photos are stored IN PostgreSQL (table listing_images, BYTEA).
//
//   saveListingImages(client, vegetableId, files) → inserts the uploaded photos, returns the
//                                                    photos JSON for vegetables.photos
//   ensureImageTables()                            → applies migration 010 (safe every start-up)
//   migrateLegacyUploads()                         → copies photos that older versions saved in
//                                                    uploads/ into the database (files are kept)
//
// The app shows a photo with  FARMER_URL + photo.url , and photo.url is now  /api/images/<id>,
// so no app change was needed.
const fs = require("fs");
const path = require("path");
const { pool } = require("./db");

const UPLOAD_DIR = path.join(__dirname, "../uploads");
const MIGRATION = path.join(__dirname, "../../migrations/010_images_and_cart_in_db.sql");

// Decide the real type from the file's first bytes (a renamed .exe is rejected).
function detectImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

const imageUrl = (id) => `/api/images/${id}`;

/** Throws an error with status 400 when a file is not a real image. */
function checkFiles(files = []) {
  for (const f of files) {
    if (!detectImageType(f.buffer)) {
      const err = new Error(`"${f.originalname || "photo"}" is not a real JPG, PNG or WEBP image.`);
      err.status = 400;
      throw err;
    }
  }
}

async function saveListingImages(client, vegetableId, files = [], startPosition = 0) {
  const photos = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const mime = detectImageType(f.buffer);
    const r = await client.query(
      `INSERT INTO listing_images (vegetable_id, mime_type, data, size_bytes, position, original_name)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [vegetableId, mime, f.buffer, f.buffer.length, startPosition + i, String(f.originalname || "").slice(0, 255) || null]
    );
    const id = r.rows[0].id;
    photos.push({ id, url: imageUrl(id), is_cover: startPosition + i === 0, storage: "database" });
  }
  return photos;
}

let ready = null;
function ensureImageTables() {
  if (!ready) {
    ready = pool
      .query(fs.readFileSync(MIGRATION, "utf8"))
      .then(() => true)
      .catch((err) => {
        ready = null; // try again on the next request (e.g. PostgreSQL was still starting)
        console.error("⚠️  Could not apply migration 010 (images + cart):", err.message);
        return false;
      });
  }
  return ready;
}

// Photos saved by older versions as files in uploads/ → copy into listing_images and point
// the listing at /api/images/<id>. The original files are NOT deleted.
async function migrateLegacyUploads() {
  if (!(await ensureImageTables())) return { moved: 0, missing: 0 };
  const rows = await pool.query(
    `SELECT id, photos FROM vegetables
      WHERE jsonb_typeof(photos) = 'array'
        AND EXISTS (SELECT 1 FROM jsonb_array_elements(photos) p WHERE p->>'url' LIKE '/uploads/%')`
  );
  let moved = 0;
  let missing = 0;
  for (const row of rows.rows) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const next = [];
      for (let i = 0; i < row.photos.length; i++) {
        const p = row.photos[i];
        const url = p && p.url;
        if (!url || !url.startsWith("/uploads/")) { next.push(p); continue; }
        const file = path.join(UPLOAD_DIR, path.basename(url));
        let buf = null;
        try { buf = fs.readFileSync(file); } catch { /* file not on this PC */ }
        const mime = detectImageType(buf);
        if (!buf || !mime || buf.length > 5 * 1024 * 1024) { missing++; next.push(p); continue; }
        const r = await client.query(
          `INSERT INTO listing_images (vegetable_id, mime_type, data, size_bytes, position, original_name)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [row.id, mime, buf, buf.length, Math.min(i, 9), path.basename(url)]
        );
        next.push({ id: r.rows[0].id, url: imageUrl(r.rows[0].id), is_cover: i === 0, storage: "database" });
        moved++;
      }
      await client.query("UPDATE vegetables SET photos = $1 WHERE id = $2", [JSON.stringify(next), row.id]);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      console.error(`⚠️  Could not move photos of listing ${row.id} into the database:`, err.message);
    } finally {
      client.release();
    }
  }
  if (moved || missing) {
    console.log(`🖼️  Photos moved from uploads/ into PostgreSQL: ${moved}` + (missing ? ` (${missing} file(s) not found — left as they were)` : ""));
  }
  return { moved, missing };
}

module.exports = { detectImageType, checkFiles, saveListingImages, ensureImageTables, migrateLegacyUploads, imageUrl };
