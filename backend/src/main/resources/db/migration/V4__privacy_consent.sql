-- Existing accounts stay NULL (never asked). New accounts record the notice version they accepted.
ALTER TABLE user_accounts ADD COLUMN privacy_version VARCHAR(20) NULL;
ALTER TABLE user_accounts ALTER COLUMN privacy_version SET DEFAULT '2026-12';
