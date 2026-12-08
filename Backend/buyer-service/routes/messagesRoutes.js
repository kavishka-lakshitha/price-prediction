const express = require('express');
const { idParams } = require('../../shared/validation');
const router = express.Router();
idParams(router, ["farmer_id", "buyerId"]);
const buyerAuth = require('../middleware/buyerAuth');
const { getConversations, getMessages, sendMessage } = require('../controllers/messagesController');

router.get('/farmer/:farmer_id', buyerAuth, getMessages);
router.get('/:buyerId', buyerAuth, getConversations);
router.post('/', buyerAuth, sendMessage);

module.exports = router;