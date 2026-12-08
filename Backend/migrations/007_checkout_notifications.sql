-- FreshLanka — 007: checkout, payments, notifications and safe listing removal
-- Run AFTER 001–006:   psql -U postgres -d freshlanka -f 007_checkout_notifications.sql
-- Safe to run more than once.

-- 1) Listings: a listing that already has orders is hidden (is_active = FALSE)
--    instead of deleted, so order history is never lost.
ALTER TABLE vegetables ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE vegetables ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();

-- Orders must never disappear when a listing is removed: change the foreign key
-- from ON DELETE CASCADE to ON DELETE RESTRICT.
DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO c FROM pg_constraint
   WHERE conrelid = 'orders'::regclass AND contype = 'f'
     AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'orders'::regclass AND attname = 'vegetable_id')];
  IF c IS NOT NULL THEN
    EXECUTE format('ALTER TABLE orders DROP CONSTRAINT %I', c);
  END IF;
  ALTER TABLE orders ADD CONSTRAINT orders_vegetable_id_fkey
    FOREIGN KEY (vegetable_id) REFERENCES vegetables(id) ON DELETE RESTRICT;
END $$;

-- 2) Orders: one checkout (cart) can create several orders (one per farmer/listing).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS checkout_ref     VARCHAR(40);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method   VARCHAR(20) NOT NULL DEFAULT 'COD';     -- COD | PayHere
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status   VARCHAR(20) NOT NULL DEFAULT 'Unpaid';  -- Unpaid | Paid | Failed | Refunded
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_address VARCHAR(300);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_mobile   VARCHAR(15);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS buyer_note       VARCHAR(300);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at          TIMESTAMP;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at       TIMESTAMP DEFAULT NOW();
CREATE INDEX IF NOT EXISTS idx_orders_checkout_ref ON orders(checkout_ref);

ALTER TABLE orders DROP CONSTRAINT IF EXISTS chk_orders_status;
ALTER TABLE orders ADD CONSTRAINT chk_orders_status
  CHECK (status IN ('Pending', 'Confirmed', 'Delivered', 'Cancelled')) NOT VALID;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS chk_orders_payment_status;
ALTER TABLE orders ADD CONSTRAINT chk_orders_payment_status
  CHECK (payment_status IN ('Unpaid', 'Paid', 'Failed', 'Refunded')) NOT VALID;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS chk_orders_quantity_positive;
ALTER TABLE orders ADD CONSTRAINT chk_orders_quantity_positive CHECK (quantity > 0) NOT VALID;

-- 3) Payment log: every PayHere notification we receive (verified or not).
CREATE TABLE IF NOT EXISTS payments (
  id            SERIAL PRIMARY KEY,
  checkout_ref  VARCHAR(40) NOT NULL,
  provider      VARCHAR(20) NOT NULL DEFAULT 'PayHere',
  amount        NUMERIC(12,2),
  currency      VARCHAR(5),
  status_code   INTEGER,
  payment_id    VARCHAR(60),
  verified      BOOLEAN NOT NULL DEFAULT FALSE,
  raw           JSONB,
  created_at    TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payments_checkout_ref ON payments(checkout_ref);

-- 4) Notifications for buyers and farmers (new order, status changes, payments).
CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  user_type  VARCHAR(10) NOT NULL CHECK (user_type IN ('buyer', 'farmer')),
  title      VARCHAR(120) NOT NULL,
  message    VARCHAR(400) NOT NULL,
  type       VARCHAR(30) NOT NULL DEFAULT 'info',   -- order | payment | price | info
  order_id   INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, user_type, created_at DESC);

-- 5) Messages: limit length at database level too.
ALTER TABLE messages DROP CONSTRAINT IF EXISTS chk_messages_length;
ALTER TABLE messages ADD CONSTRAINT chk_messages_length CHECK (char_length(content) BETWEEN 1 AND 1000) NOT VALID;
