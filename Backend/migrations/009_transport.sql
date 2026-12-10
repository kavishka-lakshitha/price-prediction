-- 009: Transport — farmers find a lorry / truck / three-wheeler, contact the driver,
-- and book a pickup from the farm to a delivery location (e.g. a buyer's order).
-- Safe to run more than once. Also applied automatically when farmer-service starts.
--   psql -U postgres -d freshlanka -f 009_transport.sql

CREATE TABLE IF NOT EXISTS transporters (
  id              SERIAL PRIMARY KEY,
  driver_name     VARCHAR(100) NOT NULL,
  business_name   VARCHAR(120),
  mobile          VARCHAR(15)  NOT NULL,
  vehicle_type    VARCHAR(40)  NOT NULL,
  vehicle_number  VARCHAR(20),
  capacity_kg     INTEGER      NOT NULL CHECK (capacity_kg > 0),
  district        VARCHAR(40)  NOT NULL,
  rate_per_km     NUMERIC(8,2) NOT NULL CHECK (rate_per_km > 0),
  min_charge      NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_refrigerated BOOLEAN      NOT NULL DEFAULT FALSE,
  rating          NUMERIC(2,1) NOT NULL DEFAULT 4.5,
  trips_completed INTEGER      NOT NULL DEFAULT 0,
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMP    DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_transporters_mobile ON transporters (mobile);
CREATE INDEX IF NOT EXISTS idx_transporters_district ON transporters (district) WHERE is_active;

CREATE TABLE IF NOT EXISTS transport_requests (
  id               SERIAL PRIMARY KEY,
  farmer_id        INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  transporter_id   INTEGER NOT NULL REFERENCES transporters(id),
  order_id         INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  pickup_address   VARCHAR(200) NOT NULL,
  pickup_district  VARCHAR(40)  NOT NULL,
  drop_address     VARCHAR(200) NOT NULL,
  drop_district    VARCHAR(40)  NOT NULL,
  load_kg          NUMERIC(10,2) NOT NULL CHECK (load_kg > 0),
  produce          VARCHAR(100),
  pickup_date      DATE NOT NULL,
  note             VARCHAR(300),
  est_distance_km  NUMERIC(8,1),
  est_cost         NUMERIC(10,2),
  status           VARCHAR(12) NOT NULL DEFAULT 'Requested'
                   CHECK (status IN ('Requested', 'Confirmed', 'Completed', 'Cancelled')),
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transport_requests_farmer ON transport_requests (farmer_id, created_at DESC);
