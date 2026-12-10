-- 008: email verification + Google sign-in for farmers and buyers
-- Safe to run more than once. Accounts that already exist are marked as
-- verified, so nobody who could sign in before is locked out.
--   psql -U postgres -d freshlanka -f 008_email_verification_google.sql

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['farmers', 'buyers'] LOOP
    -- Added with DEFAULT TRUE so every existing row becomes "verified" ...
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name = t AND column_name = 'email_verified') THEN
      EXECUTE format('ALTER TABLE %I ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT TRUE', t);
    END IF;
    -- ... then new accounts start unverified.
    EXECUTE format('ALTER TABLE %I ALTER COLUMN email_verified SET DEFAULT FALSE', t);

    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS email_verify_code_hash VARCHAR(64)', t);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS email_verify_expires   TIMESTAMP', t);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS email_verify_attempts  INTEGER NOT NULL DEFAULT 0', t);
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS google_id              VARCHAR(64)', t);
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS %I ON %I (google_id) WHERE google_id IS NOT NULL',
                   'uq_' || t || '_google_id', t);
  END LOOP;
END $$;
