const express = require("express");
const router = express.Router();
const buyerAuth = require("../middleware/buyerAuth");
const { getNotifications, markNotificationRead, markAllRead } = require("../controllers/notificationsController");

router.patch("/mark-all-read", buyerAuth, markAllRead);
router.get("/:user_id", buyerAuth, getNotifications);
router.patch("/:id/read", buyerAuth, markNotificationRead);

module.exports = router;
