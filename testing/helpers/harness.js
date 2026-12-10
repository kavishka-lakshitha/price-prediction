// testing/helpers/harness.js
// Shared tools for the Node.js tests (unit, API, integration).
//
//  • loadService("farmer-service" | "buyer-service")  starts the REAL server.js of a
//    service on a free port, with PostgreSQL replaced by helpers/fakePg.js.
//    Your source code is not changed: the fake is put in Node's module cache.
//  • No internet: outside calls (Claude API, OSRM, weather) are blocked or answered
//    by a stub, unless RUN_LIVE_TESTS=1.
//  • actual(id, text) records the "Actual Result" written into the Excel file.
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const TESTING = path.resolve(__dirname, "..");
const ROOT = path.resolve(TESTING, "..");
const BACKEND = path.join(ROOT, "Backend");
const ML_DIR = path.join(ROOT, "ML Services");
const FRONTEND = path.join(ROOT, "Froentend");
const REPORTS = process.env.FL_REPORT_DIR || path.join(TESTING, "reports");
const TEST_DATA = path.join(TESTING, "test_data");

const JWT_SECRET = "test-only-secret-not-used-anywhere-else";
const BASE_ENV = {
  JWT_SECRET,
  NODE_ENV: "test",
  ROUTING_API: "off",               // no OSRM calls unless a test turns it on
  REQUIRE_EMAIL_VERIFICATION: "false",
  SMTP_USER: "", SMTP_PASS: "",     // never send real email
  PAYHERE_MERCHANT_ID: "1211149",
  PAYHERE_MERCHANT_SECRET: "test-merchant-secret",
  PAYHERE_SANDBOX: "true",
  DB_USER: "test", DB_HOST: "127.0.0.1", DB_NAME: "not_used", DB_PASSWORD: "x",
};

// ── "Actual Result" recorder ────────────────────────────────────────────────
const actuals = {};
function actual(id, text) { actuals[id] = String(text).replace(/\s+/g, " ").trim().slice(0, 300); }
process.on("exit", () => {
  if (!Object.keys(actuals).length) return;
  const dir = path.join(REPORTS, "actual");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `node_${path.basename(process.argv[1] || "run").replace(/\W+/g, "_")}_${process.pid}.json`);
  fs.writeFileSync(file, JSON.stringify(actuals, null, 1));
});

// ── network guard: tests never reach the internet ───────────────────────────
const realFetch = globalThis.fetch;
let claudeStub = null;
const claudeCalls = [];
function setClaudeStub(fn) { claudeStub = fn; claudeCalls.length = 0; }
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(String(url));
  if (["127.0.0.1", "localhost", "::1", "[::1]"].includes(u.hostname)) return realFetch(url, opts);
  if (process.env.RUN_LIVE_TESTS === "1") return realFetch(url, opts);
  if (u.hostname === "api.anthropic.com" && claudeStub) {
    claudeCalls.push({ url: String(url), headers: opts.headers || {}, body: JSON.parse(opts.body || "{}") });
    const { status = 200, body } = await claudeStub(JSON.parse(opts.body || "{}"));
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  }
  throw new TypeError(`fetch failed (test mode: no internet for ${u.hostname})`);
};

// ── fake PostgreSQL ─────────────────────────────────────────────────────────
const fakePg = require("./fakePg");
function mockPg(serviceDir) {
  const pgPath = require.resolve("pg", { paths: [serviceDir] });
  require.cache[pgPath] = { id: pgPath, filename: pgPath, loaded: true, exports: fakePg, children: [], paths: [] };
}

/** Starts Backend/<service>/server.js on a free port. Returns { base, close }. */
function loadService(service, env = {}) {
  const dir = path.join(BACKEND, service);
  Object.assign(process.env, BASE_ENV, env);
  mockPg(dir);
  const express = require(require.resolve("express", { paths: [dir] }));
  const original = express.application.listen;
  const quiet = console.log;
  console.log = () => {};                       // hide start-up banners
  return new Promise((resolve, reject) => {
    express.application.listen = function () {
      express.application.listen = original;
      const server = http.createServer(this);
      server.listen(0, "127.0.0.1", () => {
        console.log = quiet;
        const base = `http://127.0.0.1:${server.address().port}`;
        resolve({ base, server, close: () => new Promise((r) => server.close(() => r())) });
      });
      return server;
    };
    try { require(path.join(dir, "server.js")); } catch (e) { console.log = quiet; reject(e); }
  });
}

/** Loads one backend module (for unit tests) with PostgreSQL mocked. */
function requireBackend(service, rel, env = {}) {
  Object.assign(process.env, BASE_ENV, env);
  mockPg(path.join(BACKEND, service));
  return require(path.join(BACKEND, service, rel));
}

