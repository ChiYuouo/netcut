-- Existing notes without an expiry are converted to a seven-day retention period.
UPDATE notes
SET expires_at = datetime(CURRENT_TIMESTAMP, '+7 days')
WHERE expires_at IS NULL;
