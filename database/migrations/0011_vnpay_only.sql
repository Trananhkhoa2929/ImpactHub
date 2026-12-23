-- Retire the demo-wallet flow without rewriting historical donations or payment receipts.
DROP TRIGGER initialize_demo_wallet ON user_account;
DROP FUNCTION initialize_demo_wallet();
ALTER TABLE wallet RENAME TO retired_demo_wallet;
ALTER TABLE donation ALTER COLUMN method SET DEFAULT 'SANDBOX_GATEWAY';
ALTER TABLE donation ADD CONSTRAINT donation_vnpay_only CHECK (method = 'SANDBOX_GATEWAY') NOT VALID;
ALTER TABLE sandbox_payment_session ADD CONSTRAINT sandbox_donation_only CHECK (purpose = 'DONATION') NOT VALID;
-- Old checkout links must never settle top-ups after retirement.
