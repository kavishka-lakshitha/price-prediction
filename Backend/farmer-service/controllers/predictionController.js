// controllers/predictionController.js
// Bridges the farmer-service (Node/Postgres) with the FreshLanka price forecast
// service (ML Services/predict_api.py, FastAPI). The model is trained on OBSERVED
// Dambulla / Pettah market prices (vegetablesSriLanka dataset) and forecasts
// 1, 2 and 4 weeks ahead with an 80% price range.
//
// Where the forecast comes from (reported as `dataSource`, shown in the app):
//   "market"      - official market prices that are up to date (the evaluated path)
//   "marketplace" - market data is out of date, but FreshLanka has >= 8 weeks of
//                   listing prices for this vegetable near the farmer, so the model
//                   forecasts from those weekly listing prices instead
//   "outdated"    - only old market data is available: the forecast is for the week
//                   after the last market price, and no change / alert / advice is
//                   derived from it (it would not describe the coming week)

const { pool } = require('../utils/db');
const { trendFromChange, computeVerdict, DEMAND_HIGH_RATIO, DEMAND_LOW_RATIO } = require('../utils/sellingRules');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8001';
const DEFAULT_PRICE_TYPE = 'Wholesale'; // farmers sell at (close to) wholesale prices
const MIN_LISTING_WEEKS = 8;            // weeks of listing prices needed (same rule as the ML service)

// Listing names farmers type -> vegetable names the model knows
const ALIASES = {
  beans: 'Beans', 'green beans': 'Beans', bonchi: 'Beans',
  brinjal: 'Brinjal', eggplant: 'Brinjal', wambatu: 'Brinjal',
  cabbage: 'Cabbage', gova: 'Cabbage',
  carrot: 'Carrot', carrots: 'Carrot',
  onion: 'Onion', onions: 'Onion', 'big onion': 'Onion', 'b onion': 'Onion', 'loku lunu': 'Onion',
  potato: 'Potato', potatoes: 'Potato', 'ala': 'Potato',
  pumpkin: 'Pumpkin', wattakka: 'Pumpkin',
  'snake gourd': 'Snake Gourd', snakegourd: 'Snake Gourd', pathola: 'Snake Gourd',
  tomato: 'Tomato', tomatoes: 'Tomato', thakkali: 'Tomato',
};

function normalizeVegetable(name) {
  if (!name) return null;
  const key = String(name).trim().toLowerCase().replace(/\s+/g, ' ');
  return ALIASES[key] || ALIASES[key.replace(/\(.*\)/, '').trim()] || null;
}

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// The ML service could not be reached -> 502 Bad Gateway (not a generic 500)
const serviceDown = () => httpError('Prediction service is unavailable right now.', 502);

async function mlFetch(path, options) {
  let res;
  try {
    res = await fetch(`${ML_SERVICE_URL}${path}`, options);
  } catch {
    throw serviceDown();
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : 'Prediction service error';
    throw httpError(detail, res.status >= 400 && res.status < 500 ? (res.status === 404 ? 404 : 400) : 502);
  }
  return body;
}

let metaCache = null;
let metaCacheAt = 0;

async function getMeta() {
  const now = Date.now();
  if (metaCache && now - metaCacheAt < 10 * 60 * 1000) return metaCache;
  metaCache = await mlFetch('/meta');
  metaCacheAt = now;
  return metaCache;
}

function mondayOf(d) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (x.getUTCDay() + 6) % 7; // Monday = 0
  x.setUTCDate(x.getUTCDate() - day);
  return x;
}
const isoDay = d => d.toISOString().slice(0, 10);

// Weekly average listing price of a vegetable in the districts served by one market,
// for the 12 weeks before this week (null = no listing that week).
async function getListingWeeklyPrices(vegetable, districts) {
  const thisMonday = mondayOf(new Date());
  const start = new Date(thisMonday); start.setUTCDate(start.getUTCDate() - 12 * 7);
  const names = Object.entries(ALIASES).filter(([, v]) => v === vegetable).map(([k]) => k);
  const r = await pool.query(
    `SELECT to_char(date_trunc('week', created_at), 'YYYY-MM-DD') AS week, AVG(price)::float AS price
       FROM vegetables
      WHERE LOWER(TRIM(name)) = ANY($1) AND LOWER(district) = ANY($2)
        AND created_at >= $3 AND created_at < $4 AND price > 0
      GROUP BY 1 ORDER BY 1`,
    [names, districts.map(d => d.toLowerCase()), isoDay(start), isoDay(thisMonday)]
  );
  const byWeek = new Map(r.rows.map(x => [x.week, Number(x.price)]));
  const weeks = [];
  for (let i = 12; i >= 1; i--) {
    const w = new Date(thisMonday); w.setUTCDate(w.getUTCDate() - i * 7);
    weeks.push(byWeek.has(isoDay(w)) ? byWeek.get(isoDay(w)) : null);
  }
  return { week: isoDay(thisMonday), weeklyPrices: weeks };
}

