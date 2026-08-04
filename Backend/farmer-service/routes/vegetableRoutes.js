const express = require('express');
const router  = express.Router();
const upload  = require('../middleware/upload');
const {
  addVegetable, getVegetables, getVegetableById,
  updateVegetable, deleteVegetable,
} = require('../controllers/vegetableController');

router.post('/',    upload.array('photos', 5), addVegetable); // max 5 images
router.get('/',     getVegetables);
router.get('/:id',  getVegetableById);
router.put('/:id',  updateVegetable);
router.delete('/:id', deleteVegetable);

module.exports = router;