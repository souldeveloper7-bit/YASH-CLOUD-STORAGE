-- Additive V4.3 migration. No existing storage or share records are modified.
CREATE TABLE IF NOT EXISTS nx_share_alias(bot TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('g','s')),token TEXT NOT NULL,owner TEXT NOT NULL,slug TEXT NOT NULL,code TEXT,code_expires INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(bot,kind,token),UNIQUE(bot,slug),UNIQUE(bot,code));
CREATE TABLE IF NOT EXISTS nx_used_codes(bot TEXT NOT NULL,code TEXT NOT NULL,PRIMARY KEY(bot,code));
CREATE TABLE IF NOT EXISTS nx_code_limits(scope TEXT PRIMARY KEY,window INTEGER NOT NULL,hits INTEGER NOT NULL);
