// controllers/driverLinkController.js — the driver's side of a transport booking.
//
//   GET  /t/:token          trip page for the driver (any phone browser, no app, no login)
//   POST /t/:token/accept   driver accepts  → booking Requested → Confirmed
//   POST /t/:token/decline  driver declines → booking Requested → Cancelled
//
// The farmer sends the link from the app (WhatsApp). The secret token (192 bits, one per
// booking) is the only key, like a password-reset link. The farmer is notified in the app
// at once, and the buyer too when the trip is for their order. A link only works while
// the booking is still "Requested", so it cannot change a finished or cancelled trip.
const { pool } = require("../utils/db");
const { notify } = require("../../shared/notify");
const { ensureTransport } = require("../utils/transportSetup");
const { _internal } = require("./transportController");
const { REQUEST_SELECT, shapeRequest, notifyBuyerAboutTransport } = _internal;

const TOKEN_RX = /^[A-Za-z0-9_-]{20,64}$/;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rs = (n) => (n == null ? "" : `Rs ${Number(n).toLocaleString("en-LK", { maximumFractionDigits: 0 })}`);

async function byToken(token) {
  const { rows } = await pool.query(`${REQUEST_SELECT} WHERE r.driver_token = $1`, [token]);
  return rows[0] ? { row: rows[0], b: shapeRequest(rows[0]) } : null;
}