function listingHistoryUsable(prices) {
  return prices.filter(p => p != null).length >= MIN_LISTING_WEEKS && prices.slice(-4).every(p => p != null);
}

// Real-data demand heuristic: how many active listings exist for this
// vegetable in this district vs the platform-wide average per district.
// Fewer listings than average => less supply => "High" demand signal for
// the farmer (good time to sell). More listings than average => "Low".
async function getDemandSignal(vegetable, district) {
  const names = Object.entries(ALIASES).filter(([, v]) => v === vegetable).map(([k]) => k);
  const [here, overall] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS c FROM vegetables WHERE LOWER(TRIM(name)) = ANY($1) AND LOWER(district)=LOWER($2)`,
      [names, district]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS c, COUNT(DISTINCT district)::int AS d FROM vegetables WHERE LOWER(TRIM(name)) = ANY($1)`,
      [names]
    ),
  ]);

  const localCount = here.rows[0].c;
  const districtCount = Math.max(overall.rows[0].d, 1);
  const avgPerDistrict = overall.rows[0].c / districtCount;

  if (avgPerDistrict === 0) return 'Medium';
  if (localCount < avgPerDistrict * DEMAND_HIGH_RATIO) return 'High';
  if (localCount > avgPerDistrict * DEMAND_LOW_RATIO) return 'Low';
  return 'Medium';
}

const fmtDate = s => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function seasonalText(vegetable, seasonal) {
  if (!seasonal) return '';
  const parts = [];
  if (seasonal.month_vs_year_pct != null && Math.abs(seasonal.month_vs_year_pct) >= 5) {
    parts.push(`In ${MONTHS[seasonal.month - 1]}, ${vegetable} prices are usually ${Math.abs(seasonal.month_vs_year_pct)}% ${seasonal.month_vs_year_pct > 0 ? 'above' : 'below'} the yearly average.`);
  }
  const n = seasonal.next_4_weeks;
  if (n && n.pattern !== 'no clear pattern') {
    parts.push(`Over the next 4 weeks prices usually ${n.pattern === 'up' ? 'rise' : 'fall'} (about ${Math.abs(n.median_change_pct)}%, in ${Math.round(n.same_direction_share * 100)}% of past years).`);
  }
  return parts.join(' ');
}

function buildTip(trend, fc1, vegetable, seasonal) {
  const base = {
    up: 'Prices are expected to rise next week. Harvesting a little later may pay off.',
    down: 'Prices are expected to fall next week. Selling soon, or storing if you can, avoids the drop.',
    stable: 'Prices are expected to stay about the same next week. A steady supply is fine.',
  }[trend] || '';
  const range = fc1 ? ` Likely range next week: Rs ${Math.round(fc1.low)}–${Math.round(fc1.high)} per kg.` : '';
  const season = seasonalText(vegetable, seasonal);
  return `${base}${range}${season ? ` ${season}` : ''}`.trim();
}

