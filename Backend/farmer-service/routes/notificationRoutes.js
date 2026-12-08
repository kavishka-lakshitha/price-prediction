const express = require("express");
const { idParams } = require("../../shared/validation");
const router = express.Router();
idParams(router, ["id"]);
const farmerAuth = require("../middleware/farmerAuth");
const { pool } = require("../utils/db");
const h = require("../../shared/notificationsHandlers").makeHandlers(pool);

router.use(farmerAuth);
router.get("/", h.list);
router.patch("/read-all", h.markAll);
router.patch("/:id/read", h.markRead);

module.exports = router;
