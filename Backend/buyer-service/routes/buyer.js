const express = require("express");
const router = express.Router();
const buyerAuth = require("../middleware/buyerAuth");
const { getBuyerProfile, updateBuyerProfile } = require("../controllers/buyerProfileController");

router.get("/:id/profile", buyerAuth, getBuyerProfile);
router.put("/:id/profile", buyerAuth, updateBuyerProfile);

module.exports = router;
