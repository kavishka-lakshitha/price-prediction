// controllers/sellingAgentController.js
// The "verdict" (SELL_NOW / WAIT / FIND_BUYER) is always computed here in
// plain code from real data — days the listing has been up (real DB
// timestamp), price trend (real ML prediction), and demand (real listing
// counts). The LLM is only ever used afterwards to explain the verdict in
// plain bilingual language — it never decides the verdict itself.

const { pool } = require('../utils/db');
const { predictOne, getMeta } = require('./predictionController');

const STALE_DAYS = 3; // a listing sitting this long without being renewed is "stale"

function daysSince(date) {
  if (!date) return 0;
  const ms = Date.now() - new Date(date).getTime();
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

function computeVerdict({ daysListed, trend, demand }) {
  const isStale = daysListed >= STALE_DAYS;

  if (isStale && (trend === "down" || demand === "Low")) {
    return {
      verdict: "SELL_NOW",
      waitDays: null,
      reason: `Listed ${daysListed} day(s), and ${trend === "down" ? "price is trending down" : "demand is low"} — selling now avoids losing more value.`,
    };
  }
  if (isStale) {
    return {
      verdict: "FIND_BUYER",
      waitDays: null,
      reason: `Listed ${daysListed} day(s) with no obvious price problem — the issue is likely visibility. Try Buyer Matching or lowering the price ~5% to attract interest.`,
    };
  }
  if (trend === "up" && demand !== "Low") {
    return {
      verdict: "WAIT",
      // The ML model gives a single-point prediction, not a multi-day forecast,
      // so this is a recommended check-in window (re-run the prediction then),
      // not a guaranteed number of days to a better price.
      waitDays: 2,
      reason: `Still fresh (${daysListed} day(s) listed) and price is trending up — check back in ~2 days, holding a bit longer may get a better price.`,
    };
  }
  return {
    verdict: "WAIT",
    waitDays: 3,
    reason: `Still fresh (${daysListed} day(s) listed). No urgent signal yet — recheck in ~3 days.`,
  };
}

// Core function: real listings + real predictions + real age -> verdicts.
// Reused by both the lightweight badge endpoint and the AI narrative endpoint.
async function getVerdictsForFarmer(farmerId, district) {
  const listingsRes = await pool.query(
    `SELECT id, name, district, price, quantity, created_at
     FROM vegetables WHERE farmer_id = $1 ORDER BY id DESC`,
    [farmerId]
  );

  if (listingsRes.rows.length === 0) return [];

  const meta = await getMeta().catch(() => ({ vegetables: [] }));

  const verdicts = await Promise.all(
    listingsRes.rows.map(async (listing) => {
      const daysListed = daysSince(listing.created_at);
      const listingDistrict = district || listing.district;

      let trend = null, demand = null, predictedPrice = null, dataSource = "listing-only";

      if (meta.vegetables.includes(listing.name)) {
        try {
          const pred = await predictOne(listing.name, listingDistrict, meta.vegetables);
          trend = pred.trend;
          demand = pred.demand;
          predictedPrice = pred.predictedPrice;
          dataSource = pred.dataSource;
        } catch {
          // fall back to listing-only verdict below
        }
      }

      const { verdict, waitDays, reason } = computeVerdict({ daysListed, trend, demand });

      return {
        vegetableId: listing.id,
        vegetable: listing.name,
        district: listing.district,
        currentPrice: Number(listing.price),
        predictedPrice,
        quantity: Number(listing.quantity),
        daysListed,
        trend,
        demand,
        verdict,     // "SELL_NOW" | "WAIT" | "FIND_BUYER"
        waitDays,    // number of days suggested to wait/recheck (only set for WAIT)
        reason,
        dataSource,  // "real" | "limited" | "estimated" | "listing-only"
      };
    })
  );

  return verdicts;
}

// GET /api/ai/verdicts?farmerId=1&district=Colombo
// Lightweight — no LLM call, just the computed badges. Fast, free, for the UI.
const getVerdicts = async (req, res) => {
  const { farmerId, district } = req.query;
  if (!farmerId) return res.status(400).json({ success: false, error: "farmerId is required." });
  try {
    const data = await getVerdictsForFarmer(farmerId, district);
    res.json({ success: true, data });
  } catch (err) {
    console.error("getVerdicts error:", err.message);
    res.status(500).json({ success: false, error: "Could not compute selling verdicts." });
  }
};

module.exports = { getVerdictsForFarmer, getVerdicts, computeVerdict, STALE_DAYS };