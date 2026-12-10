-- 010_images_and_cart_in_db.sql
-- Everything the app saves now lives in PostgreSQL:
--   1. listing_images — vegetable photos stored as bytes (BYTEA), not as files
--      in an uploads/ folder. Served by the farmer-service at /api/images/:id.
--   2. cart_items     — the buyer's shopping cart, so it is the same on every
--      phone and survives reinstalling the app.
-- Safe to run more than once (the farmer-service and buyer-service apply it on start-up).

CREATE TABLE IF NOT EXISTS listing_images (
  id            SERIAL PRIMARY KEY,
  vegetable_id  INTEGER REFERENCES vegetables(id) ON DELETE CASCADE,
  mime_type     VARCHAR(20) NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data          BYTEA       NOT NULL,
  size_bytes    INTEGER     NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  position      SMALLINT    NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 9),
  original_name VARCHAR(255),
  created_at    TIMESTAMP   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_listing_images_vegetable ON listing_images(vegetable_id, position);

CREATE TABLE IF NOT EXISTS cart_items (
  buyer_id     INTEGER       NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
  vegetable_id INTEGER       NOT NULL REFERENCES vegetables(id) ON DELETE CASCADE,
  quantity     NUMERIC(10,2) NOT NULL CHECK (quantity > 0 AND quantity <= 100000),
  added_at     TIMESTAMP     NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMP     NOT NULL DEFAULT NOW(),
  PRIMARY KEY (buyer_id, vegetable_id)
);
CREATE INDEX IF NOT EXISTS idx_cart_items_buyer ON cart_items(buyer_id);
