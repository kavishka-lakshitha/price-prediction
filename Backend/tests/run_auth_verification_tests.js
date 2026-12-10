// tests/run_auth_verification_tests.js — email verification + Google sign-in (server side)
//
// Needs: farmer-service running on :5002 with REQUIRE_EMAIL_VERIFICATION not set
// to "false", NODE_ENV not "production" (so codes come back as devCode), and
// migration 008 applied.   Run:  node tests/run_auth_verification_tests.js
const path = require("path");
require(path.join(__dirname, "../farmer-service/node_modules/dotenv")).config({ path: path.join(__dirname, "../farmer-service/.env") });
const jwt = require(path.join(__dirname, "../farmer-service/node_modules/jsonwebtoken"));

const F = process.env.FARMER_URL || "http://localhost:5002";
const u = Date.now() % 1e8;
let pass = 0, fail = 0;
const t = (name, ok, extra = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + extra}`); };
async function call(method, url, body, opts = {}) {
  const r = await fetch(url, { method, redirect: "manual", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, ...opts });
  let j = {}; try { j = await r.clone().json(); } catch {}
  return { s: r.status, j, h: r.headers };
}
const farmer = (n, extra = {}) => ({ firstName: "Sunil", lastName: "Bandara", nic: `1991${String(u + n).padStart(8, "0")}`, phone: "0771234567",
  email: `sunil${u}${n}@farm.lk`, district: "Kandy", password: "Farmer123", ...extra });
const buyer = (n, extra = {}) => ({ firstName: "Kasun", lastName: "Perera", bizName: "Green Grocers", bizReg: `PV/${u}${n}/2024`, bizType: "Supermarket",
  phone: "0711234567", email: `kasun${u}${n}@shop.lk`, district: "Colombo", password: "Buyer1234", ...extra });

(async () => {
  // ── Email verification: farmer ──
  let r = await call("POST", `${F}/api/auth/farmer`, farmer(1));
  t("EV-01 register farmer → 201 needsVerification, no token", r.s === 201 && r.j.needsVerification === true && !r.j.token, JSON.stringify(r.j));
  t("EV-02 user object has no secrets", r.j.user && !("password" in r.j.user) && !("email_verify_code_hash" in r.j.user));
  const code1 = r.j.devCode;
  t("EV-03 dev code returned when SMTP not set", /^\d{6}$/.test(code1 || ""), JSON.stringify(r.j));

  r = await call("POST", `${F}/api/auth/login/farmer`, { email: farmer(1).email, password: "Farmer123" });
  t("EV-04 login before verifying → 403 EMAIL_NOT_VERIFIED", r.s === 403 && r.j.code === "EMAIL_NOT_VERIFIED", JSON.stringify(r.j));

  r = await call("POST", `${F}/api/auth/verify-email`, { role: "farmer", email: farmer(1).email, code: code1 === "000000" ? "111111" : "000000" });
  t("EV-05 wrong code → 400 with attempts left", r.s === 400 && /attempt/.test(r.j.error), JSON.stringify(r.j));

  r = await call("POST", `${F}/api/auth/verify-email`, { role: "farmer", email: farmer(1).email, code: "12ab" });
  t("EV-06 malformed code → 400", r.s === 400);

  r = await call("POST", `${F}/api/auth/resend-verification`, { role: "farmer", email: farmer(1).email });
  const code2 = r.j.devCode;
  t("EV-07 resend → new code", r.s === 200 && /^\d{6}$/.test(code2 || ""), JSON.stringify(r.j));

  if (code2 !== code1) {
    r = await call("POST", `${F}/api/auth/verify-email`, { role: "farmer", email: farmer(1).email, code: code1 });
    t("EV-08 old code no longer works after resend", r.s === 400, JSON.stringify(r.j));
  } else t("EV-08 old code no longer works after resend (same code by chance, skipped)", true);

  r = await call("POST", `${F}/api/auth/verify-email`, { role: "farmer", email: farmer(1).email, code: code2 });
  t("EV-09 correct code → token + verified user", r.s === 200 && r.j.token && r.j.user?.email_verified === true, JSON.stringify(r.j));

  r = await call("POST", `${F}/api/auth/verify-email`, { role: "farmer", email: farmer(1).email, code: code2 });
  t("EV-10 code cannot be used twice", r.s === 400 && r.j.code === "ALREADY_VERIFIED", JSON.stringify(r.j));

  r = await call("POST", `${F}/api/auth/login/farmer`, { email: farmer(1).email, password: "Farmer123" });
  t("EV-11 login after verifying → 200 token", r.s === 200 && r.j.token);

  r = await call("POST", `${F}/api/auth/resend-verification`, { role: "farmer", email: `nobody${u}@x.lk` });
  t("EV-12 resend for unknown email → same generic reply (no account guessing)", r.s === 200 && !r.j.devCode);

  // ── Email verification: buyer + lockout ──
  r = await call("POST", `${F}/api/auth/buyer`, buyer(1));
  t("EV-13 register buyer → needsVerification", r.s === 201 && r.j.needsVerification && r.j.role === "buyer", JSON.stringify(r.j));
  const bcode = r.j.devCode;
  const wrong = bcode === "999999" ? "888888" : "999999";
  for (let i = 0; i < 5; i++) await call("POST", `${F}/api/auth/verify-email`, { role: "buyer", email: buyer(1).email, code: wrong });
  r = await call("POST", `${F}/api/auth/verify-email`, { role: "buyer", email: buyer(1).email, code: bcode });
  t("EV-14 after 5 wrong codes even the right one is refused (429)", r.s === 429, JSON.stringify(r.j));
  r = await call("POST", `${F}/api/auth/resend-verification`, { role: "buyer", email: buyer(1).email });
  r = await call("POST", `${F}/api/auth/verify-email`, { role: "buyer", email: buyer(1).email, code: r.j.devCode });
  t("EV-15 new code after lockout works", r.s === 200 && r.j.token, JSON.stringify(r.j));

  // ── Google sign-in (server side) ──
  r = await call("GET", `${F}/api/auth/google/config`);
  t("GS-01 /google/config answers", r.s === 200 && typeof r.j.enabled === "boolean");
  const enabled = r.j.enabled;

  r = await call("GET", `${F}/api/auth/google/start?role=farmer&returnTo=${encodeURIComponent("https://evil.example/steal")}`);
  t("GS-02 start refuses a non-app return address", r.s === 400);

  r = await call("GET", `${F}/api/auth/google/start?role=buyer&returnTo=${encodeURIComponent("exp://localhost:8081/--/google-auth")}`);
  const loc = r.h.get("location") || "";
  if (enabled) t("GS-03 start → redirect to Google account picker", r.s === 302 && loc.startsWith("https://accounts.google.com/o/oauth2/v2/auth") && /state=/.test(loc), loc);
  else t("GS-03 start without Google keys → back to app with a clear error", r.s === 302 && loc.startsWith("exp://") && /status=error/.test(loc), loc);

  r = await call("GET", `${F}/api/auth/google/callback?code=x&state=forged`);
  t("GS-04 callback with forged state → 400", r.s === 400);

  const st = jwt.sign({ purpose: "google-state", role: "farmer", returnTo: "exp://localhost:8081/--/google-auth" }, process.env.JWT_SECRET, { expiresIn: "5m" });
  r = await call("GET", `${F}/api/auth/google/callback?error=access_denied&state=${encodeURIComponent(st)}`);
  t("GS-05 user cancels on Google → back to app status=cancelled", r.s === 302 && /status=cancelled/.test(r.h.get("location") || ""));

  // New Google user finishes sign-up with a ticket (what /google/callback hands the app)
  const gEmail = `ganga${u}@gmail.com`;
  const ticket = jwt.sign({ purpose: "google-signup", role: "farmer", email: gEmail, sub: `g${u}`, firstName: "Ganga", lastName: "Silva" }, process.env.JWT_SECRET, { expiresIn: "30m" });
  r = await call("POST", `${F}/api/auth/farmer`, farmer(2, { email: "ignored@x.lk", password: undefined, googleTicket: ticket }));
  t("GS-06 Google sign-up: no password needed, email from Google, verified, token", r.s === 201 && r.j.token && r.j.user?.email === gEmail && r.j.user?.email_verified === true, JSON.stringify(r.j));

  r = await call("POST", `${F}/api/auth/buyer`, buyer(2, { password: undefined, googleTicket: ticket }));
  t("GS-07 farmer ticket cannot create a buyer account", r.s === 400, JSON.stringify(r.j));

  r = await call("POST", `${F}/api/auth/farmer`, farmer(3, { password: undefined, googleTicket: "not-a-ticket" }));
  t("GS-08 fake ticket → 400", r.s === 400);

  const forged = jwt.sign({ purpose: "google-signup", role: "farmer", email: `x${u}@gmail.com`, sub: "s" }, "wrong-secret");
  r = await call("POST", `${F}/api/auth/farmer`, farmer(4, { password: undefined, googleTicket: forged }));
  t("GS-09 ticket signed with another key → 400", r.s === 400);

  r = await call("POST", `${F}/api/auth/farmer`, farmer(5, { password: undefined }));
  t("GS-10 normal sign-up still requires a password", r.s === 400 && r.j.fields?.password, JSON.stringify(r.j));

  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
