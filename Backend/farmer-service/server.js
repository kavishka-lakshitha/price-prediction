require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// DB connection
const { Pool } = require("pg");
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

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