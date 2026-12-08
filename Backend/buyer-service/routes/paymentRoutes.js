const express   = require('express');
const router    = express.Router();
const buyerAuth = require('../middleware/buyerAuth');
const { startPayHere, checkoutPage, returnPage, cancelPage, paymentNotify } = require('../controllers/paymentController');

router.post('/payhere/start', buyerAuth, startPayHere);          // app asks for a signed payment link
router.get('/payhere/checkout/:ref', checkoutPage);              // browser page that posts to PayHere (signed link)
router.get('/payhere/return', returnPage);                       // PayHere sends the buyer back here
router.get('/payhere/cancel', cancelPage);
router.post('/notify', express.urlencoded({ extended: false }), paymentNotify); // PayHere server -> our server

module.exports = router;
