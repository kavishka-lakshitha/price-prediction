// controllers/predictionController.js
// Bridges the farmer-service (Node/Postgres) with the real ML price-prediction
// service (FastAPI + RandomForest model). Replaces the old mock data that used
// to live inside the mobile app.

const { pool } = require('../utils/db');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8001';

// Used only when a vegetable has never been listed anywhere yet, so the
// feature still works for a brand-new platform with an empty database.
// These are rough Sri Lankan retail estimates (Rs/kg) — clearly flagged
// as "estimated" in the API response, never presented as real market data.
const FALLBACK_BASE_PRICE = {
  Carrot: 220,
  Potato: 280,
  Onion: 320,
  Cabbage: 110,
};

let metaCache = null;
let metaCacheAt = 0;

async function getMeta() {
  const now = Date.now();
  if (metaCache && now - metaCacheAt < 10 * 60 * 1000) return metaCache;
  const res = await fetch(`${ML_SERVICE_URL}/meta`);
  if (!res.ok) throw new Error('ML service /meta unavailable');
  metaCache = await res.json();
  metaCacheAt = now;
  return metaCache;
}

// Pull the most recent real prices for a vegetable, from the given district
// first, then anywhere on the platform if the district has no history yet.
async function getRecentPrices(vegetable, district) {
  const inDistrict = await pool.query(
    `SELECT price, harvest_date, id FROM vegetables
     WHERE LOWER(name) = LOWER($1) AND LOWER(district) = LOWER($2)
     ORDER BY id DESC LIMIT 7`,
    [vegetable, district]
  );

  if (inDistrict.rows.length >= 2) {
    return { rows: inDistrict.rows.reverse(), dataSource: 'real' };
  }

  const anywhere = await pool.query(
    `SELECT price, harvest_date, id FROM vegetables
     WHERE LOWER(name) = LOWER($1)
     ORDER BY id DESC LIMIT 7`,
    [vegetable]
  );

  if (anywhere.rows.length >= 2) {
    return { rows: anywhere.rows.reverse(), dataSource: 'limited' };
  }

  const base = FALLBACK_BASE_PRICE[vegetable] || 150;
  const synthetic = Array.from({ length: 7 }, (_, i) => ({ price: base, harvest_date: null, id: null }));
  return { rows: synthetic, dataSource: 'estimated' };
}

// Real-data demand heuristic: how many active listings exist for this
// vegetable in this district vs the platform-wide average per district.
// Fewer listings than average => less supply => "High" demand signal for
// the farmer (good time to sell). More listings than average => "Low".
async function getDemandSignal(vegetable, district) {
  const [here, overall] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS c FROM vegetables WHERE LOWER(name)=LOWER($1) AND LOWER(district)=LOWER($2)`,
      [vegetable, district]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS c, COUNT(DISTINCT district)::int AS d FROM vegetables WHERE LOWER(name)=LOWER($1)`,
      [vegetable]
    ),
  ]);

  const localCount = here.rows[0].c;
  const districtCount = Math.max(overall.rows[0].d, 1);
  const avgPerDistrict = overall.rows[0].c / districtCount;

  if (avgPerDistrict === 0) return 'Medium';
  if (localCount < avgPerDistrict * 0.7) return 'High';
  if (localCount > avgPerDistrict * 1.3) return 'Low';
  return 'Medium';
}

function buildTip(trend) {
  return {
    up: 'Prices are trending up. Good time to harvest and sell soon.',
    down: 'Prices are trending down. Consider storage or value-added processing.',
    stable: 'Prices are stable. Steady supply recommended.',
  }[trend];
}

async function predictOne(vegetable, district, allowedVegetables) {
  if (!allowedVegetables.includes(vegetable)) {
    const err = new Error(`Prediction not available for '${vegetable}' yet. Supported: ${allowedVegetables.join(', ')}`);
    err.status = 400;
    throw err;
  }

  const { rows, dataSource } = await getRecentPrices(vegetable, district);
  const recentPrices = rows.map(r => Number(r.price));
  const currentPrice = recentPrices[recentPrices.length - 1];

  const mlRes = await fetch(`${ML_SERVICE_URL}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      vegetable,
      region: district,
      date: new Date().toISOString().slice(0, 10),
      recent_prices: recentPrices,
    }),
  });

  if (!mlRes.ok) {
    const body = await mlRes.json().catch(() => ({}));
    const err = new Error(body.detail || 'Prediction service error');
    err.status = mlRes.status >= 400 && mlRes.status < 500 ? 400 : 502;
    throw err;
  }

  const mlData = await mlRes.json();
  const changePct = currentPrice ? ((mlData.predicted_price - currentPrice) / currentPrice) * 100 : 0;
  const trend = changePct > 2 ? 'up' : changePct < -2 ? 'down' : 'stable';
  const demand = await getDemandSignal(vegetable, district);

  return {
    vegetable,
    district,
    currentPrice,
    predictedPrice: mlData.predicted_price,
    confidence: mlData.confidence,
    changePct: Math.round(changePct * 10) / 10,
    trend,
    demand,
    tip: buildTip(trend),
    history: rows.map((r, i) => ({
      label: r.harvest_date ? new Date(r.harvest_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : `D${i + 1}`,
      price: Number(r.price),
    })),
    dataSource, // "real" | "limited" | "estimated" — shown in the UI so it's never mistaken for guaranteed live market data
  };
}

// GET /api/predictions/meta
const getPredictionMeta = async (_req, res) => {
  try {
    const meta = await getMeta();
    res.json({ success: true, data: meta });
  } catch (err) {
    console.error('Prediction meta error:', err.message);
    res.status(502).json({ success: false, error: 'Prediction service is unavailable right now.' });
  }
};

// GET /api/predictions?vegetable=Carrot&district=Colombo
const getPrediction = async (req, res) => {
  const { vegetable, district } = req.query;
  if (!vegetable || !district) {
    return res.status(400).json({ success: false, error: 'vegetable and district are required.' });
  }
  try {
    const meta = await getMeta();
    const data = await predictOne(vegetable, district, meta.vegetables);
    res.json({ success: true, data });
  } catch (err) {
    console.error('Prediction error:', err.message);
    res.status(err.status || 500).json({ success: false, error: err.message || 'Could not generate prediction.' });
  }
};

// GET /api/predictions/all?district=Colombo
const getAllPredictions = async (req, res) => {
  const { district } = req.query;
  if (!district) {
    return res.status(400).json({ success: false, error: 'district is required.' });
  }
  try {
    const meta = await getMeta();
    const results = await Promise.allSettled(
      meta.vegetables.map(v => predictOne(v, district, meta.vegetables))
    );
    const data = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    res.json({ success: true, data });
  } catch (err) {
    console.error('Bulk prediction error:', err.message);
    res.status(502).json({ success: false, error: 'Prediction service is unavailable right now.' });
  }
};

module.exports = { getPredictionMeta, getPrediction, getAllPredictions, predictOne, getMeta };
