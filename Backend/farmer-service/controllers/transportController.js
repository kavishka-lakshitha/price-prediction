// controllers/transportController.js — farmers find a vehicle and book a pickup.
//
//   GET    /api/transport/providers           vehicles near the farm, with a trip estimate
//   POST   /api/transport/requests            book a pickup (optionally for a buyer's order)
//   GET    /api/transport/requests            my bookings
//   PATCH  /api/transport/requests/:id/status Requested → Confirmed → Completed, or → Cancelled
//
// Drivers do not have app accounts: the farmer calls / WhatsApps the driver from
// the app and records the driver's answer here. When transport for a buyer's order
// is confirmed, the buyer gets a notification with the vehicle and driver details.
const { pool } = require("../utils/db");
const { notify } = require("../../shared/notify");
const { rules, str, DISTRICTS } = require("../../shared/validation");
const { estimateTrip } = require("../utils/districtGeo");
const { roadDistances } = require("../utils/roadDistance");
const { ensureTransport } = require("../utils/transportSetup");
const { rideAppLinks } = require("../utils/rideApps");
const crypto = require("crypto");

const VEHICLE_TYPES = ["Three-wheeler", "Mini truck", "Lorry", "Large lorry", "Refrigerated truck"];
const STATUSES = ["Requested", "Confirmed", "Completed", "Cancelled"];
const NEXT = { Requested: ["Confirmed", "Cancelled"], Confirmed: ["Completed", "Cancelled"], Completed: [], Cancelled: [] };

// Tables (migration 009) + starter vehicles. Tried at start-up AND before every request,
// so Find Transport also works when PostgreSQL was not ready when the server started.
ensureTransport().catch(() => {});
const NOT_READY = "Transport is not available right now: the database is not reachable. Check that PostgreSQL is running, then try again.";

const isoDate = (d) => d.toISOString().slice(0, 10);
// Base address for driver links: PUBLIC_URL (e.g. an ngrok URL) when set, otherwise the
// address the app used (the PC's LAN IP — works for a driver phone on the same Wi-Fi).
const publicBase = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");
const newDriverToken = () => crypto.randomBytes(24).toString("base64url"); // 192-bit secret, URL-safe

const bad = (res, error, fields) => res.status(400).json({ success: false, error, ...(fields ? { fields } : {}) });

const shapeProvider = (t, pickupDistrict, dropDistrict, km) => {
  const approach = t.district === pickupDistrict ? 0 : km(t.district, pickupDistrict);
  const est = dropDistrict
    ? estimateTrip({ baseDistrict: t.district, pickupDistrict, dropDistrict, ratePerKm: t.rate_per_km, minCharge: t.min_charge, km })
    : null;
  return {
    id: t.id,
    driverName: t.driver_name,
    businessName: t.business_name,
    mobile: t.mobile,
    vehicleType: t.vehicle_type,
    vehicleNumber: t.vehicle_number,
    capacityKg: Number(t.capacity_kg),
    district: t.district,
    ratePerKm: Number(t.rate_per_km),
    minCharge: Number(t.min_charge),
    refrigerated: t.is_refrigerated,
    rating: Number(t.rating),
    tripsCompleted: t.trips_completed,
    approachKm: approach,
    nearby: approach != null && approach <= 40,
    estimate: est, // { distanceKm, approachKm, cost } or null when no drop district yet
  };
};

