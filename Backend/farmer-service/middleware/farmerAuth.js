// middleware/farmerAuth.js
// JWT verification + role check: only tokens issued to farmers are accepted.
// (auth.js and authMiddleware.js in this folder are unused legacy stubs.)
module.exports = require("./requireRole")("farmer");
