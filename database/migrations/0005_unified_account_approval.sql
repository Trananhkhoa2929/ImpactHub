-- Shared UUID schema: account sessions, audit, campaign classification and post approval.
ALTER TABLE user_account ALTER COLUMN bio TYPE varchar(1000);
CREATE TABLE sessions (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES user_account(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE TABLE audit_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid REFERENCES user_account(id) ON DELETE SET NULL, action varchar(60) NOT NULL,
 entity_type varchar(30) NOT NULL, entity_id uuid NOT NULL,
 details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE campaign ADD COLUMN category varchar(30) NOT NULL DEFAULT 'Education'
 CHECK (category IN ('Education','Health','Environment','Disaster relief','Animals'));
ALTER TABLE post DROP CONSTRAINT post_status_check;
ALTER TABLE post ADD CONSTRAINT post_status_check CHECK (status IN ('PENDING','REJECTED','PUBLISHED','HIDDEN','REMOVED','DELETED'));
ALTER TABLE post ALTER COLUMN status SET DEFAULT 'PENDING';
ALTER TABLE post ADD COLUMN title varchar(160) NOT NULL DEFAULT '';
ALTER TABLE post ADD COLUMN review_reason varchar(1000) NOT NULL DEFAULT '';
ALTER TABLE post ADD COLUMN reviewed_by uuid REFERENCES user_account(id);
ALTER TABLE post ADD COLUMN reviewed_at timestamptz;
ALTER TABLE post_report ADD COLUMN details varchar(500) NOT NULL DEFAULT '';
CREATE INDEX ix_post_pending ON post(created_at) WHERE status='PENDING';
