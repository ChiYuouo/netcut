-- v2 encryption stores a unique salt and the KDF cost with every note.
-- Existing rows remain readable as v1 records.
ALTER TABLE notes ADD COLUMN crypto_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE notes ADD COLUMN salt TEXT NOT NULL DEFAULT '';
ALTER TABLE notes ADD COLUMN kdf_iterations INTEGER NOT NULL DEFAULT 180000;
