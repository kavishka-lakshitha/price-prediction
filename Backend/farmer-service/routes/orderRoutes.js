const express    = require('express');
const { idParams } = require('../../shared/validation');
const router     = express.Router();
idParams(router, ["id", "farmerId"]);
const farmerAuth = require('../middleware/farmerAuth');
const { getOrdersForFarmer, updateOrderStatus } = require('../controllers/orderController');

router.get('/farmer/:farmerId', farmerAuth, getOrdersForFarmer);
router.patch('/:id/status',     farmerAuth, updateOrderStatus);

module.exports = router;
