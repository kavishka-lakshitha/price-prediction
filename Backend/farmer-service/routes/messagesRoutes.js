const express = require('express');
const { idParams } = require('../../shared/validation');
const router = express.Router();
idParams(router, ["buyerId", "farmerId"]);
const farmerAuth = require('../middleware/farmerAuth');
const { getConversations, getMessages, sendMessage } = require('../controllers/messagesController');

router.get('/buyer/:buyerId', farmerAuth, getMessages);
router.get('/:farmerId', farmerAuth, getConversations);
router.post('/', farmerAuth, sendMessage);

module.exports = router;