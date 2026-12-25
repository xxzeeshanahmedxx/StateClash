-- 0002_google_auth.sql
ALTER TABLE users ADD COLUMN google_sub TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users (google_sub);
" path":"C:\Users\z\StateClash\migrations\0002_google_auth.sql"}