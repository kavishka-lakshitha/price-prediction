-- 011: Transport — driver confirmation link.
-- Drivers have no app account. Each booking gets a secret link that the farmer sends
-- to the driver (WhatsApp / SMS). The driver opens it in any phone browser and taps
-- Accept or Decline; the booking status then changes in the app automatically.
-- Only ADDS columns (existing data is untouched). Safe to run more than once.
-- Also applied automatically when farmer-service starts (utils/transportSetup.js).
--   psql -U postgres -d freshlanka -f 011_transport_driver_link.sql

ALTER TABLE transport_requests ADD COLUMN IF NOT EXISTS driver_token        VARCHAR(64);
ALTER TABLE transport_requests ADD COLUMN IF NOT EXISTS driver_response     VARCHAR(10);
ALTER TABLE transport_requests ADD COLUMN IF NOT EXISTS driver_responded_at TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS uq_transport_requests_driver_token
  ON transport_requests (driver_token) WHERE driver_token IS NOT NULL;

-- Bookings made before this migration that are still waiting for the driver get a link too
-- (gen_random_uuid = 122 random bits; built into PostgreSQL 13+).
UPDATE transport_requests
   SET driver_token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
 WHERE driver_token IS NULL AND status = 'Requested';
