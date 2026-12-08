// controllers/savedFarmsController.js
const { pool } = require("../utils/db");

// GET /saved-farms/buyer/:id
async function getSavedFarms(req, res) {
  try {
    const buyerId = req.params.id;
    if (parseInt(buyerId) !== req.user.id) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }
    const result = await pool.query(
      `SELECT sf.id, sf.created_at,
              f.id AS farmer_id, f.first_name, f.last_name,
              f.farm_name, f.district, f.mobile, f.email,
              f.farming_practice, f.land_size,
              COUNT(v.id)::int AS active_listings
       FROM saved_farms sf
       JOIN farmers f ON sf.farmer_id = f.id
       LEFT JOIN vegetables v ON v.farmer_id = f.id AND v.is_active AND v.quantity > 0
       WHERE sf.buyer_id = $1
       GROUP BY sf.id, f.id
       ORDER BY sf.created_at DESC`,
      [buyerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("getSavedFarms error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

// POST /saved-farms  { farmer_id }
async function saveFarm(req, res) {
  try {
    const { farmer_id } = req.body;
    const buyerId = req.user.id;
    if (!/^\d{1,9}$/.test(String(farmer_id || ""))) return res.status(400).json({ success: false, error: "A valid farmer_id is required." });
    const exists = await pool.query("SELECT 1 FROM farmers WHERE id = $1", [farmer_id]);
    if (!exists.rows.length) return res.status(404).json({ success: false, error: "Farmer not found." });
    await pool.query(
      `INSERT INTO saved_farms (buyer_id, farmer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [buyerId, farmer_id]
    );
    res.status(201).json({ success: true, message: "Farm saved" });
  } catch (err) {
    console.error("saveFarm error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

// DELETE /saved-farms/:farmer_id
async function unsaveFarm(req, res) {
  try {
    const farmerId = req.params.farmer_id;
    const buyerId  = req.user.id;
    await pool.query(`DELETE FROM saved_farms WHERE buyer_id = $1 AND farmer_id = $2`, [buyerId, farmerId]);
    res.json({ success: true, message: "Farm removed" });
  } catch (err) {
    console.error("unsaveFarm error:", err.message);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
}

module.exports = { getSavedFarms, saveFarm, unsaveFarm };
