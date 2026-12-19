-- Additive migration: short-lived OAuth/import jobs only; existing vaults are untouched.
CREATE TABLE IF NOT EXISTS nx_gp_jobs(
 id TEXT PRIMARY KEY,bot TEXT NOT NULL,user TEXT NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()),
 state TEXT NOT NULL DEFAULT 'new',ticket_hash TEXT UNIQUE,browser_hash TEXT,state_hash TEXT UNIQUE,verifier TEXT,access TEXT,
 picker_id TEXT,picker_url TEXT,queue TEXT,title TEXT NOT NULL DEFAULT '',seconds INTEGER NOT NULL DEFAULT 86400,
 group_id TEXT NOT NULL,share_token TEXT NOT NULL,expires INTEGER NOT NULL,next_at INTEGER NOT NULL DEFAULT 0,
 saved INTEGER NOT NULL DEFAULT 0,skipped INTEGER NOT NULL DEFAULT 0,total INTEGER NOT NULL DEFAULT 0,
 cursor INTEGER NOT NULL DEFAULT 0,inflight INTEGER NOT NULL DEFAULT 0,cancel INTEGER NOT NULL DEFAULT 0,notice TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS nx_gp_one_active ON nx_gp_jobs(user) WHERE state IN ('new','oauth','exchange','picking','listing','importing');
CREATE INDEX IF NOT EXISTS nx_gp_due ON nx_gp_jobs(state,next_at,expires);
CREATE TABLE IF NOT EXISTS nx_gp_lock(name TEXT PRIMARY KEY,lease INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO nx_gp_lock(name) VALUES('pump');
CREATE TABLE IF NOT EXISTS nx_gp_erase(bot TEXT NOT NULL,user TEXT NOT NULL,file_id INTEGER NOT NULL,due INTEGER NOT NULL,PRIMARY KEY(bot,user,file_id));
CREATE INDEX IF NOT EXISTS nx_gp_erase_due ON nx_gp_erase(due);
