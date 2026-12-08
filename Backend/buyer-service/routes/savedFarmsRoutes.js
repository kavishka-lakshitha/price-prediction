const express = require("express");
const { idParams } = require('../../shared/validation');
const router = express.Router();
idParams(router, ["id", "farmer_id"]);
const buyerAuth = require("../middleware/buyerAuth");
const { getSavedFarms, saveFarm, unsaveFarm } = require("../controllers/savedFarmsController");

router.get("/buyer/:id", buyerAuth, getSavedFarms);
router.post("/", buyerAuth, saveFarm);
router.delete("/:farmer_id", buyerAuth, unsaveFarm);

module.exports = router;
