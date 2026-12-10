// routes/transportRoutes.js — mounted at /api/transport (farmers only)
const express = require("express");
const router = express.Router();
const farmerAuth = require("../middleware/farmerAuth");
const c = require("../controllers/transportController");

router.use(farmerAuth);
router.get("/providers", c.getProviders);
router.get("/requests", c.getMyRequests);
router.post("/requests", c.createRequest);
router.patch("/requests/:id/status", c.updateRequestStatus);

module.exports = router;
