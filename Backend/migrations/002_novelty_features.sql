-- FreshLanka — new tables for novelty features
-- Run with: psql -U postgres -d freshlanka -f 002_novelty_features.sql

-- Price Monitoring Agent: vegetables a farmer wants price alerts for
CREATE TABLE IF NOT EXISTS farmer_watchlist (
  id         SERIAL PRIMARY KEY,
  farmer_id  INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  vegetable  VARCHAR(50) NOT NULL,
  district   VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(farmer_id, vegetable, district)
);

-- Buyer -> Farmer bookmarking (used by Saved Farms + Buyer Matching "Save Farm")
CREATE TABLE IF NOT EXISTS saved_farms (
  id         SERIAL PRIMARY KEY,
  buyer_id   INTEGER NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
  farmer_id  INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(buyer_id, farmer_id)
);
