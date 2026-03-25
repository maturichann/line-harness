-- Add account_id to friends for multi-account filtering
ALTER TABLE friends ADD COLUMN account_id TEXT REFERENCES line_accounts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_friends_account_id ON friends (account_id);
