const express   = require('express');
const { idParams } = require('../../shared/validation');
const router    = express.Router();
idParams(router, ["id", "buyerId"]);
const buyerAuth = require('../middleware/buyerAuth');
const { checkout, placeOrder, getOrdersForBuyer, getOrderById, getCheckout, cancelOrderAsBuyer } = require('../controllers/orderController');

router.use(buyerAuth); // all order routes need a buyer token; ids come from the token
router.post('/checkout', checkout);           // cart -> orders (one transaction)
router.get('/checkout/:ref', getCheckout);     // payment status of one checkout
router.post('/', placeOrder);                  // single item
router.get('/buyer/:buyerId', getOrdersForBuyer);
router.patch('/:id/cancel', cancelOrderAsBuyer);
router.get('/:id', getOrderById);

module.exports = router;
