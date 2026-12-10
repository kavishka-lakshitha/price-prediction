// /cart — the signed-in buyer's cart, kept in PostgreSQL (cart_items).
const express = require("express");
const router = express.Router();
const buyerAuth = require("../middleware/buyerAuth");
const { getCart, replaceCart } = require("../controllers/cartController");

router.get("/", buyerAuth, getCart);
router.put("/", buyerAuth, replaceCart);

module.exports = router;
