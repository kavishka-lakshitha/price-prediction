// controllers/matchController.js
// "Simple Buyer Matching" — a buyer states what they need (vegetable, quantity,
// district) and we match it against real farmer listings in the `vegetables`
// table. Same-district matches are ranked first, then by price (cheapest
// first), then by how well the listed quantity covers what's needed.

const { pool } = require("../utils/db");
const { rules } = require("../../shared/validation");

// GET /match?vegetable=Carrot&quantity=50&district=Colombo
const findMatches = async (req, res) => {
  const vegetable = String(req.query.vegetable || "").trim();
  const district = String(req.query.district || "").trim();
  const rawQty = req.query.quantity;
  const quantity = rawQty === undefined || rawQty === "" ? 0 : Number(rawQty);

  if (vegetable.length < 2 || vegetable.length > 60) {
    return res.status(400).json({ success: false, error: "Enter the vegetable you need (2–60 characters)." });
  }
  if (!Number.isFinite(quantity) || quantity < 0 || quantity > 100000) {
    return res.status(400).json({ success: false, error: "Quantity must be between 0 and 100,000 kg." });
  }
  if (district && !rules.district(district)) {
    return res.status(400).json({ success: false, error: "Unknown district." });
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
         AND v.is_active AND v.quantity > 0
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
