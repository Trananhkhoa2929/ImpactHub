ALTER TABLE comment
  ADD COLUMN parent_id uuid,
  ADD CONSTRAINT comment_post_id_unique UNIQUE (post_id, id),
  ADD CONSTRAINT comment_same_post_parent FOREIGN KEY (post_id, parent_id) REFERENCES comment(post_id, id),
  ADD CONSTRAINT comment_not_self CHECK (parent_id <> id);

CREATE TABLE comment_reaction (
  comment_id uuid NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES user_account(id),
  type text NOT NULL CHECK (type IN ('LIKE', 'LOVE', 'SUPPORT')),
  PRIMARY KEY (comment_id, user_id)
);
