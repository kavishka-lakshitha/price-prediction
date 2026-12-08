const express = require("express");
const { idParams } = require('../../shared/validation');
const router = express.Router();
idParams(router, ["id"]);
const buyerAuth = require("../middleware/buyerAuth");
const { getBuyerProfile, updateBuyerProfile } = require("../controllers/buyerProfileController");

router.get("/:id/profile", buyerAuth, getBuyerProfile);
router.put("/:id/profile", buyerAuth, updateBuyerProfile);

module.exports = router;
