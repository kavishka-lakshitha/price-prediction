// middleware/errorHandler.js

// Catch-all error handler
const errorHandler = (err, req, res, next) => {
  console.error('🔥 ERROR:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Server Error',
  });
};

module.exports = errorHandler;