-- FreshLanka — adds real "how long has this been listed" tracking
-- Run with: psql -U postgres -d freshlanka -f 003_listing_created_at.sql

-- Needed by the Selling Assistant Agent's SELL_NOW / WAIT / FIND_BUYER verdict:
-- existing rows get NOW() as a starting point (there's no way to know their
-- real original listing date), every new listing gets a real timestamp from
-- here on.
ALTER TABLE vegetables ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();