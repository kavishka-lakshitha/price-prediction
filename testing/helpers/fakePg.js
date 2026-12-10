// testing/helpers/fakePg.js
// A stand-in for the "pg" package, so the backend can be tested WITHOUT a real
// PostgreSQL database (nothing is read from or written to your real data).
//
// Each test says which SQL it expects and what the "database" answers:
//   db.on(/FROM farmers WHERE email/, [{ id: 1, email: "a@b.lk", ... }])
//   db.on(/INSERT INTO orders/, (sql, params) => [{ id: 7, ... }])
//   db.on(/SELECT 1/, new Error("db down"))           // make a query fail
// Any SQL without a rule returns no rows. Every query is logged in db.log so a
// test can check WHAT the backend sent (e.g. that an UPDATE ... 'Paid' happened).

const rules = [];
const log = [];

function toResult(out) {
  if (out && Array.isArray(out.rows)) return { rowCount: out.rows.length, ...out };
  const rows = Array.isArray(out) ? out : out == null ? [] : [out];
  return { rows, rowCount: rows.length };
}

async function run(text, params) {
  const sql = typeof text === "string" ? text : text && text.text;
  log.push({ sql, params: params || (text && text.values) || [] });
  for (const r of rules) {
    if (r.match.test(sql)) {
      if (r.once && r.used) continue;
      r.used = true;
      if (r.answer instanceof Error) throw r.answer;
      const out = typeof r.answer === "function" ? await r.answer(sql, params || []) : r.answer;
      if (out instanceof Error) throw out;
      return toResult(out);
    }
  }
  return { rows: [], rowCount: 0 };
}

class Pool {
  constructor() {}
  query(text, params) { return run(text, params); }
  async connect() { return { query: (t, p) => run(t, p), release() {} }; }
  on() { return this; }
  async end() {}
}

const db = {
  /** Add a rule. Rules added later are checked first, so a test can override defaults. */
  on(match, answer, { once = false } = {}) { rules.unshift({ match, answer, once, used: false }); return db; },
  reset() { rules.length = 0; log.length = 0; },
  log,
  /** SQL statements sent so far that match a pattern */
  sent(match) { return log.filter((q) => match.test(q.sql)); },
};

module.exports = { Pool, Client: Pool, types: { setTypeParser() {}, builtins: {} }, db };
