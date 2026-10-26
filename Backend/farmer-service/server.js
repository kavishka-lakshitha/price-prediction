require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// DB connection check (queries use the shared pool in utils/db.js)
const connectDB = require("./utils/db");
connectDB().catch((err) =>
  console.error("❌ PostgreSQL unreachable — check DB_USER/DB_PASSWORD/DB_NAME in .env:", err.message)
);

// Routers
app.use("/api/vegetables", require("./routes/vegetableRoutes"));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/predictions", require("./routes/predictionRoutes"));
app.use("/api/watchlist", require("./routes/watchlistRoutes"));
app.use("/api/weather", require("./routes/weatherRoutes"));
app.use("/orders", require("./routes/orderRoutes"));
app.get("/farmers/:farmerId/stats", require("./controllers/orderController").getFarmerStats);
app.use("/messages", require("./routes/messagesRoutes"));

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
  const status = err.status || (err.name === "MulterError" ? 400 : 500);
  res.status(status).json({ success: false, error: err.message || "Internal server error" });
});

const PORT = process.env.FARMER_PORT || 5002;
app.listen(PORT, () => console.log(`🚀 Farmer Service on port ${PORT}`));