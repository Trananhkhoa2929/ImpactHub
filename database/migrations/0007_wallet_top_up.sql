-- Reuse verified gateway sessions for wallet funding; never record a top-up as a donation.
ALTER TABLE sandbox_payment_session ADD COLUMN purpose varchar(20) NOT NULL DEFAULT 'DONATION'
  CHECK (purpose IN ('DONATION', 'WALLET_TOP_UP'));
ALTER TABLE sandbox_payment_session ALTER COLUMN campaign_id DROP NOT NULL;
ALTER TABLE sandbox_payment_session ADD CONSTRAINT sandbox_payment_purpose_check CHECK (
  (purpose = 'DONATION' AND campaign_id IS NOT NULL) OR
  (purpose = 'WALLET_TOP_UP' AND campaign_id IS NULL AND message IS NULL AND is_anonymous = false)
);
CREATE INDEX ix_sandbox_wallet_top_up ON sandbox_payment_session(donor_id, created_at DESC)
  WHERE purpose = 'WALLET_TOP_UP';
