const express    = require('express');
const { idParams } = require('../../shared/validation');
const router     = express.Router();
idParams(router, ["id"]);
const farmerAuth = require('../middleware/farmerAuth');
const {
  getWatchlist, addToWatchlist, removeFromWatchlist, getAlerts,
} = require('../controllers/watchlistController');

router.use(farmerAuth); // every watchlist route belongs to the signed-in farmer
router.get('/alerts', getAlerts);
router.get('/', getWatchlist);
router.post('/', addToWatchlist);
router.delete('/:id', removeFromWatchlist);

module.exports = router;
