const express = require('express');
const router = express.Router();
const { getPredictionMeta, getPrediction, getAllPredictions } = require('../controllers/predictionController');

router.get('/meta', getPredictionMeta);
router.get('/all', getAllPredictions);
router.get('/', getPrediction);

module.exports = router;