// GET /api/transport/providers?pickupDistrict=&dropDistrict=&loadKg=&vehicleType=&refrigerated=true
const getProviders = async (req, res) => {
  try {
    await ensureTransport();
  } catch {
    return res.status(503).json({ success: false, error: NOT_READY });
  }
  try {
    let pickupDistrict = str(req.query.pickupDistrict);
    if (!pickupDistrict) {
      const me = await pool.query("SELECT district FROM farmers WHERE id = $1", [req.user.id]);
      pickupDistrict = me.rows[0]?.district || "";
    }
    const dropDistrict = str(req.query.dropDistrict);
    const loadKg = req.query.loadKg ? Number(req.query.loadKg) : null;
    const vehicleType = str(req.query.vehicleType);
    const refrigerated = String(req.query.refrigerated) === "true";

    const fields = {};
    if (!rules.district(pickupDistrict)) fields.pickupDistrict = "Choose a valid pickup district.";
    if (dropDistrict && !rules.district(dropDistrict)) fields.dropDistrict = "Choose a valid drop district.";
    if (loadKg != null && !rules.quantity(loadKg)) fields.loadKg = "Load must be more than 0 kg.";
    if (vehicleType && !VEHICLE_TYPES.includes(vehicleType)) fields.vehicleType = `Vehicle type must be one of: ${VEHICLE_TYPES.join(", ")}.`;
    if (Object.keys(fields).length) return bad(res, "Please check the search details.", fields);

    const params = [];
    const where = ["is_active = TRUE"];
    if (loadKg != null) { params.push(loadKg); where.push(`capacity_kg >= $${params.length}`); }
    if (vehicleType) { params.push(vehicleType); where.push(`vehicle_type = $${params.length}`); }
    if (refrigerated) where.push("is_refrigerated = TRUE");

    const { rows } = await pool.query(`SELECT * FROM transporters WHERE ${where.join(" AND ")}`, params);
    // Real road km from OpenStreetMap (one request, cached); falls back to the estimate offline
    const pairs = rows.map((t) => [t.district, pickupDistrict]);
    if (dropDistrict) pairs.push([pickupDistrict, dropDistrict]);
    const km = await roadDistances(pairs);
    const data = rows
      .map((t) => shapeProvider(t, pickupDistrict, dropDistrict || null, km))
      .sort((a, b) =>
        (a.approachKm ?? 9999) - (b.approachKm ?? 9999) ||
        (a.estimate?.cost ?? a.ratePerKm) - (b.estimate?.cost ?? b.ratePerKm) || // cheapest first
        b.rating - a.rating);

    res.json({
      success: true,
      data,
      meta: {
        pickupDistrict, dropDistrict: dropDistrict || null, loadKg, vehicleTypes: VEHICLE_TYPES,
        tripKm: dropDistrict ? km(pickupDistrict, dropDistrict) : null,
        distanceSource: km.source, // "osrm" = real road route (OpenStreetMap), "estimate" = straight line × 1.35
        rideApps: rideAppLinks(pickupDistrict, dropDistrict || null), // PickMe Truck / Uber (utils/rideApps.js)
      },
    });
  } catch (err) {
    console.error("getProviders error:", err.message);
    res.status(500).json({ success: false, error: "Could not load transport providers." });
  }
};

