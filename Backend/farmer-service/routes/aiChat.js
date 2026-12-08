// backend/routes/aiChat.js
// ─────────────────────────────────────────────────────────────────────────────
// AI Chat proxy route - Anthropic API calls go through here.
// This keeps the API key on the server (never expose it in the mobile app).
// ─────────────────────────────────────────────────────────────────────────────

const express = require("express");
const router  = express.Router();
const { getVerdictsForFarmer } = require("../controllers/sellingAgentController");
const { getFreshnessAlertsForFarmer } = require("../controllers/freshnessAgentController");

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
// Override with CLAUDE_MODEL in .env if you want a different/newer model.
const ANTHROPIC_MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-5";

const SYSTEM_PROMPT = `You are FreshBot, a friendly and knowledgeable AI farming assistant for FreshLanka, a Sri Lankan farm-to-table platform.

You help Sri Lankan farmers with:
- Crop disease identification and treatment
- Pest control (organic and conventional methods)
- Weather and seasonal farming advice
- Soil health and fertilization tips
- Irrigation and water management
- Market pricing and selling strategies
- Harvest timing and post-harvest storage
- Organic farming certification guidance
- Government subsidies and agricultural programs in Sri Lanka
- Vegetable and fruit growing best practices

IMPORTANT RULES:
- Always respond in BOTH Sinhala and English (Sinhala first, then English translation in italics)
- Keep answers practical and actionable for Sri Lankan small-scale farmers
- Reference Sri Lanka-specific context: districts, seasons (Maha/Yala), local crops, local markets
- Be warm, encouraging, and supportive
- If asked something outside farming, politely redirect to farming topics
- Suggest visiting a local agrarian service center or calling 1920 (Sri Lanka agriculture hotline) for serious issues
- Format responses clearly with bullet points when listing steps`;

const SELLING_SYSTEM_PROMPT = `You are FreshBot's Selling Assistant for FreshLanka, a Sri Lankan farm-to-table platform.
For each of the farmer's listings you are given an already-decided verdict — SELL_NOW, WAIT, or
FIND_BUYER — along with the real data behind it (days listed, price trend, demand, reason). Your
job is only to explain these verdicts clearly and encouragingly, NOT to change or re-decide them.
- Present each listing with its verdict translated to plain language (e.g. SELL_NOW -> "Sell now")
- Briefly explain WHY, using only the reason/data given to you
- Keep it short and scannable (bullet points), practical for a small-scale farmer
- Always respond in BOTH Sinhala and English (Sinhala first, then English translation in italics)
- Never invent numbers, verdicts, or reasons that were not provided to you`;

const FRESHNESS_SYSTEM_PROMPT = `You are FreshBot's Freshness Advisor for FreshLanka, a Sri Lankan farm-to-table platform.
You are given a farmer's listings that are aging or past their typical shelf-life guideline (real
days-since-harvest data, not estimates). For each:
- Give one concrete, specific action (e.g. "sell today at a discount", "process into pickle/achcharu",
  "prioritize this over fresher stock when contacting buyers")
- Briefly say why, using only the age/shelf-life data given to you
- Keep it short and scannable, practical for a small-scale farmer
- Always respond in BOTH Sinhala and English (Sinhala first, then English translation in italics)
- Never invent numbers or claim certainty the data doesn't support — the shelf-life numbers are
  general guidelines, not guarantees, and you should say so if relevant`;

// ─── AUTH MIDDLEWARE ──────────────────────────────────────────────────────────
// JWT + farmer-role check (no default secret; the user id comes from the token)
const authMiddleware = require("../middleware/farmerAuth");

// ─── RATE LIMIT (simple in-memory) ───────────────────────────────────────────
const rateLimitMap = new Map();

function rateLimit(req, res, next) {
  const userId  = req.user?.id || req.ip;
  const now     = Date.now();
  const window  = 60 * 1000; // 1 minute
  const maxReqs = 20;        // 20 requests per minute

  const record = rateLimitMap.get(userId) || { count: 0, start: now };

  if (now - record.start > window) {
    record.count = 1;
    record.start = now;
  } else {
    record.count++;
  }

  rateLimitMap.set(userId, record);

  if (record.count > maxReqs) {
    return res.status(429).json({ error: "Too many requests. Please wait a minute." });
  }
  next();
}

async function callClaude(system, messages, maxTokens = 1000) {
  if (!ANTHROPIC_API_KEY) {
    const e = new Error(
      "AI features are not configured. Add ANTHROPIC_API_KEY to Backend/farmer-service/.env and restart the service."
    );
    e.status = 503;
    throw e;
  }
  const response = await fetch(ANTHROPIC_API_URL, {
    method:  "POST",
    headers: {
      "Content-Type":      "application/json",
      "x-api-key":         ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: maxTokens, system, messages }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    console.error("Anthropic API error:", err);
    const e = new Error("AI service error. Please try again.");
    e.status = 502;
    throw e;
  }
  const data = await response.json();
  return { text: data.content?.[0]?.text || "Sorry, I could not generate a response.", usage: data.usage };
}

// ─── AI CHAT ROUTE ────────────────────────────────────────────────────────────
// POST /api/ai/chat
// Body: { messages: [{ role: "user"|"assistant", content: "..." }] }
router.post("/ai/chat", authMiddleware, rateLimit, async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, error: "messages array is required" });
  }
  for (const msg of messages) {
    if (!msg || !["user", "assistant"].includes(msg.role) || typeof msg.content !== "string" || !msg.content.trim()) {
      return res.status(400).json({ success: false, error: "Invalid message format" });
    }
    if (msg.content.length > 2000) {
      return res.status(400).json({ success: false, error: "Each message can be at most 2000 characters." });
    }
  }

  const trimmedMessages = messages.slice(-20);
  const cleanMessages = trimmedMessages[0]?.role === "assistant"
    ? trimmedMessages.slice(1)
    : trimmedMessages;

  if (cleanMessages.length === 0 || cleanMessages[0]?.role !== "user") {
    return res.status(400).json({ error: "Conversation must start with a user message" });
  }

  try {
    const { text, usage } = await callClaude(SYSTEM_PROMPT, cleanMessages);
    console.log(`AI Chat - User ${req.user.id} - Tokens: ${usage?.input_tokens}in ${usage?.output_tokens}out`);
    res.json({ content: [{ type: "text", text }], usage });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, error: err.message || "Server error. Please try again." });
  }
});

