// F:\FreshLanka\Backend\farmer-service\controllers\vegetableController.js

const { pool } = require('../utils/db');
const fs       = require('fs');
const path     = require('path');


// =======================
// GET ALL VEGETABLES
// =======================
const getVegetables = async (req, res) => {
  try {
    const { farmer_id } = req.query;

    const result = farmer_id
      ? await pool.query(
          'SELECT * FROM vegetables WHERE farmer_id = $1 ORDER BY id DESC',
          [farmer_id]
        )
      : await pool.query('SELECT * FROM vegetables ORDER BY id DESC');

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Error fetching vegetables:', err);
    res.status(500).json({ success: false, error: 'Server error while fetching vegetables' });
  }
};


// =======================
// GET VEGETABLE BY ID
// =======================
const getVegetableById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM vegetables WHERE id = $1',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Vegetable not found' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Error fetching vegetable:', err);
    res.status(500).json({ success: false, error: 'Server error while fetching vegetable' });
  }
};


// =======================
// ADD NEW VEGETABLE
// =======================
const addVegetable = async (req, res) => {
  const {
    farmer_id,
    name,
    category,
    price,
    quantity,
    harvest_date,
    district,
    description,
  } = req.body;

  // ── Validation ──────────────────────────────────────────────────────────────
  if (!farmer_id || !name || !price || !quantity || !district) {
    if (req.files && req.files.length > 0) {
      req.files.forEach(f => fs.unlink(f.path, () => {}));
    }
    return res.status(400).json({
      success: false,
      error: 'farmer_id, name, price, quantity and district are required.',
    });
  }

  // ── Build photos array for JSONB ─────────────────────────────────────────────
  // KEY FIX: JSON.stringify() is required — raw JS array won't save to JSONB correctly
  const photosArray = (req.files && req.files.length > 0)
    ? req.files.map((file, index) => ({
        filename: file.filename,
        url:      '/uploads/' + file.filename,
        is_cover: index === 0,
      }))
    : [];

  try {
    const result = await pool.query(
      `INSERT INTO vegetables
         (farmer_id, name, category, price, quantity, harvest_date, district, description, photos)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        parseInt(farmer_id),
        name.trim(),
        category     || null,
        parseFloat(price),
        parseFloat(quantity),
        harvest_date || null,
        district.trim(),
        description  || null,
        JSON.stringify(photosArray),  // ✅ stringify for JSONB
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Vegetable listed successfully.',
      data:    result.rows[0],
    });

  } catch (err) {
    if (req.files && req.files.length > 0) {
      req.files.forEach(f => fs.unlink(f.path, () => {}));
    }
    console.error('Error adding vegetable:', err);
    return res.status(500).json({ success: false, error: 'Server error while adding vegetable' });
  }
};


// =======================
// UPDATE VEGETABLE
// =======================
const updateVegetable = async (req, res) => {
  const { id } = req.params;
  const {
    name,
    category,
    price,
    quantity,
    harvest_date,
    district,
    description,
  } = req.body;

  try {
    const result = await pool.query(
      `UPDATE vegetables
       SET name=$1, category=$2, price=$3, quantity=$4,
           harvest_date=$5, district=$6, description=$7
       WHERE id=$8
       RETURNING *`,
      [name, category, price, quantity, harvest_date, district, description, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Vegetable not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Error updating vegetable:', err);
    res.status(500).json({ success: false, error: 'Server error while updating vegetable' });
  }
};


// =======================
// DELETE VEGETABLE
// =======================
const deleteVegetable = async (req, res) => {
  const { id } = req.params;

  try {
    const existing = await pool.query(
      'SELECT photos FROM vegetables WHERE id = $1',
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Vegetable not found' });
    }

    // Delete image files from disk
    const photos = existing.rows[0].photos || [];
    photos.forEach(photo => {
      const filePath = path.join(__dirname, '../uploads', photo.filename);
      fs.unlink(filePath, () => {});
    });

    await pool.query('DELETE FROM vegetables WHERE id = $1', [id]);

    res.json({ success: true, message: 'Vegetable deleted successfully' });
  } catch (err) {
    console.error('Error deleting vegetable:', err);
    res.status(500).json({ success: false, error: 'Server error while deleting vegetable' });
  }
};


// =======================
// EXPORTS
// =======================
module.exports = {
  getVegetables,
  getVegetableById,
  addVegetable,
  updateVegetable,
  deleteVegetable,
};