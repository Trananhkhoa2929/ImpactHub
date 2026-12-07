-- Real-payment extension: step 1 stores payment intents only.
-- No wallet debit or campaign total update occurs until verified settlement is implemented.
CREATE TABLE donation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id uuid NOT NULL REFERENCES user_account(id),
  campaign_id uuid NOT NULL REFERENCES campaign(id),
  amount bigint NOT NULL CHECK (amount > 0 AND amount <= 9007199254740991),
  currency varchar(3) NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  is_anonymous boolean NOT NULL DEFAULT false,
  idempotency_key uuid NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (status = 'PENDING'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (donor_id, idempotency_key)
);
CREATE INDEX ix_donation_donor_created ON donation(donor_id, created_at DESC);
CREATE INDEX ix_donation_campaign ON donation(campaign_id);
