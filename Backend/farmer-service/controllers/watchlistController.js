// controllers/watchlistController.js
// "Price Monitoring Agent" — lets a farmer watch specific vegetable/district
// combinations, and flags the ones where the ML model predicts a significant
// price move (>= 5%) so the farmer knows to act.

const { pool } = require('../utils/db');
const { predictOne, getMeta } = require('./predictionController');

const { ALERT_THRESHOLD_PCT } = require('../utils/sellingRules');

// GET /api/watchlist?farmerId=1
const getWatchlist = async (req, res) => {
  const farmerId = req.user.id; // from the verified token
  try {
    const result = await pool.query(
      `SELECT id, vegetable, district, created_at FROM farmer_watchlist
       WHERE farmer_id = $1 ORDER BY id DESC`,
      [farmerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getWatchlist error:', err.message);
    res.status(500).json({ success: false, error: 'Could not load watchlist.' });
  }
};

// POST /api/watchlist  { farmerId, vegetable, district }
const addToWatchlist = async (req, res) => {
  const farmerId = req.user.id; // from the verified token
  const { vegetable, district } = req.body;
  if (!vegetable || !district) {
    return res.status(400).json({ success: false, error: 'vegetable and district are required.' });
  }
  try {
    const meta = await getMeta();
    if (!meta.vegetables.includes(vegetable) || !meta.district_market[district]) {
      return res.status(400).json({ success: false, error: `Predictions not available for '${vegetable}' in '${district}' yet.` });
    }
    const result = await pool.query(
      `INSERT INTO farmer_watchlist (farmer_id, vegetable, district)
       VALUES ($1, $2, $3)
       ON CONFLICT (farmer_id, vegetable, district) DO NOTHING
       RETURNING id, vegetable, district, created_at`,
      [farmerId, vegetable, district]
    );
    res.status(201).json({ success: true, data: result.rows[0] || null, message: 'Added to watchlist.' });
  } catch (err) {
    console.error('addToWatchlist error:', err.message);
    res.status(500).json({ success: false, error: 'Could not add to watchlist.' });
  }
};

// DELETE /api/watchlist/:id
const removeFromWatchlist = async (req, res) => {
  const { id } = req.params;
  const farmerId = req.user.id;
  try {
    await pool.query(
      `DELETE FROM farmer_watchlist WHERE id = $1 AND farmer_id = $2`,
      [id, farmerId]
    );
    res.json({ success: true, message: 'Removed from watchlist.' });
  } catch (err) {
    console.error('removeFromWatchlist error:', err.message);
    res.status(500).json({ success: false, error: 'Could not remove from watchlist.' });
  }
};

// GET /api/watchlist/alerts?farmerId=1
// Runs the real prediction for every watched item and flags big moves.
const getAlerts = async (req, res) => {
  const farmerId = req.user.id; // from the verified token
  try {
    const watch = await pool.query(
      `SELECT vegetable, district FROM farmer_watchlist WHERE farmer_id = $1`,
      [farmerId]
    );
    if (watch.rows.length === 0) return res.json({ success: true, data: [] });

    const meta = await getMeta();
    const results = await Promise.allSettled(
      watch.rows.map(w => predictOne(w.vegetable, w.district, meta.vegetables))
    );

    const alerts = results
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value)
      // No alerts from outdated market data: that forecast is for a past week, not a real signal now
      .filter(p => !p.isOutdated && p.changePct !== null && Math.abs(p.changePct) >= ALERT_THRESHOLD_PCT)
      .map(p => ({
        vegetable: p.vegetable,
        district: p.district,
        changePct: p.changePct,
        trend: p.trend,
        currentPrice: p.currentPrice,
        predictedPrice: p.predictedPrice,
        predictedLow: p.predictedLow,
        predictedHigh: p.predictedHigh,
        market: p.market,
        dataSource: p.dataSource,
        message: p.trend === 'up'
          ? `${p.vegetable} (${p.market} market) is predicted to rise ${p.changePct}% next week — consider waiting to sell.`
          : `${p.vegetable} (${p.market} market) is predicted to fall ${Math.abs(p.changePct)}% next week — consider selling soon.`,
      }));

    res.json({ success: true, data: alerts });
  } catch (err) {
    console.error('getAlerts error:', err.message);
    res.status(502).json({ success: false, error: 'Could not check price alerts right now.' });
  }
};

module.exports = { getWatchlist, addToWatchlist, removeFromWatchlist, getAlerts };
