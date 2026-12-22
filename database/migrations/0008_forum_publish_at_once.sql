-- PA2 UC-07 and PA3 4.5.3: a forum post is public as soon as it is saved; administrators act on reports (UC-14).
-- Posts that waited for approval become public. Posts that an administrator had rejected stay out of public view.
UPDATE post SET status = 'PUBLISHED' WHERE status = 'PENDING';
UPDATE post SET status = 'HIDDEN' WHERE status = 'REJECTED';
DROP INDEX ix_post_pending;
ALTER TABLE post DROP CONSTRAINT post_status_check;
ALTER TABLE post ADD CONSTRAINT post_status_check CHECK (status IN ('PUBLISHED', 'HIDDEN', 'REMOVED', 'DELETED'));
ALTER TABLE post ALTER COLUMN status SET DEFAULT 'PUBLISHED';
