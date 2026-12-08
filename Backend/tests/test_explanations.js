// Checks Claude's selling explanations against the verdicts computed in code
// (supervisor comment 6.5 / evaluation criterion "Explanations").
//
// Usage (needs a real key; costs a few cents):
//   cd Backend/farmer-service
//   set ANTHROPIC_API_KEY=sk-ant-...      (Windows)   |  export ANTHROPIC_API_KEY=...  (macOS/Linux)
//   node ../tests/test_explanations.js
//
// For each case the script sends the same system prompt the app uses, then checks:
//   1. verdict_match  – the explanation states the computed verdict (and no other verdict)
//   2. no_new_numbers – every number in the English part also appears in the input data
// Results are written to tests/explanation_results.json and printed as a table
// that can be copied into Table 6.x of the thesis. Read each explanation yourself too.

const fs = require("fs");
const path = require("path");
const { computeVerdict } = require("../farmer-service/utils/sellingRules");

const KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-5";
if (!KEY) { console.error("Set ANTHROPIC_API_KEY first."); process.exit(1); }

// Same prompt as routes/aiChat.js (read from the file so the test cannot drift)
const src = fs.readFileSync(path.join(__dirname, "../farmer-service/routes/aiChat.js"), "utf8");
const SELLING_SYSTEM_PROMPT = src.match(/const SELLING_SYSTEM_PROMPT = `([\s\S]*?)`;/)[1];

const CASES = [
  { vegetable: "Carrot",  district: "Kurunegala", price: 220, daysListed: 1, trend: "up",     demand: "High" },
  { vegetable: "Cabbage", district: "Kandy",      price: 110, daysListed: 2, trend: "stable", demand: "Medium" },
  { vegetable: "Onion",   district: "Colombo",    price: 300, daysListed: 5, trend: "down",   demand: "Medium" },
  { vegetable: "Potato",  district: "Badulla",    price: 280, daysListed: 4, trend: "up",     demand: "Low" },
  { vegetable: "Brinjal", district: "Ampara",     price: 180, daysListed: 6, trend: "stable", demand: "High" },
];
const WORDS = { SELL_NOW: /sell now|sell today|sell immediately/i, WAIT: /\bwait\b|hold/i, FIND_BUYER: /find (a )?buyer|buyer matching/i };

(async () => {
  const out = [];
  for (const c of CASES) {
    const v = computeVerdict(c);
    const line = `- ${c.vegetable} (${c.district}), Rs.${c.price}/kg, listed ${c.daysListed} day(s), price trend ${c.trend}, demand ${c.demand} -> VERDICT: ${v.verdict}. Reason: ${v.reason}`;
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 600, system: SELLING_SYSTEM_PROMPT,
        messages: [{ role: "user", content: `Here are my listings with their decided verdicts:\n${line}\n\nExplain these to me.` }] }),
    });
    const body = await res.json();
    const text = body.content?.[0]?.text || JSON.stringify(body);
    const english = text.replace(/[඀-෿]/g, "");
    const others = Object.keys(WORDS).filter(k => k !== v.verdict && WORDS[k].test(english) && !WORDS[v.verdict].test(english));
    const verdictMatch = WORDS[v.verdict].test(english) && others.length === 0;
    const allowed = new Set((line.match(/\d+(\.\d+)?/g) || []));
    const extra = (english.match(/\d+(\.\d+)?/g) || []).filter(n => !allowed.has(n));
    out.push({ case: `${c.vegetable}, ${c.daysListed} d, ${c.trend}, ${c.demand}`, verdict: v.verdict,
      verdict_match: verdictMatch, no_new_numbers: extra.length === 0, extra_numbers: extra, explanation: text });
    console.log(`${c.vegetable.padEnd(8)} ${v.verdict.padEnd(10)} verdict_match=${verdictMatch} no_new_numbers=${extra.length === 0}${extra.length ? " (" + extra.join(",") + ")" : ""}`);
  }
  fs.writeFileSync(path.join(__dirname, "explanation_results.json"), JSON.stringify(out, null, 2));
  console.log(`\n${out.filter(o => o.verdict_match && o.no_new_numbers).length}/${out.length} explanations passed both checks.`);
})();
