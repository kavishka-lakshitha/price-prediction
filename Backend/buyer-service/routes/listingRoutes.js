const express = require('express');
const router  = express.Router();
const { getVegetables, getVegetableDetail } = require('../controllers/listingController');

router.get('/vegetables',     getVegetables);
router.get('/vegetables/:id', getVegetableDetail);

module.exports = router;