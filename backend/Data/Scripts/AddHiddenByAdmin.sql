-- Remembers that a template was made private by an admin, not by its owner.
-- Only these templates can be made public again from the admin page.
-- The owner changing the visibility clears the flag.
-- Safe to run more than once.

ALTER TABLE templates ADD COLUMN IF NOT EXISTS hidden_by_admin boolean NOT NULL DEFAULT false;
