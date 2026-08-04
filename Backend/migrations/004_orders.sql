-- FreshLanka — real orders table (View Orders / Place Order features)
-- Run with: psql -U postgres -d freshlanka -f 004_orders.sql

CREATE TABLE IF NOT EXISTS orders (
  id           SERIAL PRIMARY KEY,
  buyer_id     INTEGER NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
  farmer_id    INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  vegetable_id INTEGER NOT NULL REFERENCES vegetables(id) ON DELETE CASCADE,
  quantity     NUMERIC NOT NULL,
  price_per_kg NUMERIC NOT NULL,
  total_price  NUMERIC NOT NULL,
  status       VARCHAR(20) NOT NULL DEFAULT 'Pending', -- Pending | Confirmed | Delivered | Cancelled
  created_at   TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_farmer_id ON orders(farmer_id);
CREATE INDEX IF NOT EXISTS idx_orders_buyer_id  ON orders(buyer_id);