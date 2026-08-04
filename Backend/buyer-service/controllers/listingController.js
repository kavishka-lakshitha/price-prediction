const { pool } = require('../utils/db');

const getVegetables = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT v.id, v.name, v.category, v.price AS price_per_kg, v.quantity AS available_kg, ' +
      'v.harvest_date, v.district AS farmer_district, v.description, v.photos, ' +
      'f.id AS farmer_id, f.first_name || \' \' || f.last_name AS farmer, f.farm_name, f.district ' +
      'FROM vegetables v LEFT JOIN farmers f ON v.farmer_id = f.id ' +
      'ORDER BY v.id DESC'
    );
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getVegetables error:', err);
    return res.status(500).json({ success: false, error: 'Server error fetching vegetables' });
  }
};

const getVegetableById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT v.*, f.first_name || \' \' || f.last_name AS farmer, f.farm_name, f.district AS farmer_home_district ' +
      'FROM vegetables v LEFT JOIN farmers f ON v.farmer_id = f.id ' +
      'WHERE v.id = $1',
      [id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ success: false, error: 'Not found' });
    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};
// GET /listings/vegetables/:id  — full detail with farmer info
const getVegetableDetail = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT v.id, v.name, v.category, v.price AS price_per_kg, v.quantity AS available_kg, ' +
      'v.harvest_date, v.district AS farmer_district, v.description, v.photos, v.is_organic, ' +
      'f.id AS farmer_id, f.first_name || \' \' || f.last_name AS farmer_name, ' +
      'f.farm_name, f.district AS farmer_home_district, f.mobile AS farmer_mobile ' +
      'FROM vegetables v LEFT JOIN farmers f ON v.farmer_id = f.id ' +
      'WHERE v.id = $1',
      [id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ success: false, error: 'Vegetable not found' });
    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('getVegetableDetail error:', err);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};
module.exports = { getVegetables, getVegetableById, getVegetableDetail };