-- PA3 C-02, BR-07/08/10/11/12/13/14/21; additive conversion of the initial prototype.
-- Preserve unpaid prototype requests without treating them as successful donations.
ALTER TABLE donation RENAME TO donation_pending_legacy;
COMMENT ON TABLE donation_pending_legacy IS 'Unpaid prototype requests; excluded from demo-wallet history and totals.';

CREATE TABLE wallet (
  user_id uuid PRIMARY KEY REFERENCES user_account(id) ON DELETE CASCADE,
  balance bigint NOT NULL DEFAULT 2500000 CHECK (balance >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- One-time opening credit for existing accounts. Never refill a wallet in seed-dev.
INSERT INTO wallet(user_id) SELECT id FROM user_account;
-- Registration belongs to Account; initialize its wallet atomically with every new account.
CREATE FUNCTION initialize_demo_wallet() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO wallet(user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;
CREATE TRIGGER initialize_demo_wallet AFTER INSERT ON user_account
FOR EACH ROW EXECUTE FUNCTION initialize_demo_wallet();

CREATE TABLE donation (
  id uuid CONSTRAINT donation_success_pkey PRIMARY KEY,
  donor_id uuid NOT NULL REFERENCES user_account(id),
  campaign_id uuid NOT NULL REFERENCES campaign(id),
  amount bigint NOT NULL CHECK (amount >= 10000),
  method varchar(20) NOT NULL DEFAULT 'DEMO_WALLET' CHECK (method = 'DEMO_WALLET'),
  status varchar(10) NOT NULL DEFAULT 'SUCCESS' CHECK (status = 'SUCCESS'),
  message varchar(200) NULL CHECK (char_length(message) <= 200),
  is_anonymous boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_donation_success_donor ON donation(donor_id, created_at DESC, id DESC);
CREATE INDEX ix_donation_success_campaign ON donation(campaign_id, created_at DESC, id DESC);
