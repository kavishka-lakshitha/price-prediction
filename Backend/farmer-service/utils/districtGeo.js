// utils/districtGeo.js — approximate centre of each Sri Lankan district, used to
// estimate road distance (and so transport cost) between a farm and a buyer.
// Road distance ≈ straight-line distance × 1.35 (Sri Lankan roads wind a lot).
const CENTRES = {
  Ampara: [7.2975, 81.682], Anuradhapura: [8.3114, 80.4037], Badulla: [6.9934, 81.055],
  Batticaloa: [7.731, 81.6747], Colombo: [6.9271, 79.8612], Galle: [6.0535, 80.221],
  Gampaha: [7.0917, 80.0], Hambantota: [6.1241, 81.1185], Jaffna: [9.6615, 80.0255],
  Kalutara: [6.5854, 79.9607], Kandy: [7.2906, 80.6337], Kegalle: [7.2513, 80.3464],
  Kilinochchi: [9.3803, 80.377], Kurunegala: [7.4863, 80.3647], Mannar: [8.981, 79.9044],
  Matale: [7.4675, 80.6234], Matara: [5.9549, 80.555], Monaragala: [6.8728, 81.3507],
  Mullaitivu: [9.2671, 80.8142], "Nuwara Eliya": [6.9497, 80.7891], Polonnaruwa: [7.9403, 81.0188],
  Puttalam: [8.0362, 79.8283], Ratnapura: [6.6828, 80.3992], Trincomalee: [8.5874, 81.2152],
  Vavuniya: [8.7514, 80.4971],
};

const ROAD_FACTOR = 1.35;
const SAME_DISTRICT_KM = 15; // a typical trip inside one district

function straightKm([lat1, lon1], [lat2, lon2]) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Estimated road distance in km between two districts (null if a district is unknown). */
function roadKm(fromDistrict, toDistrict) {
  const a = CENTRES[fromDistrict], b = CENTRES[toDistrict];
  if (!a || !b) return null;
  if (fromDistrict === toDistrict) return SAME_DISTRICT_KM;
  return Math.round(straightKm(a, b) * ROAD_FACTOR * 10) / 10;
}

/**
 * Trip estimate for one vehicle: the vehicle first comes from its base district
 * to the farm (empty leg, charged at half rate), then carries the load to the drop.
 */
function estimateTrip({ baseDistrict, pickupDistrict, dropDistrict, ratePerKm, minCharge, km = roadKm }) {
  // km(from, to): road distance function — real OSRM road km when available (utils/roadDistance.js)
  const loaded = km(pickupDistrict, dropDistrict);
  if (loaded == null) return null;
  const empty = baseDistrict === pickupDistrict ? 0 : km(baseDistrict, pickupDistrict) || 0;
  const cost = Math.max(Number(minCharge) || 0, loaded * Number(ratePerKm) + empty * Number(ratePerKm) * 0.5);
  return {
    distanceKm: loaded,
    approachKm: empty,
    cost: Math.round(cost / 50) * 50, // round to the nearest Rs. 50
  };
}

module.exports = { CENTRES, roadKm, estimateTrip };
