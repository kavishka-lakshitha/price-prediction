const { pool } = require('../utils/db');

const { rules, str } = require('../../shared/validation');

const SORTS = {
  newest: 'v.id DESC',
  price_asc: 'v.price ASC, v.id DESC',
  price_desc: 'v.price DESC, v.id DESC',
  quantity: 'v.quantity DESC, v.id DESC',
};

// GET /listings/vegetables?q=&category=&district=&sort=&min_price=&max_price=&limit=
// Only active listings with stock are shown to buyers.
const getVegetables = async (req, res) => {
  const { q, category, district, sort = 'newest', min_price, max_price } = req.query;
  if (sort && !SORTS[sort]) return res.status(400).json({ success: false, error: `sort must be one of: ${Object.keys(SORTS).join(', ')}` });
  if (district && !rules.district(district)) return res.status(400).json({ success: false, error: 'Unknown district.' });
  if ((min_price && !rules.price(min_price)) || (max_price && !rules.price(max_price))) {
    return res.status(400).json({ success: false, error: 'Price filters must be positive numbers.' });
  }
  if (q && str(q).length > 60) return res.status(400).json({ success: false, error: 'Search text is too long.' });
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 500);

  const where = ['v.is_active', 'v.quantity > 0'];
  const params = [];
  const add = (sql, val) => { params.push(val); where.push(sql.replace('?', `$${params.length}`)); };
  if (q) add('(v.name ILIKE ? OR f.farm_name ILIKE $' + (params.length + 1) + ')', `%${str(q)}%`);
  if (category) add('v.category = ?', str(category));
  if (district) add('v.district = ?', str(district));
  if (min_price) add('v.price >= ?', Number(min_price));
  if (max_price) add('v.price <= ?', Number(max_price));
  params.push(limit);
  try {
    const result = await pool.query(
      `SELECT v.id, v.name, v.category, v.price AS price_per_kg, v.quantity AS available_kg,
              v.harvest_date, v.district AS farmer_district, v.description, v.photos, v.is_organic,
              f.id AS farmer_id, f.first_name || ' ' || f.last_name AS farmer, f.farm_name, f.district
         FROM vegetables v JOIN farmers f ON v.farmer_id = f.id
        WHERE ${where.join(' AND ')}
        ORDER BY ${SORTS[sort]}
        LIMIT $${params.length}`,
      params
    );
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getVegetables error:', err);
    return res.status(500).json({ success: false, error: 'Could not load vegetables.' });
  }
};

const getVegetableById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT v.*, f.first_name || \' \' || f.last_name AS farmer, f.farm_name, f.district AS farmer_home_district ' +
      'FROM vegetables v LEFT JOIN farmers f ON v.farmer_id = f.id ' +
      'WHERE v.id = $1 AND v.is_active',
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
      'WHERE v.id = $1 AND v.is_active',
      [id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ success: false, error: 'This vegetable is no longer listed.' });
    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('getVegetableDetail error:', err);
    return res.status(500).json({ success: false, error: 'Server error' });
  }
};
module.exports = { getVegetables, getVegetableById, getVegetableDetail };