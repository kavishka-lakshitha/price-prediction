// middleware/buyerAuth.js
// JWT verification + role check: only tokens issued to buyers are accepted.
module.exports = require("./requireRole")("buyer");
