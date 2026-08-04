const express = require('express');
const router = express.Router();
const {
  getWatchlist, addToWatchlist, removeFromWatchlist, getAlerts,
} = require('../controllers/watchlistController');

router.get('/alerts', getAlerts);
router.get('/', getWatchlist);
router.post('/', addToWatchlist);
router.delete('/:id', removeFromWatchlist);

module.exports = router;
