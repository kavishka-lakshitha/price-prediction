const express = require('express');
const router = express.Router();
const { placeOrder, getOrdersForBuyer, getOrderById, cancelOrderAsBuyer } = require('../controllers/orderController');

router.post('/', placeOrder);
router.get('/buyer/:buyerId', getOrdersForBuyer);
router.patch('/:id/cancel', cancelOrderAsBuyer);
router.get('/:id', getOrderById);

module.exports = router;