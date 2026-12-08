const express = require('express');
const { idParams } = require('../../shared/validation');
const router  = express.Router();
idParams(router, ["id"]);
const { getVegetables, getVegetableDetail } = require('../controllers/listingController');

router.get('/vegetables',     getVegetables);
router.get('/vegetables/:id', getVegetableDetail);

module.exports = router;