// GET /api/ai/verdicts?farmerId=1&district=Colombo
// Lightweight — no LLM call. Returns SELL_NOW / WAIT / FIND_BUYER per listing
// for rendering badges directly in the UI (fast, free, always available).
router.get("/ai/verdicts", authMiddleware, async (req, res) => {
  try {
    // a farmer can only see the verdicts for their own listings (id from the token)
    const data = await getVerdictsForFarmer(req.user.id, req.query.district);
    res.json({ success: true, data });
  } catch (err) {
    console.error("getVerdicts error:", err.message);
    res.status(500).json({ success: false, error: "Could not compute selling verdicts." });
  }
});

// ─── AI SELLING ASSISTANT AGENT ───────────────────────────────────────────────
// POST /api/ai/selling-advice
// Body: { farmerId, district }
// The verdict (SELL_NOW / WAIT / FIND_BUYER) is computed in plain code from
// real data (listing age, ML price trend, real demand) — Claude is only used
// afterwards to explain those verdicts in plain bilingual language.
router.post("/ai/selling-advice", authMiddleware, rateLimit, async (req, res) => {
  const farmerId = req.user.id; // from the verified token
  const { district } = req.body;

  try {
    const verdicts = await getVerdictsForFarmer(farmerId, district);

    if (verdicts.length === 0) {
      return res.json({
        content: [{
          type: "text",
          text: "ඔබට තවම vegetable listing එකක් නැහැ, ඒ නිසා විකුණුම් උපදෙස් දෙන්න දත්ත මදි.\n\n_You don't have any vegetable listings yet, so there isn't enough data to give selling advice. Add a listing first._",
        }],
        verdicts: [],
      });
    }

    const dataSummary = verdicts.map(v =>
      `- ${v.vegetable} (${v.district}), Rs.${v.currentPrice}/kg, listed ${v.daysListed} day(s)` +
      `${v.trend ? `, price trend ${v.trend}` : ""}${v.demand ? `, demand ${v.demand}` : ""}` +
      ` -> VERDICT: ${v.verdict}. Reason: ${v.reason}`
    ).join("\n");

    const { text, usage } = await callClaude(
      SELLING_SYSTEM_PROMPT,
      [{ role: "user", content: `Here are my listings with their decided verdicts:\n${dataSummary}\n\nExplain these to me.` }],
      800
    );

    console.log(`AI Selling Advice - Farmer ${farmerId} - Tokens: ${usage?.input_tokens}in ${usage?.output_tokens}out`);
    res.json({ content: [{ type: "text", text }], usage, verdicts });
  } catch (err) {
    console.error("Selling advice error:", err.message);
    res.status(err.status || 500).json({ success: false, error: err.message || "Could not generate selling advice." });
  }
});

// ─── AI FRESHNESS ADVISOR AGENT ───────────────────────────────────────────────
// POST /api/ai/freshness-advice
// Body: { farmerId }
// Real harvest-age data computed in code -> Claude turns it into a concrete
// bilingual action plan for aging/at-risk listings.
router.post("/ai/freshness-advice", authMiddleware, rateLimit, async (req, res) => {
  const farmerId = req.user.id; // from the verified token

  try {
    const alerts = await getFreshnessAlertsForFarmer(farmerId);

    if (alerts.length === 0) {
      return res.json({
        content: [{
          type: "text",
          text: "ඔබේ listings වල freshness ගැටලුවක් දැනට නැහැ — ඔක්කොම listings නැවුම්.\n\n_No freshness concerns right now — all your listings are still within their typical shelf-life guideline._",
        }],
        alerts: [],
      });
    }

    const dataSummary = alerts.map(a =>
      `- ${a.vegetable}, Rs.${a.price}/kg, ${a.quantity}kg listed, ${a.age} day(s) since harvest ` +
      `(typical shelf-life guideline: ${a.shelfLife} days) -> ${a.level.toUpperCase()}`
    ).join("\n");

    const { text, usage } = await callClaude(
      FRESHNESS_SYSTEM_PROMPT,
      [{ role: "user", content: `Here are my aging listings:\n${dataSummary}\n\nWhat should I do with each?` }],
      700
    );

    console.log(`AI Freshness Advice - Farmer ${farmerId} - Tokens: ${usage?.input_tokens}in ${usage?.output_tokens}out`);
    res.json({ content: [{ type: "text", text }], usage, alerts });
  } catch (err) {
    console.error("Freshness advice error:", err.message);
    res.status(err.status || 500).json({ error: err.message || "Could not generate freshness advice." });
  }
});

module.exports = router;