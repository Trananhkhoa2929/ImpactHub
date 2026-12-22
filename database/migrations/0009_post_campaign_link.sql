-- PA5 extension of UC-07: a post may link one campaign of its author, so that readers can open it and donate.
-- ForumService.publish checks that the author owns the campaign and that it is ACTIVE.
ALTER TABLE post ADD COLUMN campaign_id uuid NULL REFERENCES campaign (id);
CREATE INDEX ix_post_campaign ON post (campaign_id) WHERE campaign_id IS NOT NULL;
