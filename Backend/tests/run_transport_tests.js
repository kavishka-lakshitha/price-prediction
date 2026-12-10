// tests/run_transport_tests.js — Find Transport + pickup bookings (farmer-service)
// Needs: farmer-service + buyer-service running, and the demo data
// (seed-demo-data.bat) loaded.   Run:  node tests/run_transport_tests.js
const F = process.env.FARMER_URL || "http://localhost:5002";
const B = process.env.BUYER_URL || "http://localhost:5003";
let pass = 0, fail = 0;
const t = (name, ok, extra = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + extra}`); };
async function call(method, url, body, token) {
  const h = { "Content-Type": "application/json" };
  if (token) h.Authorization = `Bearer ${token}`;
  const r = await fetch(url, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {}
  return { s: r.status, j };
}
const login = async (role, email) => (await call("POST", `${F}/api/auth/login/${role}`, { email, password: "Fresh1234" })).j;
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

(async () => {
  const k = await login("farmer", "kithmal.tharinda@demo.freshlanka.lk");
  const h = await login("farmer", "hirushi.herath@demo.freshlanka.lk");
  const o = await login("buyer", "ovini.galathure@demo.freshlanka.lk");
  if (!k.token || !h.token || !o.token) { console.log("Demo accounts missing — run seed-demo-data.bat first."); process.exit(1); }

  // ── Find transport ──
  let r = await call("GET", `${F}/api/transport/providers`);
  t("TR-01 providers need a farmer login", r.s === 401 || r.s === 403);
  r = await call("GET", `${F}/api/transport/providers`, undefined, o.token);
  t("TR-02 buyers cannot use farmer transport", r.s === 403);

  r = await call("GET", `${F}/api/transport/providers`, undefined, k.token);
  t("TR-03 list uses the farmer's district by default", r.s === 200 && r.j.meta.pickupDistrict === "Nuwara Eliya" && r.j.data.length >= 8, JSON.stringify(r.j.meta));
  t("TR-04 nearest vehicles first", r.j.data[0].district === "Nuwara Eliya" && r.j.data[0].approachKm === 0, r.j.data[0]?.district);

  r = await call("GET", `${F}/api/transport/providers?dropDistrict=Colombo&loadKg=3000`, undefined, k.token);
  t("TR-05 load filter hides small vehicles", r.s === 200 && r.j.data.every((p) => p.capacityKg >= 3000), r.j.data.map((p) => p.capacityKg).join(","));
  const est = r.j.data[0]?.estimate;
  t("TR-06 trip estimate Nuwara Eliya → Colombo looks right (120–200 km)", est && est.distanceKm > 120 && est.distanceKm < 200 && est.cost > 0, JSON.stringify(est));

  r = await call("GET", `${F}/api/transport/providers?refrigerated=true`, undefined, k.token);
  t("TR-07 refrigerated filter", r.s === 200 && r.j.data.length >= 1 && r.j.data.every((p) => p.refrigerated));
  r = await call("GET", `${F}/api/transport/providers?vehicleType=Rocket`, undefined, k.token);
  t("TR-08 unknown vehicle type → 400", r.s === 400 && r.j.fields?.vehicleType);
  r = await call("GET", `${F}/api/transport/providers?dropDistrict=Mars`, undefined, k.token);
  t("TR-09 unknown district → 400", r.s === 400 && r.j.fields?.dropDistrict);

  // ── Booking ──
  const all = (await call("GET", `${F}/api/transport/providers`, undefined, k.token)).j.data;
  const lorry = all.find((p) => p.vehicleType === "Lorry" && p.district === "Nuwara Eliya");
  const tuk = all.find((p) => p.vehicleType === "Three-wheeler");
  const base = { pickupAddress: "Tharinda Highland Farm, Nuwara Eliya", pickupDistrict: "Nuwara Eliya",
    dropAddress: "Manning Market, Colombo 11", dropDistrict: "Colombo", loadKg: 500, produce: "Carrot", pickupDate: inDays(1) };

  r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: lorry.id }, k.token);
  t("TR-10 book a pickup (no order) → 201 with estimate", r.s === 201 && r.j.data.status === "Requested" && r.j.data.estCost > 0 && r.j.data.driver.mobile, JSON.stringify(r.j).slice(0, 200));
  const bid = r.j.data?.id;

  r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: tuk.id, loadKg: 900 }, k.token);
  t("TR-11 too heavy for a three-wheeler → 400", r.s === 400 && /Too heavy/.test(r.j.error), r.j.error);
  r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: lorry.id, pickupDate: "2020-01-01" }, k.token);
  t("TR-12 pickup date in the past → 400", r.s === 400 && r.j.fields?.pickupDate);
  r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: lorry.id, dropAddress: "", loadKg: -5 }, k.token);
  t("TR-13 missing address / bad load → 400 with fields", r.s === 400 && r.j.fields?.dropAddress && r.j.fields?.loadKg);
  r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: 999999 }, k.token);
  t("TR-14 unknown vehicle → 404", r.s === 404);

  // order that belongs to another farmer
  const hOrders = (await call("GET", `${F}/orders/farmer/${h.user.id}`, undefined, h.token)).j.data || [];
  const hOpen = hOrders.find((x) => ["Pending", "Confirmed"].includes(x.status));
  if (hOpen) {
    r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: lorry.id, orderId: hOpen.id }, k.token);
    t("TR-15 cannot book transport for another farmer's order", r.s === 404, JSON.stringify(r.j));
  } else t("TR-15 (skipped: no open order for Hirushi)", true);

  // ── Status flow ──
  r = await call("PATCH", `${F}/api/transport/requests/${bid}/status`, { status: "Completed" }, k.token);
  t("TR-16 Requested → Completed not allowed (409)", r.s === 409);
  r = await call("PATCH", `${F}/api/transport/requests/${bid}/status`, { status: "Confirmed" }, h.token);
  t("TR-17 another farmer cannot change my booking (404)", r.s === 404);
  r = await call("PATCH", `${F}/api/transport/requests/${bid}/status`, { status: "Confirmed" }, k.token);
  t("TR-18 Requested → Confirmed", r.s === 200 && r.j.data.status === "Confirmed");
  r = await call("PATCH", `${F}/api/transport/requests/${bid}/status`, { status: "Completed" }, k.token);
  t("TR-19 Confirmed → Completed", r.s === 200 && r.j.data.status === "Completed");
  r = await call("PATCH", `${F}/api/transport/requests/${bid}/status`, { status: "Cancelled" }, k.token);
  t("TR-20 a completed trip cannot be cancelled (409)", r.s === 409);

  r = await call("GET", `${F}/api/transport/requests`, undefined, k.token);
  t("TR-21 my bookings list", r.s === 200 && r.j.data.some((x) => x.id === bid) && r.j.data.every((x) => x.driver && x.pickupDate));

  // ── Seeded booking for Ovini's order + buyer notification ──
  const seeded = r.j.data.find((x) => x.orderId && x.status === "Confirmed");
  t("TR-22 seeded booking for a buyer order exists", !!seeded && seeded.buyerName === "Ovini Galathure", JSON.stringify(seeded || {}).slice(0, 150));
  r = await call("GET", `${B}/notifications`, undefined, o.token);
  t("TR-23 buyer was told transport is arranged", r.s === 200 && r.j.data.some((n) => n.title === "Transport arranged"));
  if (seeded) {
    r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: lorry.id, orderId: seeded.orderId, dropDistrict: "Kandy" }, k.token);
    t("TR-24 second booking for the same order → 409", r.s === 409, r.j.error);
  }

  // ── Ride apps (PickMe Truck / Uber links) ──
  r = await call("GET", `${F}/api/transport/providers?dropDistrict=Colombo`, undefined, k.token);
  const apps = r.j.meta?.rideApps || [];
  const uber = apps.find((a) => a.id === "uber");
  t("TR-25 ride-app links: PickMe Truck + Uber with the route filled in",
    apps.some((a) => a.id === "pickme" && /^https:\/\/pickme\.lk\//.test(a.url)) &&
    uber && uber.url.startsWith("https://m.uber.com/ul/?") && uber.url.includes("dropoff%5Blatitude%5D=6.9271"), JSON.stringify(apps));

  // ── Driver confirmation link (driver has no account) ──
  r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: lorry.id, note: "<script>alert(1)</script> gate 2" }, k.token);
  const link = r.j.data?.driverLink;
  t("TR-26 a new booking has a secret driver link", r.s === 201 && /\/t\/[A-Za-z0-9_-]{20,64}$/.test(link || ""), link);
  const path = link ? new URL(link).pathname : "/t/none";
  let page = await fetch(`${F}${path}`);
  let html = await page.text();
  t("TR-27 driver opens the link: trip page with Accept / Decline", page.status === 200 && /Accept this trip/.test(html) && html.includes(lorry.driverName.split(" ")[0]));
  t("TR-28 page escapes farmer text (no script injection)", !html.includes("<script>alert(1)</script>") && html.includes("&lt;script&gt;"));
  const g1 = await fetch(`${F}/t/bad`), g2 = await fetch(`${F}/t/${"A".repeat(32)}`);
  t("TR-29 wrong / unknown link → 404", g1.status === 404 && g2.status === 404, `${g1.status} ${g2.status}`);

  page = await fetch(`${F}${path}/accept`, { method: "POST", redirect: "manual" });
  const after = (await call("GET", `${F}/api/transport/requests`, undefined, k.token)).j.data.find((x) => x.driverLink === link);
  t("TR-30 driver taps Accept → booking Confirmed in the app", page.status === 303 && after?.status === "Confirmed" && after?.driverResponse === "Accepted", `${page.status} ${after?.status}`);
  r = await call("GET", `${F}/api/notifications`, undefined, k.token);
  const notes = r.j.data || r.j.notifications || [];
  t("TR-31 farmer is notified that the driver accepted", r.s === 200 && notes.some((n) => /Driver accepted/.test(n.title)), JSON.stringify(r.j).slice(0, 150));
  await fetch(`${F}${path}/decline`, { method: "POST", redirect: "manual" });
  const still = (await call("GET", `${F}/api/transport/requests`, undefined, k.token)).j.data.find((x) => x.driverLink === link);
  t("TR-32 an answered link cannot be changed again", still?.status === "Confirmed");

  r = await call("POST", `${F}/api/transport/requests`, { ...base, transporterId: lorry.id }, k.token);
  const link2 = r.j.data?.driverLink;
  await fetch(`${F}${new URL(link2).pathname}/decline`, { method: "POST", redirect: "manual" });
  const declined = (await call("GET", `${F}/api/transport/requests`, undefined, k.token)).j.data.find((x) => x.driverLink === link2);
  t("TR-33 driver taps Decline → booking Cancelled", declined?.status === "Cancelled" && declined?.driverResponse === "Declined");
  // tidy up: the accepted test trip is marked completed so it does not stay "active"
  if (after?.id) await call("PATCH", `${F}/api/transport/requests/${after.id}/status`, { status: "Completed" }, k.token);

  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
