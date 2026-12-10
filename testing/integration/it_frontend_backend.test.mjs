// testing/integration/it_frontend_backend.test.mjs — INTEGRATION: the mobile app's form rules
// (Froentend/utils/validation.js) and the server's rules (Backend/shared/validation.js) must agree,
// otherwise the app would accept data that the API then rejects (or the other way round).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const H = require("../helpers/harness.js");
const here = path.dirname(fileURLToPath(import.meta.url));
const app = await import(pathToFileURL(path.resolve(here, "..", "..", "Froentend", "utils", "validation.js")));
const server = H.requireBackend("farmer-service", "../shared/validation.js");

const CASES = {
  email: ["nimal@gmail.com", "NIMAL@GMAIL.COM", "nimal@gmail", "", " x@y.lk ", "a@b.c", null],
  password: ["Farmer123", "farmer", "12345678", "Ab1", "a1".repeat(36), "a1".repeat(37), 12345678],
  nic: ["901234567V", "901234567x", "199012345678", "9012345", "ABC"],
  mobile: ["0771234567", "+94771234567", "771234567", "0112345678", "07712345678", "077-123-4567"],
  name: ["Nimal", "නිමල්", "N", "Nimal2", "O'Neil", ""],
  price: ["250", "0", "-1", "100000", "100001", "abc"],
};

test("IT_010 Mobile app form rules and server rules give the same answer", () => {
  let n = 0;
  for (const [rule, inputs] of Object.entries(CASES)) {
    for (const v of inputs) {
      assert.equal(app.is[rule](v), server.rules[rule](v), `${rule}(${JSON.stringify(v)})`);
      n++;
    }
  }
  assert.equal(app.normalizeMobile("+94 77 123 4567"), server.normalizeMobile("+94 77 123 4567"));
  assert.deepEqual(app.DISTRICTS, server.DISTRICTS);
  assert.deepEqual(app.CATEGORIES, server.CATEGORIES);
  H.actual("IT-010", `${n} inputs across 6 rules gave the same result in the app and the server; districts, categories and mobile format identical`);
});
