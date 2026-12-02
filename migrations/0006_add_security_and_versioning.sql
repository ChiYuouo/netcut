-- Upgrade schema for server-verified auth_hash and optimistic locking version.
-- Drop legacy pre-v3 notes since backward compatibility is not required.
DELETE FROM notes WHERE crypto_version < 3;

ALTER TABLE notes ADD COLUMN auth_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE notes ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
