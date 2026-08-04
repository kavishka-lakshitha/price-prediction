// controllers/freshnessAgentController.js
// Real DB data (harvest_date / created_at, listing age) is computed here in
// plain code — the LLM is only used afterwards to turn that into a concrete,
// bilingual action plan. Same "agent" pattern as sellingAgentController.js.

const { pool } = require('../utils/db');

// General shelf-life guideline (days from harvest before quality noticeably
// drops) for common Sri Lankan vegetables — typical ranges, not lab-measured.
const SHELF_LIFE_DAYS = {
  Cabbage: 10, Carrot: 14, Onion: 30, Potato: 21,
  Tomato: 6, Beans: 5, Leeks: 7, Beetroot: 14,
};
const DEFAULT_SHELF_LIFE = 7;

function daysSince(date) {
  if (!date) return null;
  const ms = Date.now() - new Date(date).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

async function getFreshnessAlertsForFarmer(farmerId) {
  const result = await pool.query(
    `SELECT id, name, price, quantity, harvest_date, created_at FROM vegetables WHERE farmer_id = $1`,
    [farmerId]
  );

  return result.rows
    .map(l => {
      const age = daysSince(l.harvest_date) ?? daysSince(l.created_at);
      if (age === null) return null;
      const shelfLife = SHELF_LIFE_DAYS[l.name] || DEFAULT_SHELF_LIFE;
      const ratio = age / shelfLife;
      if (ratio < 0.7) return null;
      return {
        vegetableId: l.id,
        vegetable: l.name,
        price: Number(l.price),
        quantity: Number(l.quantity),
        age,
        shelfLife,
        level: ratio >= 1 ? "critical" : "warning",
      };
    })
    .filter(Boolean)
    .sort((a, b) => (b.age / b.shelfLife) - (a.age / a.shelfLife));
}

module.exports = { getFreshnessAlertsForFarmer };