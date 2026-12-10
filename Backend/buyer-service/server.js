require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app = express();
app.set("trust proxy", 1); // needed if this ever runs behind ngrok/a reverse proxy
app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Routes
app.use('/listings', require('./routes/listingRoutes'));
app.use('/saved-farms', require('./routes/savedFarmsRoutes'));
app.use('/match', require('./routes/matchRoutes'));
app.use('/orders', require('./routes/orderRoutes'));
app.get('/buyers/:buyerId/stats', require('./middleware/buyerAuth'), require('./controllers/orderController').getBuyerStats);
app.use('/buyers', require('./routes/buyer'));
app.use('/notifications', require('./routes/notificationsRoutes'));
app.use('/payments', require('./routes/paymentRoutes'));
app.use('/messages', require('./routes/messagesRoutes'));
app.use('/cart', require('./routes/cartRoutes')); // buyer's cart, saved in PostgreSQL

// (Photos are stored in PostgreSQL and served by the farmer-service at /api/images/:id)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check
app.get('/health', (_, res) => res.json({ status: 'ok', service: 'buyer-service' }));

// ── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: `No route: ${req.method} ${req.originalUrl}` });
});

// ── Global error handler ────────────────────────────────────────────────────
// MUST be the last app.use(). Always responds with JSON — never HTML or a
// raw stack trace — so client-side response.json() never crashes on error.
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.message);
  let status = err.status || err.statusCode || (err.name === "MulterError" ? 400 : 500);
  let message = err.message;
  if (err.code === "LIMIT_FILE_SIZE") message = "Each photo must be 5 MB or smaller.";
  if (err.code === "LIMIT_UNEXPECTED_FILE") message = "You can upload up to 5 photos.";
  if (err.type === "entity.parse.failed") message = "The request body is not valid JSON.";
  if (err.type === "entity.too.large") { status = 413; message = "The request is too large."; }
  // Never expose internal error details (SQL, stack traces) to the client
  if (status >= 500) message = "Something went wrong on the server. Please try again.";
  res.status(status).json({ success: false, error: message });
});

const PORT = process.env.BUYER_PORT || 5003;

// 0.0.0.0 — හැම IP එකකටම listen කරනවා ✅
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🛒 Buyer Service running on port ${PORT}`);
  console.log(`🌐 http://localhost:${PORT}`);
  console.log(`🌐 http://0.0.0.0:${PORT}`);
});