function page(res, status, title, body) {
  res.status(status)
    .set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" })
    .type("html")
    .send(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · FreshLanka</title>
<style>
 body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f3f7f2;color:#1b2a1d}
 .wrap{max-width:460px;margin:0 auto;padding:20px 16px 40px}
 .brand{font-weight:800;color:#2e7d32;font-size:18px;margin-bottom:12px}
 .card{background:#fff;border-radius:16px;padding:18px;box-shadow:0 2px 10px rgba(0,0,0,.06);margin-bottom:14px}
 h1{font-size:20px;margin:0 0 6px} p{margin:6px 0;line-height:1.45}
 .row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #eef2ee}
 .row:last-child{border-bottom:0} .k{color:#5f6f61;font-size:14px} .v{font-weight:600;text-align:right}
 .pill{display:inline-block;border-radius:12px;padding:4px 10px;font-weight:700;font-size:13px}
 .Requested{background:#fff8e1;color:#8d6e00} .Confirmed{background:#e8f5e9;color:#1b5e20}
 .Completed{background:#e3f2fd;color:#1565c0} .Cancelled{background:#fdecea;color:#c62828}
 form{margin:0} button{width:100%;border:0;border-radius:12px;padding:15px;font-size:16px;font-weight:700;cursor:pointer;margin-top:10px}
 .yes{background:#2e7d32;color:#fff} .no{background:#fdecea;color:#c62828}
 .muted{color:#6b776d;font-size:13px}
</style></head><body><div class="wrap"><div class="brand">🥕 FreshLanka · Transport</div>${body}</div></body></html>`);
}

function tripCard(b) {
  const rows = [
    ["Pickup", `${b.pickupAddress} (${b.pickupDistrict})`],
    ["Deliver to", `${b.dropAddress} (${b.dropDistrict})`],
    ["Date", b.pickupDate],
    ["Load", `${b.loadKg} kg${b.produce ? " " + b.produce : ""}`],
    ["Estimated trip", b.estDistanceKm ? `~${Math.round(b.estDistanceKm)} km · ${rs(b.estCost)}` : "—"],
    ["Vehicle", `${b.driver.vehicleType}${b.driver.vehicleNumber ? " " + b.driver.vehicleNumber : ""}`],
  ];
  return `<div class="card"><h1>Hello ${esc(b.driver.name.split(" ")[0])} 👋</h1>
    <p>A farmer booked your vehicle on FreshLanka. Please accept or decline this trip.</p>
    <p><span class="pill ${esc(b.status)}">${esc(b.status)}</span></p>
    ${rows.map(([k, v]) => `<div class="row"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join("")}
    ${b.note ? `<p class="muted">Note from the farmer: “${esc(b.note)}”</p>` : ""}</div>`;
}

const notFound = (res) => page(res, 404, "Link not valid",
  `<div class="card"><h1>Link not valid</h1><p>This trip link is wrong or no longer exists. Please contact the farmer.</p></div>`);
const notReady = (res) => page(res, 503, "Try again",
  `<div class="card"><h1>Please try again</h1><p>FreshLanka cannot reach its database right now.</p></div>`);

// GET /t/:token
const showTrip = async (req, res) => {
  const token = String(req.params.token || "");
  if (!TOKEN_RX.test(token)) return notFound(res);
  try { await ensureTransport(); } catch { return notReady(res); }
  try {
    const found = await byToken(token);
    if (!found) return notFound(res);
    const { b } = found;
    const done = req.query.done === "accept" ? "✅ Thank you — the farmer can see that you accepted."
      : req.query.done === "decline" ? "The farmer was told that you cannot take this trip." : "";
    const actions = b.status === "Requested"
      ? `<div class="card"><form method="post" action="/t/${esc(token)}/accept"><button class="yes" type="submit">✔ Accept this trip</button></form>
         <form method="post" action="/t/${esc(token)}/decline"><button class="no" type="submit">✖ I can't take it</button></form>
         <p class="muted">Agree the final price with the farmer by phone.</p></div>`
      : `<div class="card"><p>${esc(done || (b.status === "Confirmed" ? "You accepted this trip." : `This trip is ${b.status.toLowerCase()}.`))}</p></div>`;
    page(res, 200, "Trip request", tripCard(b) + actions);
  } catch (err) {
    console.error("driver link error:", err.message);
    notReady(res);
  }
};

// POST /t/:token/accept   POST /t/:token/decline
const answerTrip = (action) => async (req, res) => {
  const token = String(req.params.token || "");
  if (!TOKEN_RX.test(token)) return notFound(res);
  try { await ensureTransport(); } catch { return notReady(res); }
  try {
    const newStatus = action === "accept" ? "Confirmed" : "Cancelled";
    // Only a booking that is still "Requested" can be answered (atomic: no double answers)
    const up = await pool.query(
      `UPDATE transport_requests
          SET status = $1, driver_response = $2, driver_responded_at = NOW(), updated_at = NOW()
        WHERE driver_token = $3 AND status = 'Requested'
        RETURNING id`,
      [newStatus, action === "accept" ? "Accepted" : "Declined", token]);
    const found = await byToken(token);
    if (!found) return notFound(res);
    const { row, b } = found;
    if (up.rowCount) {
      const vehicle = `${b.driver.vehicleType}${b.driver.vehicleNumber ? " " + b.driver.vehicleNumber : ""}`;
      await notify(pool, {
        userId: row.farmer_id, userType: "farmer", type: "order", orderId: b.orderId,
        title: action === "accept" ? "Driver accepted your trip 🚚" : "Driver declined your trip",
        message: action === "accept"
          ? `${b.driver.name} (${vehicle}) accepted the pickup on ${b.pickupDate}: ${b.loadKg} kg ${b.pickupDistrict} → ${b.dropDistrict}.`
          : `${b.driver.name} cannot take the pickup on ${b.pickupDate} (${b.pickupDistrict} → ${b.dropDistrict}). Find another vehicle in FreshLanka.`,
      });
      if (action === "accept") await notifyBuyerAboutTransport(b, "Confirmed", "Requested");
    }
    res.redirect(303, `/t/${token}?done=${action}`);
  } catch (err) {
    console.error("driver answer error:", err.message);
    notReady(res);
  }
};

module.exports = { showTrip, acceptTrip: answerTrip("accept"), declineTrip: answerTrip("decline"), TOKEN_RX };
