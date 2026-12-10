// testing/integration/it_ai_nokey.test.js — INTEGRATION: AI assistant when no Claude API key is configured.
// Separate file because the key is read once when the farmer-service starts.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../helpers/harness");

let svc, ml;
test.before(async () => {
  ml = await H.startFakeMl();
  delete process.env.ANTHROPIC_API_KEY;
  H.db.on(/COUNT\(\*\)::int AS n FROM transporters/, [{ n: 8 }]);
  svc = await H.loadService("farmer-service", { ML_SERVICE_URL: ml.url });
});
test.after(async () => { await svc.close(); await ml.close(); });

test("IT_008 FreshBot without an API key gives a clear 503 message (no crash, no call to Claude)", async () => {
  H.setClaudeStub(async () => { throw new Error("Claude must not be called"); });
  const r = await H.call(svc.base, "POST", "/api/ai/chat", { token: H.token("farmer", 1), json: { messages: [{ role: "user", content: "Hello" }] } });
  assert.equal(r.status, 503);
  assert.equal(r.json.error, "AI features are not configured. Add ANTHROPIC_API_KEY to Backend/farmer-service/.env and restart the service.");
  assert.equal(H.claudeCalls.length, 0);
  H.actual("IT-008", `HTTP 503 "${r.json.error.slice(0, 40)}…", Claude API not called`);
});
