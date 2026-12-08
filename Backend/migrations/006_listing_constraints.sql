-- FreshLanka — database-level guards that back up the API validation
-- Run with: psql -U postgres -d freshlanka -f 006_listing_constraints.sql
-- Prices must be positive and stock can never go below zero (stock is reduced
-- when an order is placed and restored when it is cancelled).
ALTER TABLE vegetables DROP CONSTRAINT IF EXISTS chk_vegetables_price_positive;
ALTER TABLE vegetables ADD CONSTRAINT chk_vegetables_price_positive CHECK (price > 0) NOT VALID;
ALTER TABLE vegetables DROP CONSTRAINT IF EXISTS chk_vegetables_quantity_nonneg;
ALTER TABLE vegetables ADD CONSTRAINT chk_vegetables_quantity_nonneg CHECK (quantity >= 0) NOT VALID;
