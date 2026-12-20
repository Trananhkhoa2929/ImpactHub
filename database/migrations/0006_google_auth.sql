-- Support Google OAuth sign-in without requiring a local password.
ALTER TABLE user_account ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE user_account ADD COLUMN IF NOT EXISTS google_sub varchar(255) NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_user_account_google_sub ON user_account (google_sub) WHERE google_sub IS NOT NULL;
