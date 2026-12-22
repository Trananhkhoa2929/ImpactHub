-- UC-07: the author can attach one of their own approved campaigns to a forum post; the post then shows its name and funding progress.
ALTER TABLE post ADD COLUMN campaign_id uuid REFERENCES campaign (id);
