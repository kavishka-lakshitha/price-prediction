// middleware/farmerAuth.js
// Real JWT verification. (Note: auth.js and authMiddleware.js in this folder
// are unused dummy stubs that hardcode req.farmer = { id: 1, name: "John Doe" }
// — left in place but not referenced anywhere; use this one.)
const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET || "your_jwt_secret";

module.exports = function farmerAuth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ success: false, error: "No token provided" });
  try {
    req.user = jwt.verify(token, JWT_SECRET); // { id, role }
    next();
  } catch {
    return res.status(401).json({ success: false, error: "Invalid or expired token" });
  }
};