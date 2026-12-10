// testing/frontend/ut_frontend.test.mjs — FRONTEND UNIT TESTS (UT_027 – UT_030)
// The mobile app (Expo / React Native) has no Jest set-up, so these tests use
// Node's built-in test runner on the app's plain-JavaScript logic files:
//   Froentend/utils/validation.js  (form rules used by Login, Register, Add listing, Checkout)
//   Froentend/utils/advice.js      (selling-advice label, auth header)
// Screens themselves (buttons, navigation) are covered by Froentend/e2e-tests.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const H = require("../helpers/harness.js");
const here = path.dirname(fileURLToPath(import.meta.url));
const FE = path.resolve(here, "..", "..", "Froentend", "utils");
const { is, msg, collect, normalizeMobile, formatRs, todayISO } = await import(pathToFileURL(path.join(FE, "validation.js")));
const { adviceLabel, authHeaders } = await import(pathToFileURL(path.join(FE, "advice.js")));

test("UT_027 Login/Register form validation (email, password, mobile, NIC, empty fields)", () => {
  assert.equal(is.email("nimal@gmail.com"), true);
  assert.equal(is.email(""), false);
  assert.equal(is.email("nimal@gmail"), false);
  assert.equal(is.password("Farmer123"), true);
  assert.equal(is.password(""), false);
  assert.equal(is.password("password"), false);
  assert.equal(is.mobile("0771234567"), true);
  assert.equal(is.mobile("12345"), false);
  assert.equal(is.nic("901234567V"), true);
  assert.equal(normalizeMobile("+94 77 123 4567"), "0771234567");
  H.actual("UT-027", "valid email/password/mobile/NIC accepted; empty, 'nimal@gmail', 'password', '12345' rejected; +94 77 123 4567 → 0771234567");
});

test("UT_028 Add-listing form: quantity (max 2 decimals), price, vegetable name, harvest date", () => {
  assert.equal(is.quantity("10.5"), true);
  assert.equal(is.quantity("10.555"), false);
  assert.equal(is.quantity(""), false);
  assert.equal(is.price(""), false);
  assert.equal(is.price("250"), true);
  assert.equal(is.vegetableName("Carrot"), true);
  assert.equal(is.vegetableName("C"), false);
  assert.equal(is.vegetableName("Carrot123"), false);
  assert.equal(is.harvestDate(todayISO(0)), true);
  assert.equal(is.harvestDate(todayISO(5)), false);
  H.actual("UT-028", "10.5 kg ok, 10.555 and empty rejected; empty price rejected; 'C' and 'Carrot123' rejected; future harvest date rejected");
});

test("UT_029 collect(): one error message per field, shown under the field", () => {
  const errors = collect([
    ["email", is.email("x"), msg.email],
    ["email", false, "second message ignored"],
    ["password", is.password("Farmer123"), msg.password],
    ["district", false, msg.district],
  ]);
  assert.deepEqual(errors, { email: "Enter a valid email, e.g. name@example.com.", district: "Select your district." });
  assert.deepEqual(collect([["email", true, msg.email]]), {});
  H.actual("UT-029", "errors = {email: 'Enter a valid email, e.g. name@example.com.', district: 'Select your district.'}; valid form → {}");
});

test("UT_030 adviceLabel(), authHeaders() and formatRs() used by the screens", () => {
  assert.equal(adviceLabel({ verdict: "SELL_NOW" }), "Sell now");
  assert.equal(adviceLabel({ verdict: "FIND_BUYER" }), "Find a buyer");
  assert.equal(adviceLabel({ verdict: "WAIT", waitDays: 2 }), "Wait ~2 days");
  assert.equal(adviceLabel(null), "—");
  assert.equal(authHeaders("abc").Authorization, "Bearer abc");
  assert.equal(authHeaders(null).Authorization, undefined);
  assert.match(formatRs(8800), /^Rs\. 8,800$/);
  assert.equal(formatRs(null), "Rs. 0");
  H.actual("UT-030", "SELL_NOW→'Sell now', WAIT 2→'Wait ~2 days', null→'—'; Bearer header only with token; formatRs(8800)='Rs. 8,800', null→'Rs. 0'");
});
