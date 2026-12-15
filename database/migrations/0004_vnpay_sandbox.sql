-- PA1 F09 / PA3 C-02: optional gateway, sandbox only. No wallet top-up.
ALTER TABLE donation DROP CONSTRAINT donation_method_check;
ALTER TABLE donation ADD CONSTRAINT donation_method_check
  CHECK (method IN ('DEMO_WALLET', 'SANDBOX_GATEWAY'));

-- Checkout attempts are separate: donation still contains successful donations only.
CREATE TABLE sandbox_payment_session (
  id uuid PRIMARY KEY,
  donor_id uuid NOT NULL REFERENCES user_account(id),
  campaign_id uuid NOT NULL REFERENCES campaign(id),
  amount bigint NOT NULL CHECK (amount >= 10000 AND amount <= 9999999999),
  message varchar(200) NULL,
  is_anonymous boolean NOT NULL DEFAULT false,
  checkout_url text NOT NULL,
  expires_at timestamptz NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED')),
  provider_transaction_no varchar(50) NULL UNIQUE,
  provider_response_code varchar(2) NULL,
  failure_reason varchar(100) NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz NULL,
  CHECK ((status = 'PENDING') = (confirmed_at IS NULL)),
  CHECK (status <> 'SUCCESS' OR provider_transaction_no IS NOT NULL)
);
CREATE INDEX ix_sandbox_session_donor ON sandbox_payment_session(donor_id, created_at DESC);