// POST /api/transport/requests
const createRequest = async (req, res) => {
  try {
    await ensureTransport();
  } catch {
    return res.status(503).json({ success: false, error: NOT_READY });
  }
  try {
    const b = req.body || {};
    const transporterId = Number(b.transporterId);
    const orderId = b.orderId == null || b.orderId === "" ? null : Number(b.orderId);
    const pickupAddress = str(b.pickupAddress), dropAddress = str(b.dropAddress);
    const pickupDistrict = str(b.pickupDistrict), dropDistrict = str(b.dropDistrict);
    const loadKg = Number(b.loadKg);
    const produce = str(b.produce).slice(0, 100) || null;
    const note = str(b.note);
    const pickupDate = str(b.pickupDate);

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const maxDay = new Date(today); maxDay.setDate(maxDay.getDate() + 30);
    const fields = {};
    if (!rules.id(transporterId)) fields.transporterId = "Choose a vehicle.";
    if (orderId != null && !rules.id(orderId)) fields.orderId = "Invalid order.";
    if (pickupAddress.length < 3 || pickupAddress.length > 200) fields.pickupAddress = "Enter the pickup address (3–200 characters).";
    if (dropAddress.length < 3 || dropAddress.length > 200) fields.dropAddress = "Enter the delivery address (3–200 characters).";
    if (!rules.district(pickupDistrict)) fields.pickupDistrict = "Choose the pickup district.";
    if (!rules.district(dropDistrict)) fields.dropDistrict = "Choose the delivery district.";
    if (!rules.quantity(loadKg)) fields.loadKg = "Enter the load in kg (more than 0).";
    if (note.length > 300) fields.note = "Note can be at most 300 characters.";
    const d = /^\d{4}-\d{2}-\d{2}$/.test(pickupDate) ? new Date(pickupDate + "T00:00:00") : null;
    if (!d || isNaN(d) || d < today || d > maxDay) fields.pickupDate = "Pickup date must be between today and 30 days from now.";
    if (Object.keys(fields).length) return bad(res, "Please check the highlighted fields.", fields);

    const t = (await pool.query("SELECT * FROM transporters WHERE id = $1 AND is_active = TRUE", [transporterId])).rows[0];
    if (!t) return res.status(404).json({ success: false, error: "This vehicle is no longer available." });
    if (loadKg > Number(t.capacity_kg))
      return bad(res, `Too heavy for this ${t.vehicle_type.toLowerCase()} (max ${t.capacity_kg} kg). Choose a bigger vehicle.`, { loadKg: `Max ${t.capacity_kg} kg for this vehicle.` });

    if (orderId != null) {
      const o = (await pool.query("SELECT id, farmer_id, status FROM orders WHERE id = $1", [orderId])).rows[0];
      if (!o || Number(o.farmer_id) !== Number(req.user.id)) return res.status(404).json({ success: false, error: "Order not found." });
      if (!["Pending", "Confirmed"].includes(o.status))
        return res.status(409).json({ success: false, error: `This order is already ${o.status.toLowerCase()}.` });
      const dup = await pool.query(
        "SELECT id FROM transport_requests WHERE order_id = $1 AND status IN ('Requested','Confirmed') LIMIT 1", [orderId]);
      if (dup.rows.length)
        return res.status(409).json({ success: false, error: "Transport is already booked for this order. Open My Transport to manage it." });
    }

    const km = await roadDistances([[t.district, pickupDistrict], [pickupDistrict, dropDistrict]]);
    const est = estimateTrip({ baseDistrict: t.district, pickupDistrict, dropDistrict, ratePerKm: t.rate_per_km, minCharge: t.min_charge, km });
    const ins = await pool.query(
      `INSERT INTO transport_requests (farmer_id, transporter_id, order_id, pickup_address, pickup_district, drop_address,
         drop_district, load_kg, produce, pickup_date, note, est_distance_km, est_cost, driver_token)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
      [req.user.id, t.id, orderId, pickupAddress, pickupDistrict, dropAddress, dropDistrict, loadKg, produce,
       pickupDate, note || null, est?.distanceKm ?? null, est?.cost ?? null, newDriverToken()]
    );
    const row = await fetchRequest(ins.rows[0].id, req.user.id, publicBase(req));
    res.status(201).json({ success: true, message: "Pickup requested. Send the driver the confirmation link (or call).", data: row });
  } catch (err) {
    console.error("createRequest error:", err.message);
    res.status(500).json({ success: false, error: "Could not book the transport. Please try again." });
  }
};

const REQUEST_SELECT = `
  SELECT r.*, t.driver_name, t.business_name, t.mobile AS driver_mobile, t.vehicle_type, t.vehicle_number,
         t.capacity_kg, t.is_refrigerated, t.rating,
         o.status AS order_status, b.first_name AS buyer_first_name, b.last_name AS buyer_last_name
  FROM transport_requests r
  JOIN transporters t ON t.id = r.transporter_id
  LEFT JOIN orders o ON o.id = r.order_id
  LEFT JOIN buyers b ON b.id = o.buyer_id`;

const shapeRequest = (r, base = "") => ({
  id: r.id,
  status: r.status,
  // the driver opens this link and taps Accept / Decline (GET /t/:token, no login)
  driverLink: r.driver_token && base ? `${base}/t/${r.driver_token}` : null,
  driverResponse: r.driver_response || null, // "Accepted" | "Declined" | null (answered on the phone)
  driverRespondedAt: r.driver_responded_at || null,
  orderId: r.order_id,
  orderStatus: r.order_status || null,
  buyerName: r.buyer_first_name ? `${r.buyer_first_name} ${r.buyer_last_name || ""}`.trim() : null,
  pickupAddress: r.pickup_address,
  pickupDistrict: r.pickup_district,
  dropAddress: r.drop_address,
  dropDistrict: r.drop_district,
  loadKg: Number(r.load_kg),
  produce: r.produce,
  pickupDate: r.pickup_date instanceof Date ? isoDate(new Date(r.pickup_date.getTime() - r.pickup_date.getTimezoneOffset() * 60000)) : r.pickup_date,
  note: r.note,
  estDistanceKm: r.est_distance_km == null ? null : Number(r.est_distance_km),
  estCost: r.est_cost == null ? null : Number(r.est_cost),
  createdAt: r.created_at,
  driver: {
    name: r.driver_name, businessName: r.business_name, mobile: r.driver_mobile, vehicleType: r.vehicle_type,
    vehicleNumber: r.vehicle_number, capacityKg: Number(r.capacity_kg), refrigerated: r.is_refrigerated, rating: Number(r.rating),
  },
});

async function fetchRequest(id, farmerId, base = "") {
  const { rows } = await pool.query(`${REQUEST_SELECT} WHERE r.id = $1 AND r.farmer_id = $2`, [id, farmerId]);
  return rows[0] ? shapeRequest(rows[0], base) : null;
}

// Tell the buyer (when the trip is for their order) that a vehicle is arranged / changed.
async function notifyBuyerAboutTransport(booking, status, previousStatus) {
  if (!booking.orderId) return;
  const o = (await pool.query("SELECT buyer_id FROM orders WHERE id = $1", [booking.orderId])).rows[0];
  if (!o) return;
  const dr = booking.driver;
  const vehicle = `${dr.vehicleType}${dr.vehicleNumber ? " " + dr.vehicleNumber : ""}`;
  if (status === "Confirmed")
    await notify(pool, { userId: o.buyer_id, userType: "buyer", type: "order", orderId: booking.orderId,
      title: "Transport arranged",
      message: `Order #${booking.orderId} will be picked up on ${booking.pickupDate} by ${vehicle} (driver ${dr.name}, ${dr.mobile}).` });
  if (status === "Cancelled" && previousStatus === "Confirmed")
    await notify(pool, { userId: o.buyer_id, userType: "buyer", type: "order", orderId: booking.orderId,
      title: "Transport changed",
      message: `The farmer cancelled the vehicle booked for order #${booking.orderId}. They will arrange another one.` });
}

// GET /api/transport/requests
const getMyRequests = async (req, res) => {
  try {
    await ensureTransport();
  } catch {
    return res.status(503).json({ success: false, error: NOT_READY });
  }
  try {
    const { rows } = await pool.query(`${REQUEST_SELECT} WHERE r.farmer_id = $1 ORDER BY r.created_at DESC LIMIT 100`, [req.user.id]);
    const base = publicBase(req);
    res.json({ success: true, data: rows.map((r) => shapeRequest(r, base)) });
  } catch (err) {
    console.error("getMyRequests error:", err.message);
    res.status(500).json({ success: false, error: "Could not load your transport bookings." });
  }
};

// PATCH /api/transport/requests/:id/status  { status }
const updateRequestStatus = async (req, res) => {
  try {
    await ensureTransport();
  } catch {
    return res.status(503).json({ success: false, error: NOT_READY });
  }
  try {
    const id = Number(req.params.id);
    const status = str(req.body?.status);
    if (!rules.id(id)) return bad(res, "Invalid booking id.");
    if (!STATUSES.includes(status)) return bad(res, `status must be one of: ${STATUSES.join(", ")}`);

    const current = await fetchRequest(id, req.user.id, publicBase(req));
    if (!current) return res.status(404).json({ success: false, error: "Booking not found." });
    if (!NEXT[current.status].includes(status))
      return res.status(409).json({ success: false, error: `A ${current.status.toLowerCase()} booking cannot be marked ${status.toLowerCase()}.` });

    await pool.query("UPDATE transport_requests SET status = $1, updated_at = NOW() WHERE id = $2", [status, id]);
    const updated = await fetchRequest(id, req.user.id, publicBase(req));

    // Keep the buyer informed when the trip is for their order
    await notifyBuyerAboutTransport(updated, status, current.status);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error("updateRequestStatus error:", err.message);
    res.status(500).json({ success: false, error: "Could not update the booking." });
  }
};

module.exports = {
  getProviders, createRequest, getMyRequests, updateRequestStatus, VEHICLE_TYPES, DISTRICTS,
  // used by controllers/driverLinkController.js (public driver page)
  _internal: { REQUEST_SELECT, shapeRequest, notifyBuyerAboutTransport },
};
