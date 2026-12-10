// farmer-service/controllers/vegetableController.js
// Farmer listings: create, read, update, remove.
// Every write is checked twice: the app validates the form, and this file
// validates again with the shared rules (Backend/shared/validation.js).

const { pool } = require('../utils/db');
const fs   = require('fs');
const path = require('path');
const { rules, check, reject, str } = require('../../shared/validation');
const { checkFiles, saveListingImages, ensureImageTables } = require('../utils/imageStore');

// Photos are kept in memory by multer and saved in PostgreSQL — nothing to clean up on disk.
const removeUploaded = () => {};

// Validate the listing fields. `partial` = true for edits (only sent fields are checked).
function validateListing(body, partial) {
  const e = {};
  const has = (k) => body[k] !== undefined && body[k] !== null && body[k] !== '';
  const need = (k) => !partial || has(k);

  if (need('name')) check(e, 'name', has('name') && str(body.name).length >= 2 && str(body.name).length <= 60 && /^[A-Za-z඀-෿][A-Za-z඀-෿ ()'-]*$/.test(str(body.name)), 'Enter a vegetable name (2–60 letters).');
  if (has('category')) check(e, 'category', rules.category(body.category), 'Select a valid category.');
  if (need('price')) check(e, 'price', rules.price(body.price), 'Price must be between Rs 1 and Rs 100,000 per kg.');
  if (need('quantity')) {
    // An edit may set stock to 0 (sold out); a new listing needs stock
    const q = Number(body.quantity);
    const ok = partial ? Number.isFinite(q) && q >= 0 && q <= 100000 : rules.quantity(body.quantity);
    check(e, 'quantity', ok, partial ? 'Quantity must be between 0 and 100,000 kg.' : 'Quantity must be between 1 and 100,000 kg.');
  }
  if (has('harvest_date')) check(e, 'harvest_date', rules.harvestDate(body.harvest_date), 'Harvest date must be a real date within the last 60 days (YYYY-MM-DD).');
  if (need('district')) check(e, 'district', rules.district(body.district), 'Select a valid district.');
  if (has('description')) check(e, 'description', rules.text(500)(body.description), 'Description must be 500 characters or fewer.');
  return e;
}

// =======================
// GET /api/vegetables?farmer_id=  (public; used by the dashboard and My Listings)
// =======================
const getVegetables = async (req, res) => {
  try {
    const { farmer_id } = req.query;
    if (farmer_id !== undefined && !rules.id(farmer_id)) {
      return res.status(400).json({ success: false, error: 'Invalid farmer_id.' });
    }
    const result = farmer_id
      ? await pool.query(
          `SELECT v.*, (SELECT COUNT(*) FROM orders o WHERE o.vegetable_id = v.id AND o.status IN ('Pending','Confirmed'))::int AS open_orders
             FROM vegetables v WHERE v.farmer_id = $1 AND v.is_active ORDER BY v.id DESC`,
          [farmer_id]
        )
      : await pool.query('SELECT * FROM vegetables WHERE is_active ORDER BY id DESC LIMIT 500');
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Error fetching vegetables:', err);
    res.status(500).json({ success: false, error: 'Could not load listings.' });
  }
};

// =======================
// GET /api/vegetables/:id
// =======================
const getVegetableById = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM vegetables WHERE id = $1 AND is_active', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Listing not found.' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Error fetching vegetable:', err);
    res.status(500).json({ success: false, error: 'Could not load the listing.' });
  }
};

