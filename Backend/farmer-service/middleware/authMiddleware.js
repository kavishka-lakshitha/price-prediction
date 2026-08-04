module.exports = (req, res, next) => {
  // Assume token decoded and farmer info available
  req.farmer = { id: 1, name: "John Doe" }; // Example
  next();
};