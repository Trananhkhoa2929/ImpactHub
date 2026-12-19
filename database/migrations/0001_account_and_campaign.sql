-- 0001: accounts, roles, campaigns and campaign reviews.
-- Tables, columns and constraints follow PA3 §5.2; indexes follow PA3 §5.3.
-- Other modules (wallet, forum, donation) add their tables in later migrations.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- User (PA3 §4.3 C1)
CREATE TABLE user_account (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         varchar(255) NOT NULL CHECK (length(btrim(email)) > 0),
  password_hash varchar(100) NOT NULL,
  full_name     varchar(100) NOT NULL CHECK (length(btrim(full_name)) > 0),
  bio           varchar(500) NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_user_account_email ON user_account (lower(email));

-- Role (BR-01)
CREATE TABLE role (
  id   smallint PRIMARY KEY,
  name varchar(20) NOT NULL UNIQUE CHECK (name IN ('DONOR', 'ORGANIZER', 'VOLUNTEER', 'ADMIN'))
);
INSERT INTO role (id, name) VALUES (1, 'DONOR'), (2, 'ORGANIZER'), (3, 'VOLUNTEER'), (4, 'ADMIN');

CREATE TABLE user_role (
  user_id uuid NOT NULL REFERENCES user_account (id) ON DELETE CASCADE,
  role_id smallint NOT NULL REFERENCES role (id),
  PRIMARY KEY (user_id, role_id)
);
CREATE INDEX ix_user_role_role ON user_role (role_id);

-- Campaign (PA3 §4.3 C3; BR-02, BR-09, BR-15)
CREATE TABLE campaign (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id     uuid NOT NULL REFERENCES user_account (id),
  title            varchar(150) NOT NULL CHECK (length(btrim(title)) > 0),
  summary          varchar(200) NULL,
  story            text NULL,
  cover_image_url  varchar(500) NULL,
  cover_public_id  varchar(200) NULL,
  goal_amount      bigint NULL CHECK (goal_amount > 0),
  deadline         date NULL,
  amount_raised    bigint NOT NULL DEFAULT 0 CHECK (amount_raised >= 0),
  status           varchar(20) NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'REJECTED', 'CLOSED')),
  rejection_reason text NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  closed_at        timestamptz NULL,
  CONSTRAINT ck_campaign_cover_pair CHECK ((cover_image_url IS NULL) = (cover_public_id IS NULL)),
  CONSTRAINT ck_campaign_rejection_reason CHECK (status <> 'REJECTED' OR coalesce(btrim(rejection_reason), '') <> ''),
  CONSTRAINT ck_campaign_closed_at CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL)),
  -- BR-02: every required field is filled once the campaign leaves DRAFT
  CONSTRAINT ck_campaign_br02 CHECK (
    status = 'DRAFT' OR (
      summary IS NOT NULL AND story IS NOT NULL AND cover_image_url IS NOT NULL
      AND goal_amount IS NOT NULL AND deadline IS NOT NULL
      AND btrim(summary) <> '' AND btrim(story) <> ''
    )
  )
);
CREATE INDEX ix_campaign_public ON campaign (status, created_at DESC) WHERE status IN ('ACTIVE', 'CLOSED');
CREATE INDEX ix_campaign_pending ON campaign (updated_at) WHERE status = 'PENDING_APPROVAL';
CREATE INDEX ix_campaign_expiry ON campaign (deadline) WHERE status = 'ACTIVE';
CREATE INDEX ix_campaign_organizer ON campaign (organizer_id);

-- CampaignReview (PA3 §4.3 C4; BR-04, BR-15)
CREATE TABLE campaign_review (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES campaign (id),
  admin_id    uuid NOT NULL REFERENCES user_account (id),
  decision    varchar(10) NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
  comment     text NULL CHECK (decision <> 'REJECTED' OR coalesce(btrim(comment), '') <> ''),
  decided_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_campaign_review_campaign ON campaign_review (campaign_id);
