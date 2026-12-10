// utils/roadDistance.js — real road distances between districts from OSRM
// (Open Source Routing Machine on OpenStreetMap data). Free, no API key.
//
//   const dist = await roadDistances([["Kandy","Colombo"], ["Matale","Kandy"]]);
//   dist("Kandy", "Colombo")  → 115.4   (km by road)
//   dist.source               → "osrm" | "estimate"
//
// ONE request per search (OSRM "table" service), answers cached for 7 days.
// No internet / slow server → falls back at once to the old estimate
// (straight line × 1.35, utils/districtGeo.js), so transport never breaks.
// Set ROUTING_API=off in .env to always use the estimate (e.g. an offline demo).
const { CENTRES, roadKm } = require("./districtGeo");

const OSRM_URL = process.env.OSRM_URL || "https://router.project-osrm.org";
const TIMEOUT_MS = 4000;
const CACHE_MS = 7 * 24 * 3600 * 1000;
const RETRY_AFTER_FAIL_MS = 5 * 60 * 1000; // after a failure, use the estimate for 5 minutes
const SAME_DISTRICT_KM = 15;

const cache = new Map(); // "A|B" → { km, at }
let downUntil = 0;

const key = (a, b) => `${a}|${b}`;
const enabled = () => String(process.env.ROUTING_API || "on").toLowerCase() !== "off";

function cached(a, b) {
  const hit = cache.get(key(a, b));
  return hit && Date.now() - hit.at < CACHE_MS ? hit.km : null;
}

async function fetchTable(districts) {
  const coords = districts.map((d) => `${CENTRES[d][1]},${CENTRES[d][0]}`).join(";"); // OSRM wants lon,lat
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${OSRM_URL}/table/v1/driving/${coords}?annotations=distance`, {
      signal: ctrl.signal,
      headers: { "User-Agent": "FreshLanka/1.0 (student project)" },
    });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const body = await res.json();
    if (body.code !== "Ok" || !Array.isArray(body.distances)) throw new Error(`OSRM ${body.code || "bad answer"}`);
    const now = Date.now();
    districts.forEach((a, i) =>
      districts.forEach((b, j) => {
        const m = body.distances[i]?.[j];
        if (i !== j && Number.isFinite(m) && m > 0) cache.set(key(a, b), { km: Math.round(m / 100) / 10, at: now });
      })
    );
    return true;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * pairs: [[fromDistrict, toDistrict], …] → a function dist(from, to) giving km by road.
 * dist.source tells whether every distance came from OSRM ("osrm") or not ("estimate").
 */
async function roadDistances(pairs = []) {
  const valid = pairs.filter(([a, b]) => CENTRES[a] && CENTRES[b] && a !== b);
  const missing = valid.filter(([a, b]) => cached(a, b) == null);
  let usedOsrm = valid.length > 0 && missing.length === 0;

  if (missing.length && enabled() && Date.now() >= downUntil) {
    const districts = [...new Set(missing.flat())];
    try {
      await fetchTable(districts);
      usedOsrm = valid.every(([a, b]) => cached(a, b) != null);
    } catch (err) {
      downUntil = Date.now() + RETRY_AFTER_FAIL_MS;
      console.warn(`🗺️  Road-distance service unavailable (${err.name === "AbortError" ? "timeout" : err.message}) — using the estimate for 5 min.`);
      usedOsrm = false;
    }
  }

  const dist = (a, b) => {
    if (!CENTRES[a] || !CENTRES[b]) return null;
    if (a === b) return SAME_DISTRICT_KM;
    const km = cached(a, b);
    return km != null ? km : roadKm(a, b);
  };
  dist.source = usedOsrm ? "osrm" : "estimate";
  return dist;
}

module.exports = { roadDistances, _cache: cache };