function token(role, id, secret = JWT_SECRET) {
  const jwt = require(require.resolve("jsonwebtoken", { paths: [path.join(BACKEND, "farmer-service")] }));
  return jwt.sign({ id, role }, secret, { expiresIn: "1h" });
}

/** Small HTTP client: call(base, "POST", "/path", { token, json, raw, form, headers }) */
async function call(base, method, p, { token: t, json, raw, form, headers = {} } = {}) {
  const h = { ...headers };
  let body;
  if (t) h.Authorization = `Bearer ${t}`;
  if (json !== undefined) { h["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  if (raw !== undefined) { body = raw; if (!h["Content-Type"]) h["Content-Type"] = "application/json"; }
  if (form !== undefined) body = form;
  const res = await realFetch(base + p, { method, headers: h, body, redirect: "manual" });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* HTML or empty */ }
  return { status: res.status, json: data, text, headers: res.headers };
}

// ── ML service: a fake one for API tests, the real one for integration tests ─
const META = JSON.parse(fs.readFileSync(path.join(ML_DIR, "model", "model_meta.json"), "utf8"));
const mlMeta = () => ({
  vegetables: META.vegetables, markets: META.markets, price_types: META.price_types,
  horizons_weeks: [1, 2, 4], district_market: META.district_market,
  test_mae: META.test_mae, range_coverage: META.range_coverage,
});
function fakeForecast(vegetable, market, priceType, { last = 300, change = 5, outdated = false } = {}) {
  const week = (k) => new Date(Date.UTC(2026, 11, 7 + 7 * k)).toISOString().slice(0, 10);
  return {
    vegetable, market, price_type: priceType, source: "market_data", last_price: last,
    data_as_of: week(-1), weeks_since_data: outdated ? 9 : 1, is_outdated: outdated, range_coverage: 0.8,
    forecasts: [1, 2, 4].map((h) => {
      const p = Math.round(last * (1 + (change * h) / 100) * 100) / 100;
      return { horizon_weeks: h, week: week(h - 1), predicted_price: p, low: Math.round(p * 0.85), high: Math.round(p * 1.15),
               change_pct: change * h, typical_error: 40, typical_error_pct: 12 };
    }),
    recent_prices: Array.from({ length: 12 }, (_, i) => ({ week: week(i - 12), price: last - 12 + i })),
    seasonal: null,
  };
}
/** In-process fake ML API. handler(pathname, query, body) may override answers. */
function startFakeMl(handler = () => null) {
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    let body = "";
    for await (const c of req) body += c;
    const q = Object.fromEntries(u.searchParams);
    let out = await handler(u.pathname, q, body ? JSON.parse(body) : null);
    if (!out) {
      if (u.pathname === "/meta") out = { status: 200, body: mlMeta() };
      else if (u.pathname === "/forecast") out = { status: 200, body: fakeForecast(q.vegetable, q.market, q.price_type) };
      else out = { status: 404, body: { detail: "Not Found" } };
    }
    res.writeHead(out.status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(out.body));
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () =>
    r({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((d) => server.close(d)) })));
}

function mlPython() {
  if (process.env.ML_PYTHON) return process.env.ML_PYTHON;
  const win = path.join(ML_DIR, ".venv", "Scripts", "python.exe");
  const nix = path.join(ML_DIR, ".venv", "bin", "python");
  return fs.existsSync(win) ? win : fs.existsSync(nix) ? nix : "python";
}
/** Starts the REAL ML service (uvicorn predict_api:app) on a free port. Read-only. */
async function startRealMl(port = 18000 + Math.floor(Math.random() * 1000)) {
  const proc = spawn(mlPython(), ["-m", "uvicorn", "predict_api:app", "--host", "127.0.0.1", "--port", String(port), "--log-level", "warning"],
    { cwd: ML_DIR, env: { ...process.env, FRESHLANKA_TODAY: process.env.FRESHLANKA_TODAY || "", ML_ADMIN_KEY: "" }, stdio: "ignore" });
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 240; i++) {
    try { const r = await realFetch(url + "/"); if (r.ok) return { url, proc, stop: () => proc.kill() }; } catch { /* not up yet */ }
    if (proc.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  proc.kill();
  throw new Error("The ML service did not start (check ML Services/.venv)");
}

const today = (offset = 0) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };

module.exports = {
  ROOT, BACKEND, ML_DIR, FRONTEND, TESTING, REPORTS, TEST_DATA, JWT_SECRET, BASE_ENV,
  db: fakePg.db, loadService, requireBackend, token, call, actual, realFetch,
  setClaudeStub, claudeCalls, startFakeMl, startRealMl, fakeForecast, mlMeta, META, today,
};
