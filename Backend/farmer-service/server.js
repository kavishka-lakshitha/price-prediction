require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json({ limit: "100kb" }));
// Old photos only (saved as files before photos moved into PostgreSQL). New photos: /api/images/:id
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// DB connection check (queries use the shared pool in utils/db.js)
const connectDB = require("./utils/db");
const { migrateLegacyUploads } = require("./utils/imageStore");
connectDB()
  .then(() => migrateLegacyUploads()) // photos + cart tables, and copy any old uploads/ photos into the DB
  .catch((err) =>
    console.error("❌ PostgreSQL unreachable — check DB_USER/DB_PASSWORD/DB_NAME in .env:", err.message)
  );

// Routers
app.use("/api/vegetables", require("./routes/vegetableRoutes"));
app.use("/api/images", require("./routes/imageRoutes")); // vegetable photos, read from PostgreSQL
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/predictions", require("./routes/predictionRoutes"));
app.use("/api/watchlist", require("./routes/watchlistRoutes"));
app.use("/api/weather", require("./routes/weatherRoutes"));
app.use("/orders", require("./routes/orderRoutes"));
app.get("/farmers/:farmerId/stats", require("./middleware/farmerAuth"), require("./controllers/orderController").getFarmerStats);
app.use("/messages", require("./routes/messagesRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/farmers", require("./routes/farmerProfileRoutes"));
app.use("/api/transport", require("./routes/transportRoutes")); // find a lorry & book a pickup
app.use("/t", require("./routes/driverLinkRoutes")); // driver opens the trip link → Accept / Decline (no login)

// ── AI Chat ──────────────────────────────────────
const aiChat = require("./routes/aiChat");
app.use("/api", aiChat);
// ─────────────────────────────────────────────────

// Health check
app.get("/health", (_, res) => res.json({ status: "ok" }));

// ── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: `No route: ${req.method} ${req.originalUrl}` });
});

// ── Global error handler ────────────────────────────────────────────────────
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

const PORT = process.env.FARMER_PORT || 5002;
// 0.0.0.0 = accept connections from the phone on the same Wi-Fi, not only from this PC
app.listen(PORT, "0.0.0.0", () => console.log(`🚀 Farmer Service on port ${PORT}`));