-- FreshLanka — base schema for the three core tables
-- Run FIRST on an empty database:  psql -U postgres -d freshlanka -f 001_base_schema.sql
-- Then run 002 to 006 in order. Columns match the queries used by the
-- farmer-service and buyer-service (including vegetables.is_organic, which the
-- buyer listing-detail query reads).

CREATE TABLE IF NOT EXISTS farmers (
  id               SERIAL PRIMARY KEY,
  first_name       VARCHAR(100) NOT NULL,
  last_name        VARCHAR(100) NOT NULL,
  nic              VARCHAR(20)  NOT NULL UNIQUE,
  mobile           VARCHAR(20)  NOT NULL,
  email            VARCHAR(150) UNIQUE,
  district         VARCHAR(50)  NOT NULL,
  farm_name        VARCHAR(150),
  land_size        VARCHAR(50),
  farming_practice VARCHAR(50),
  surplus_capacity VARCHAR(50),
  password         VARCHAR(255) NOT NULL,
  created_at       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS buyers (
  id                 SERIAL PRIMARY KEY,
  first_name         VARCHAR(100) NOT NULL,
  last_name          VARCHAR(100) NOT NULL,
  business_name      VARCHAR(150) NOT NULL,
  business_reg_no    VARCHAR(50)  NOT NULL UNIQUE,
  business_type      VARCHAR(50)  NOT NULL,
  mobile             VARCHAR(20)  NOT NULL,
  email              VARCHAR(150) NOT NULL UNIQUE,
  district           VARCHAR(50)  NOT NULL,
  volume_requirement VARCHAR(50),
  payment_method     VARCHAR(50),
  password           VARCHAR(255) NOT NULL,
  created_at         TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vegetables (
  id           SERIAL PRIMARY KEY,
  farmer_id    INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  name         VARCHAR(100) NOT NULL,
  category     VARCHAR(50),
  price        NUMERIC(10,2) NOT NULL,
  quantity     NUMERIC(10,2) NOT NULL,
  harvest_date DATE,
  district     VARCHAR(50) NOT NULL,
  description  TEXT,
  photos       JSONB DEFAULT '[]'::jsonb,
  is_organic   BOOLEAN DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_vegetables_farmer_id ON vegetables(farmer_id);