async function predictOne(vegetableName, district, _allowedVegetables, { priceType = DEFAULT_PRICE_TYPE } = {}) {
  const meta = await getMeta();
  const vegetable = meta.vegetables.includes(vegetableName) ? vegetableName : normalizeVegetable(vegetableName);
  if (!vegetable || !meta.vegetables.includes(vegetable)) {
    throw httpError(`Price forecast not available for '${vegetableName}' yet. Supported: ${meta.vegetables.join(', ')}`, 400);
  }
  if (!meta.price_types.includes(priceType)) {
    throw httpError(`priceType must be one of: ${meta.price_types.join(', ')}`, 400);
  }
  const districtKey = Object.keys(meta.district_market).find(d => d.toLowerCase() === String(district || '').trim().toLowerCase());
  if (!districtKey) {
    throw httpError(`Unknown district '${district}'. Supported: ${Object.keys(meta.district_market).join(', ')}`, 400);
  }
  district = districtKey;
  const market = meta.district_market[districtKey];
  const q = `vegetable=${encodeURIComponent(vegetable)}&market=${market}&price_type=${priceType}`;

  let fc = await mlFetch(`/forecast?${q}`);
  let dataSource = fc.is_outdated ? 'outdated' : 'market';

  // Market data out of date -> try FreshLanka's own weekly listing prices for this market area
  if (fc.is_outdated) {
    try {
      const districts = Object.keys(meta.district_market).filter(d => meta.district_market[d] === market);
      const { week, weeklyPrices } = await getListingWeeklyPrices(vegetable, districts);
      if (listingHistoryUsable(weeklyPrices)) {
        fc = await mlFetch('/predict', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vegetable, market, price_type: priceType, week, weekly_prices: weeklyPrices }),
        });
        dataSource = 'marketplace';
      }
    } catch (e) {
      if (e.status === 502) throw e;
      // otherwise keep the market forecast
    }
  }

  const fc1 = fc.forecasts[0];
  const outdated = dataSource === 'outdated';
  // An outdated forecast describes a past week, so it gives no change, trend, alert or advice
  const changePct = outdated ? null : fc1.change_pct;
  const trend = trendFromChange(changePct);
  const demand = await getDemandSignal(vegetable, district).catch(() => 'Medium');
  const advice = outdated ? null : computeVerdict({ daysListed: 0, trend, demand });

  const season = seasonalText(vegetable, fc.seasonal);
  const tip = outdated
    ? `Latest market prices available: week of ${fmtDate(fc.data_as_of)}. The forecast shown is for the week after that, not for this week.${season ? ` ${season}` : ''} Ask your admin to add newer market prices to get a current forecast.`
    : buildTip(trend, fc1, vegetable, fc.seasonal);

  return {
    vegetable,
    district,
    market,
    priceType,
    currentPrice: fc.last_price,
    predictedPrice: fc1.predicted_price,
    predictedLow: fc1.low,
    predictedHigh: fc1.high,
    expectedError: fc1.typical_error,       // typical error on the Jan 2024 - Mar 2026 test period (Rs/kg)
    expectedErrorPct: fc1.typical_error_pct,
    forecastWeek: fc1.week,
    forecasts: fc.forecasts.map(f => ({
      horizonWeeks: f.horizon_weeks, week: f.week, price: f.predicted_price,
      low: f.low, high: f.high, changePct: outdated ? null : f.change_pct,
      typicalError: f.typical_error, typicalErrorPct: f.typical_error_pct,
    })),
    changePct,
    trend,
    demand,
    advice,
    tip,
    history: (fc.recent_prices || []).map(r => ({
      label: new Date(`${r.week}T00:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }),
      week: r.week,
      price: Math.round(r.price),
    })),
    seasonal: fc.seasonal || null,
    dataSource,                 // "market" | "marketplace" | "outdated"
    dataAsOf: fc.data_as_of,
    weeksSinceData: fc.weeks_since_data,
    isOutdated: outdated,
    rangeCoverage: fc.range_coverage,
  };
}

const priceTypeOf = req => (req.query.priceType || req.query.price_type || DEFAULT_PRICE_TYPE);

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

// GET /api/predictions?vegetable=Carrot&district=Colombo[&priceType=Retail]
const getPrediction = async (req, res) => {
  const { vegetable, district } = req.query;
  if (!vegetable || !district) {
    return res.status(400).json({ success: false, error: 'vegetable and district are required.' });
  }
  try {
    const data = await predictOne(vegetable, district, null, { priceType: priceTypeOf(req) });
    res.json({ success: true, data });
  } catch (err) {
    console.error('Prediction error:', err.message);
    res.status(err.status || 500).json({ success: false, error: err.message || 'Could not generate prediction.' });
  }
};

// GET /api/predictions/all?district=Colombo[&priceType=Retail]
const getAllPredictions = async (req, res) => {
  const { district } = req.query;
  if (!district) {
    return res.status(400).json({ success: false, error: 'district is required.' });
  }
  try {
    const meta = await getMeta();
    const results = await Promise.allSettled(
      meta.vegetables.map(v => predictOne(v, district, null, { priceType: priceTypeOf(req) }))
    );
    const failed = results.filter(r => r.status === 'rejected');
    if (failed.length === results.length && failed[0].reason?.status === 502) throw failed[0].reason;
    const data = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    res.json({ success: true, data });
  } catch (err) {
    console.error('Bulk prediction error:', err.message);
    res.status(502).json({ success: false, error: 'Prediction service is unavailable right now.' });
  }
};

module.exports = { getPredictionMeta, getPrediction, getAllPredictions, predictOne, getMeta, normalizeVegetable };
