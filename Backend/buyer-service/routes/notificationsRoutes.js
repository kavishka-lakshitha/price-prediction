const express = require("express");
const { idParams } = require("../../shared/validation");
const router = express.Router();
idParams(router, ["id", "user_id"]);
const buyerAuth = require("../middleware/buyerAuth");
const { pool } = require("../utils/db");
const h = require("../../shared/notificationsHandlers").makeHandlers(pool);

router.use(buyerAuth);
router.get("/", h.list);
router.patch("/mark-all-read", h.markAll);
router.patch("/:id/read", h.markRead);
// Older app versions call /notifications/:user_id — still served, but only for yourself
router.get("/:user_id", (req, res, next) =>
  Number(req.params.user_id) === Number(req.user.id) ? h.list(req, res, next) : res.status(403).json({ success: false, error: "Forbidden" })
);

module.exports = router;
