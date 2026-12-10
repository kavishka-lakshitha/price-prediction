// routes/driverLinkRoutes.js — mounted at /t (public: the driver has no account;
// the secret link token is the key). See controllers/driverLinkController.js.
const express = require("express");
const router = express.Router();
const c = require("../controllers/driverLinkController");

// tiny in-memory limit: at most 30 requests per minute per IP (stops link guessing)
const hits = new Map();
router.use((req, res, next) => {
  const now = Date.now(), ip = req.ip || "?";
  const h = hits.get(ip);
  if (!h || now - h.at > 60_000) hits.set(ip, { at: now, n: 1 });
  else if (++h.n > 30) return res.status(429).type("text").send("Too many requests. Try again in a minute.");
  if (hits.size > 5000) hits.clear();
  next();
});

router.get("/:token", c.showTrip);
router.post("/:token/accept", c.acceptTrip);
router.post("/:token/decline", c.declineTrip);

module.exports = router;
