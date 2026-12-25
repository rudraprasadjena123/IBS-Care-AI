-- Existing accounts count as verified; new ones start unverified.
ALTER TABLE user_accounts ADD COLUMN email_verified BIT(1) NOT NULL DEFAULT b'1';
ALTER TABLE user_accounts ALTER COLUMN email_verified SET DEFAULT b'0';

CREATE TABLE account_tokens (
    token_hash CHAR(64) NOT NULL PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    purpose VARCHAR(10) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_token_user FOREIGN KEY (user_id) REFERENCES user_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
