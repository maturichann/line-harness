-- Add account_id to all account-specific tables
ALTER TABLE scenarios ADD COLUMN account_id TEXT REFERENCES line_accounts(id) ON DELETE SET NULL;
ALTER TABLE auto_replies ADD COLUMN account_id TEXT REFERENCES line_accounts(id) ON DELETE SET NULL;
ALTER TABLE broadcasts ADD COLUMN account_id TEXT REFERENCES line_accounts(id) ON DELETE SET NULL;
ALTER TABLE templates ADD COLUMN account_id TEXT REFERENCES line_accounts(id) ON DELETE SET NULL;
ALTER TABLE reminders ADD COLUMN account_id TEXT REFERENCES line_accounts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_scenarios_account_id ON scenarios (account_id);
CREATE INDEX IF NOT EXISTS idx_auto_replies_account_id ON auto_replies (account_id);
CREATE INDEX IF NOT EXISTS idx_broadcasts_account_id ON broadcasts (account_id);
CREATE INDEX IF NOT EXISTS idx_templates_account_id ON templates (account_id);
CREATE INDEX IF NOT EXISTS idx_reminders_account_id ON reminders (account_id);
