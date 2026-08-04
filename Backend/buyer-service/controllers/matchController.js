// controllers/matchController.js
// "Simple Buyer Matching" — a buyer states what they need (vegetable, quantity,
// district) and we match it against real farmer listings in the `vegetables`
// table. Same-district matches are ranked first, then by price (cheapest
// first), then by how well the listed quantity covers what's needed.

const { pool } = require("../utils/db");

// GET /match?vegetable=Carrot&quantity=50&district=Colombo
const findMatches = async (req, res) => {
  const { vegetable, district } = req.query;
  const quantity = parseFloat(req.query.quantity) || 0;

  if (!vegetable) {
    return res.status(400).json({ success: false, error: "vegetable is required" });
  }

  try {
    const result = await pool.query(
      `SELECT v.id AS vegetable_id, v.name, v.price, v.quantity, v.district AS listing_district,
              v.harvest_date, v.photos,
              f.id AS farmer_id, f.first_name, f.last_name, f.farm_name,
              f.district AS farmer_district, f.mobile, f.farming_practice
       FROM vegetables v
       JOIN farmers f ON v.farmer_id = f.id
       WHERE LOWER(v.name) = LOWER($1)
         AND v.quantity >= $2
       ORDER BY
         CASE WHEN LOWER(v.district) = LOWER($3) THEN 0 ELSE 1 END,
         v.price ASC
       LIMIT 20`,
      [vegetable, quantity, district || ""]
    );

    const matches = result.rows.map(r => ({
      vegetableId: r.vegetable_id,
      vegetable: r.name,
      pricePerKg: Number(r.price),
      availableKg: Number(r.quantity),
      district: r.listing_district,
      harvestDate: r.harvest_date,
      sameDistrict: district ? r.listing_district?.toLowerCase() === district.toLowerCase() : null,
      farmer: {
        id: r.farmer_id,
        name: `${r.first_name} ${r.last_name}`,
        farmName: r.farm_name,
        district: r.farmer_district,
        mobile: r.mobile,
        practice: r.farming_practice,
      },
      estimatedTotal: quantity ? Math.round(Number(r.price) * quantity) : null,
    }));

    res.json({ success: true, data: matches, count: matches.length });
  } catch (err) {
    console.error("findMatches error:", err.message);
    res.status(500).json({ success: false, error: "Could not search for matches right now." });
  }
};

module.exports = { findMatches };
