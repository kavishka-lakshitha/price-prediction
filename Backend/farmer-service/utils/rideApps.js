// utils/rideApps.js — "Book on a ride app" links for a trip (PickMe Truck, Uber).
//
// Honest note (also in the viva guide):
//  • PickMe has NO public booking API (only its app, pickme.lk/truck and a business line),
//    so FreshLanka opens PickMe Truck; the farmer enters the trip in the PickMe app.
//  • Uber publishes an official "universal link" (developer.uber.com/docs/deep-linking)
//    that opens the Uber app (or m.uber.com) with pickup and drop-off already filled in.
//    Coordinates are the district centres from utils/districtGeo.js.
// No API key is needed for either. Set RIDE_APPS=off in .env to hide these buttons.
const { CENTRES } = require("./districtGeo");

const PICKME_TRUCK_URL = process.env.PICKME_TRUCK_URL || "https://pickme.lk/truck";

const enabled = () => String(process.env.RIDE_APPS || "on").toLowerCase() !== "off";

function uberLink(pickupDistrict, dropDistrict) {
  const a = CENTRES[pickupDistrict], b = CENTRES[dropDistrict];
  if (!a || !b) return null;
  const q = new URLSearchParams({
    action: "setPickup",
    "pickup[latitude]": String(a[0]), "pickup[longitude]": String(a[1]),
    "pickup[nickname]": `${pickupDistrict} (farm)`,
    "dropoff[latitude]": String(b[0]), "dropoff[longitude]": String(b[1]),
    "dropoff[nickname]": dropDistrict,
  });
  return `https://m.uber.com/ul/?${q.toString()}`;
}

/** Links shown under the vehicle list. [] when switched off or the districts are unknown. */
function rideAppLinks(pickupDistrict, dropDistrict) {
  if (!enabled() || !CENTRES[pickupDistrict]) return [];
  const apps = [{
    id: "pickme",
    name: "PickMe Truck",
    url: PICKME_TRUCK_URL,
    prefilled: false,
    hint: "Opens PickMe Truck — enter the trip there",
  }];
  const uber = dropDistrict ? uberLink(pickupDistrict, dropDistrict) : null;
  if (uber) apps.push({ id: "uber", name: "Uber", url: uber, prefilled: true, hint: `Route ${pickupDistrict} → ${dropDistrict} filled in` });
  return apps;
}

module.exports = { rideAppLinks, uberLink, PICKME_TRUCK_URL };
