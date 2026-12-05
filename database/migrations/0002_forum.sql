CREATE TABLE post (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES user_account (id),
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 5000),
  status text NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('PUBLISHED', 'HIDDEN', 'REMOVED', 'DELETED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_post_public ON post (created_at DESC, id DESC) WHERE status = 'PUBLISHED';
CREATE INDEX ix_post_author ON post (author_id);

CREATE TABLE post_image (
  post_id uuid PRIMARY KEY REFERENCES post (id),
  url text NOT NULL,
  public_id text NOT NULL
);

CREATE TABLE comment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES post (id),
  author_id uuid NOT NULL REFERENCES user_account (id),
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_comment_post ON comment (post_id, created_at, id);

CREATE TABLE reaction (
  post_id uuid NOT NULL REFERENCES post (id),
  user_id uuid NOT NULL REFERENCES user_account (id),
  type text NOT NULL CHECK (type IN ('LIKE', 'LOVE', 'SUPPORT')),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE post_report (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES post (id),
  reporter_id uuid NOT NULL REFERENCES user_account (id),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ACTION_TAKEN', 'DISMISSED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES user_account (id),
  UNIQUE (post_id, reporter_id)
);
CREATE INDEX ix_post_report_open ON post_report (post_id, created_at) WHERE status = 'OPEN';
