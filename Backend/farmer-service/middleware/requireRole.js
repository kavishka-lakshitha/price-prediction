// middleware/requireRole.js
// Verifies the JWT and checks the user's role. The user id is always taken
// from the verified token (req.user.id), never from the request body or URL.
const jwt = require("jsonwebtoken");

if (!process.env.JWT_SECRET) {
  // No insecure default: refuse to start without a configured secret.
  throw new Error("JWT_SECRET is not set. Add it to the service's .env file before starting.");
}
const JWT_SECRET = process.env.JWT_SECRET;

function requireRole(role) {
  return function (req, res, next) {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ success: false, error: "No token provided" });
    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET); // { id, role }
    } catch {
      return res.status(401).json({ success: false, error: "Invalid or expired token" });
    }
    if (role && payload.role !== role) {
      return res.status(403).json({ success: false, error: `This action is only available to ${role}s.` });
    }
    req.user = payload;
    next();
  };
}

module.exports = requireRole;
