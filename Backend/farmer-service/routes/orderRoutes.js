const express = require('express');
const router = express.Router();
const { getOrdersForFarmer, updateOrderStatus } = require('../controllers/orderController');

router.get('/farmer/:farmerId', getOrdersForFarmer);
router.patch('/:id/status', updateOrderStatus);

module.exports = router;