// =======================
// POST /api/vegetables   (multipart: fields + up to 5 photos)
// =======================
const addVegetable = async (req, res) => {
  const farmer_id = req.user.id; // owner comes from the verified token, not the body
  const errors = validateListing(req.body, false);
  if (Object.keys(errors).length) {
    removeUploaded(req);
    return reject(res, errors);
  }
  const { name, category, price, quantity, harvest_date, district, description } = req.body;

  try {
    checkFiles(req.files); // real JPG/PNG/WEBP only
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message, fields: { photos: err.message } });
  }

  // One transaction: the listing and its photos are saved together, or not at all.
  let client;
  try {
    await ensureImageTables();
    client = await pool.connect();
  } catch (err) {
    console.error('Error adding vegetable (database):', err.message);
    return res.status(500).json({ success: false, error: 'Could not save the listing. Please try again.' });
  }
  try {
    await client.query('BEGIN');
    const created = await client.query(
      `INSERT INTO vegetables
         (farmer_id, name, category, price, quantity, harvest_date, district, description, photos)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '[]'::jsonb)
       RETURNING id`,
      [
        farmer_id,
        str(name),
        str(category) || null,
        Number(price),
        Number(quantity),
        str(harvest_date) || null,
        str(district),
        str(description) || null,
      ]
    );
    const vegetableId = created.rows[0].id;
    const photosArray = await saveListingImages(client, vegetableId, req.files || []);
    const result = await client.query(
      'UPDATE vegetables SET photos = $1 WHERE id = $2 RETURNING *',
      [JSON.stringify(photosArray), vegetableId] // JSONB column needs a JSON string
    );
    await client.query('COMMIT');
    return res.status(201).json({ success: true, message: 'Vegetable listed successfully.', data: result.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error adding vegetable:', err);
    return res.status(500).json({ success: false, error: 'Could not save the listing. Please try again.' });
  } finally {
    client.release();
  }
};

// =======================
// PUT /api/vegetables/:id   (owner only; send only the fields that change)
// =======================
const updateVegetable = async (req, res) => {
  const allowed = ['name', 'category', 'price', 'quantity', 'harvest_date', 'district', 'description'];
  const body = Object.fromEntries(Object.entries(req.body || {}).filter(([k]) => allowed.includes(k)));
  if (!Object.keys(body).length) {
    return res.status(400).json({ success: false, error: 'Nothing to update.' });
  }
  const errors = validateListing(body, true);
  if (reject(res, errors)) return;

  try {
    // COALESCE keeps existing values for fields that were not sent;
    // the farmer_id condition means a farmer can only edit their own listing.
    const v = (k) => (body[k] === undefined || body[k] === '' ? null : (['price', 'quantity'].includes(k) ? Number(body[k]) : str(body[k])));
    const result = await pool.query(
      `UPDATE vegetables
          SET name=COALESCE($1, name), category=COALESCE($2, category), price=COALESCE($3, price),
              quantity=COALESCE($4, quantity), harvest_date=COALESCE($5, harvest_date),
              district=COALESCE($6, district), description=COALESCE($7, description), updated_at=NOW()
        WHERE id=$8 AND farmer_id=$9 AND is_active
        RETURNING *`,
      [v('name'), v('category'), v('price'), v('quantity'), v('harvest_date'), v('district'), v('description'), req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Listing not found for this farmer.' });
    }
    res.json({ success: true, message: 'Listing updated.', data: result.rows[0] });
  } catch (err) {
    console.error('Error updating vegetable:', err);
    res.status(500).json({ success: false, error: 'Could not update the listing.' });
  }
};

// =======================
// DELETE /api/vegetables/:id   (owner only)
// A listing with open orders cannot be removed. A listing that has any order
// history is hidden (soft delete) so buyers' and farmers' order records stay intact.
// =======================
const deleteVegetable = async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await pool.query(
      `SELECT v.photos,
              (SELECT COUNT(*) FROM orders o WHERE o.vegetable_id = v.id)::int AS orders,
              (SELECT COUNT(*) FROM orders o WHERE o.vegetable_id = v.id AND o.status IN ('Pending','Confirmed'))::int AS open_orders
         FROM vegetables v WHERE v.id = $1 AND v.farmer_id = $2 AND v.is_active`,
      [id, req.user.id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Listing not found for this farmer.' });
    }
    const row = existing.rows[0];
    if (row.open_orders > 0) {
      return res.status(409).json({
        success: false,
        error: `This listing has ${row.open_orders} open order(s). Deliver or cancel them before removing it.`,
      });
    }
    if (row.orders > 0) {
      await pool.query('UPDATE vegetables SET is_active = FALSE, quantity = 0, updated_at = NOW() WHERE id = $1', [id]);
      return res.json({ success: true, message: 'Listing removed. Its order history is kept.' });
    }
    // Photos in listing_images are removed with the listing (ON DELETE CASCADE).
    // Only very old photos still saved as files in uploads/ need removing by hand.
    (row.photos || []).forEach((photo) => {
      if (photo?.filename && String(photo.url || '').startsWith('/uploads/')) {
        fs.unlink(path.join(__dirname, '../uploads', path.basename(photo.filename)), () => {});
      }
    });
    await pool.query('DELETE FROM vegetables WHERE id = $1 AND farmer_id = $2', [id, req.user.id]);
    res.json({ success: true, message: 'Listing deleted.' });
  } catch (err) {
    console.error('Error deleting vegetable:', err);
    res.status(500).json({ success: false, error: 'Could not delete the listing.' });
  }
};

module.exports = { getVegetables, getVegetableById, addVegetable, updateVegetable, deleteVegetable };
