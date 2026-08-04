const express  = require('express');
const router   = express.Router();
const { generateHash, paymentNotify } = require('../controllers/paymentController');

router.post('/hash',   generateHash);
router.post('/notify', paymentNotify);

module.exports = router;