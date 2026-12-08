const express    = require('express');
const { idParams } = require('../../shared/validation');
const router     = express.Router();
idParams(router, ["id"]);
const upload     = require('../middleware/upload');
const farmerAuth = require('../middleware/farmerAuth');
const {
  addVegetable, getVegetables, getVegetableById,
  updateVegetable, deleteVegetable,
} = require('../controllers/vegetableController');

// Reading listings is public (buyers browse them); changing them needs a farmer token.
router.post('/',      farmerAuth, upload.array('photos', 5), addVegetable); // max 5 images
router.get('/',       getVegetables);
router.get('/:id',    getVegetableById);
router.put('/:id',    farmerAuth, updateVegetable);
router.delete('/:id', farmerAuth, deleteVegetable);

module.exports = router;
