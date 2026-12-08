// utils/advice.js
// Turns the backend's selling advice (computed by Backend/farmer-service/utils/sellingRules.js,
// the same rule the Selling Assistant uses) into a short label for the UI.
// The app no longer calculates its own "best time" rule, so screens cannot disagree.
export function adviceLabel(advice) {
  if (!advice) return "—";
  if (advice.verdict === "SELL_NOW") return "Sell now";
  if (advice.verdict === "FIND_BUYER") return "Find a buyer";
  return advice.waitDays ? `Wait ~${advice.waitDays} days` : "Wait";
}

// Bearer token + ngrok header used on every protected request
export function authHeaders(token, extra = {}) {
  return {
    "ngrok-skip-browser-warning": "true",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}
