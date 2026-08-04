-- FreshLanka — real farmer <-> buyer messaging
-- Run with: psql -U postgres -d freshlanka -f 005_messages.sql

CREATE TABLE IF NOT EXISTS messages (
  id            SERIAL PRIMARY KEY,
  sender_id     INTEGER NOT NULL,
  sender_type   VARCHAR(10) NOT NULL CHECK (sender_type IN ('buyer', 'farmer')),
  receiver_id   INTEGER NOT NULL,
  receiver_type VARCHAR(10) NOT NULL CHECK (receiver_type IN ('buyer', 'farmer')),
  content       TEXT NOT NULL,
  order_id      INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  is_read       BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_sender   ON messages(sender_id, sender_type);
CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id, receiver_type);