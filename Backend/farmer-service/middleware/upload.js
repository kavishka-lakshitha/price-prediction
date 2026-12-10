// middleware/upload.js — reads uploaded photos into memory (req.files[i].buffer).
// Nothing is written to disk: the controller saves the bytes in PostgreSQL
// (table listing_images, see utils/imageStore.js).
const multer = require('multer');
const path   = require('path');

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|webp/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  const mime = allowed.test(file.mimetype);
  if (ext && mime) cb(null, true);
  else {
    const err = new Error('Images only! (jpg, png, webp)');
    err.status = 400;
    cb(err);
  }
};

module.exports = multer({ storage: multer.memoryStorage(), fileFilter, limits: { fileSize: 5 * 1024 * 1024, files: 5 } });
