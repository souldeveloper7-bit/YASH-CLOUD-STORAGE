CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, action TEXT NOT NULL, file_id INTEGER, created INTEGER NOT NULL DEFAULT (unixepoch()));

CREATE TABLE IF NOT EXISTS broadcast_draft(owner TEXT PRIMARY KEY,body TEXT,mode TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS broadcast_jobs(id INTEGER PRIMARY KEY AUTOINCREMENT,body TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'queued',cursor INTEGER NOT NULL DEFAULT 0,max_user INTEGER NOT NULL,sent INTEGER NOT NULL DEFAULT 0,failed INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL DEFAULT(unixepoch()));

CREATE TABLE IF NOT EXISTS broadcast_users(id INTEGER PRIMARY KEY AUTOINCREMENT,bot_id TEXT NOT NULL,user_id TEXT NOT NULL,subscribed INTEGER NOT NULL DEFAULT 1,pin_message INTEGER,seen INTEGER NOT NULL DEFAULT 0,UNIQUE(bot_id,user_id));

CREATE TABLE IF NOT EXISTS channels (id TEXT PRIMARY KEY, label TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1);

CREATE TABLE IF NOT EXISTS files (id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, source_message INTEGER NOT NULL, archive_message INTEGER NOT NULL, unique_file TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, bytes INTEGER NOT NULL DEFAULT 0, folder TEXT NOT NULL DEFAULT '', favorite INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT (unixepoch()), archive_chat TEXT, tags TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', mirror_chat TEXT, mirror_message INTEGER, telegram_file_id TEXT, encrypted INTEGER NOT NULL DEFAULT 0, downloads INTEGER NOT NULL DEFAULT 0, archive_details_message INTEGER, batch_id TEXT, UNIQUE(owner,source_message));

CREATE TABLE IF NOT EXISTS folders (owner TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY(owner,name));

CREATE TABLE IF NOT EXISTS health_checks (channel_id TEXT PRIMARY KEY, ok INTEGER NOT NULL, checked INTEGER NOT NULL, detail TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS managed_admin_flags(bot_id TEXT PRIMARY KEY,paused INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS managed_admin_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS managed_admin_ui(owner TEXT PRIMARY KEY,bot_id TEXT,page INTEGER NOT NULL DEFAULT 0,mode TEXT NOT NULL DEFAULT 'home');

CREATE TABLE IF NOT EXISTS managed_storage_bots(bot_id TEXT PRIMARY KEY,owner TEXT NOT NULL,username TEXT NOT NULL,status TEXT NOT NULL,event_id INTEGER NOT NULL,updated INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS managed_storage_files(id INTEGER PRIMARY KEY AUTOINCREMENT,bot_id TEXT NOT NULL,owner TEXT NOT NULL,source_message INTEGER NOT NULL,kind TEXT NOT NULL,name TEXT NOT NULL,bytes INTEGER NOT NULL,telegram_file_id TEXT NOT NULL,UNIQUE(bot_id,owner,source_message));

CREATE TABLE IF NOT EXISTS managed_storage_instances(bot_id TEXT NOT NULL,owner TEXT NOT NULL,channel_id TEXT,last_tick INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(bot_id,owner));

CREATE TABLE IF NOT EXISTS managed_storage_shares(token TEXT PRIMARY KEY,bot_id TEXT NOT NULL,owner TEXT NOT NULL,file_id INTEGER NOT NULL,expires INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, state TEXT NOT NULL DEFAULT 'pending', quota INTEGER NOT NULL DEFAULT 5368709120, created INTEGER NOT NULL DEFAULT (unixepoch()));

CREATE TABLE IF NOT EXISTS nx_announcement(id TEXT PRIMARY KEY,kind TEXT NOT NULL,body TEXT NOT NULL,media_id TEXT,name TEXT NOT NULL DEFAULT '',category TEXT NOT NULL,due INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL DEFAULT 'queued',lease INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL DEFAULT(unixepoch()));

CREATE TABLE IF NOT EXISTS nx_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL DEFAULT(unixepoch()));

CREATE TABLE IF NOT EXISTS nx_dirty(bot TEXT PRIMARY KEY, touched INTEGER NOT NULL DEFAULT(unixepoch()));

CREATE TABLE IF NOT EXISTS nx_draft(owner TEXT PRIMARY KEY,kind TEXT NOT NULL DEFAULT 'text',body TEXT NOT NULL DEFAULT '',media_id TEXT,bytes INTEGER NOT NULL DEFAULT 0,name TEXT NOT NULL DEFAULT '',category TEXT NOT NULL DEFAULT 'service',due INTEGER NOT NULL DEFAULT 0,mode TEXT NOT NULL DEFAULT 'compose');

CREATE TABLE IF NOT EXISTS nx_failed(bot TEXT NOT NULL, job TEXT NOT NULL, file_id INTEGER NOT NULL, PRIMARY KEY(bot,job,file_id));

CREATE TABLE IF NOT EXISTS nx_health(bot TEXT PRIMARY KEY, checked INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'unknown', pending INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS nx_media_cache(job TEXT NOT NULL,bot TEXT NOT NULL,file_id TEXT NOT NULL,PRIMARY KEY(job,bot));

CREATE TABLE IF NOT EXISTS nx_motion(bot TEXT NOT NULL,job TEXT NOT NULL,message_id INTEGER NOT NULL,total INTEGER NOT NULL DEFAULT 0,last_edit INTEGER NOT NULL DEFAULT 0,last_done INTEGER NOT NULL DEFAULT -1,PRIMARY KEY(bot,job));

CREATE TABLE IF NOT EXISTS nx_pins(bot TEXT NOT NULL,user TEXT NOT NULL,checked INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(bot,user));

CREATE TABLE IF NOT EXISTS nx_policy(bot TEXT NOT NULL,token TEXT NOT NULL,recipient TEXT NOT NULL,PRIMARY KEY(bot,token));

CREATE TABLE IF NOT EXISTS nx_preferences(user TEXT PRIMARY KEY,promos INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS nx_rate(bot TEXT NOT NULL,user TEXT NOT NULL,window INTEGER NOT NULL,hits INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(bot,user));

CREATE TABLE IF NOT EXISTS nx_recipient(job TEXT NOT NULL,bot TEXT NOT NULL,user TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'queued',attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(job,bot,user));

CREATE TABLE IF NOT EXISTS nx_sessions(bot TEXT NOT NULL, user TEXT NOT NULL, mode TEXT NOT NULL, data TEXT NOT NULL DEFAULT '', page INTEGER NOT NULL DEFAULT 0, touched INTEGER NOT NULL DEFAULT(unixepoch()), PRIMARY KEY(bot,user));

CREATE TABLE IF NOT EXISTS nx_titles(bot TEXT NOT NULL, user TEXT NOT NULL, group_id TEXT NOT NULL, title TEXT NOT NULL, PRIMARY KEY(bot,user,group_id));

CREATE TABLE IF NOT EXISTS nx_transfer(bot TEXT NOT NULL, viewer TEXT NOT NULL, job TEXT NOT NULL, group_id TEXT NOT NULL, token TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'running', sent INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, retry_of TEXT, created INTEGER NOT NULL DEFAULT(unixepoch()), updated INTEGER NOT NULL DEFAULT(unixepoch()), PRIMARY KEY(bot,job));

CREATE TABLE IF NOT EXISTS nx_trash(bot TEXT NOT NULL,user TEXT NOT NULL,file_id INTEGER NOT NULL,group_id TEXT NOT NULL DEFAULT '',deleted_at INTEGER NOT NULL DEFAULT(unixepoch()),PRIMARY KEY(bot,user,file_id));

CREATE TABLE IF NOT EXISTS nx_upload_pause(bot TEXT NOT NULL,user TEXT NOT NULL,group_id TEXT NOT NULL,PRIMARY KEY(bot,user));

CREATE TABLE IF NOT EXISTS prefs (owner TEXT PRIMARY KEY, folder TEXT NOT NULL DEFAULT '', upload_expiry INTEGER NOT NULL DEFAULT 0, archive_consent INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS processed_updates (id INTEGER PRIMARY KEY, state TEXT NOT NULL, touched INTEGER NOT NULL DEFAULT (unixepoch()));

CREATE TABLE IF NOT EXISTS runtime_errors(id INTEGER PRIMARY KEY,scope TEXT,detail TEXT,created INTEGER DEFAULT(unixepoch()));

CREATE TABLE IF NOT EXISTS shares (token TEXT PRIMARY KEY, file_id INTEGER NOT NULL, owner TEXT NOT NULL, expires INTEGER NOT NULL, recipient TEXT, max_uses INTEGER NOT NULL DEFAULT 0, used_count INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS storage_archive_consent (owner TEXT PRIMARY KEY, accepted INTEGER NOT NULL DEFAULT (unixepoch()));

CREATE TABLE IF NOT EXISTS storage_archive_jobs (file_id INTEGER PRIMARY KEY,owner TEXT NOT NULL,operation TEXT NOT NULL DEFAULT 'copy',attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,last_error TEXT);

CREATE TABLE IF NOT EXISTS storage_delivery (viewer TEXT PRIMARY KEY,group_id TEXT NOT NULL,token TEXT NOT NULL,cursor INTEGER NOT NULL DEFAULT 0, lease_until INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, job_id TEXT NOT NULL DEFAULT '', retries INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS storage_engine (name TEXT PRIMARY KEY,lease_until INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS storage_groups (id TEXT PRIMARY KEY,owner TEXT NOT NULL,seconds INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'active',created INTEGER NOT NULL DEFAULT (unixepoch()),finished INTEGER,token TEXT UNIQUE,expires INTEGER,status_message INTEGER,status_count INTEGER NOT NULL DEFAULT 0,status_updated INTEGER NOT NULL DEFAULT 0, status_lease INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS storage_ui (owner TEXT PRIMARY KEY, mode TEXT NOT NULL DEFAULT 'home', file_id INTEGER, duration INTEGER, page INTEGER NOT NULL DEFAULT 0, group_id TEXT);

CREATE TABLE IF NOT EXISTS upload_batches (id TEXT PRIMARY KEY,owner TEXT NOT NULL,folder TEXT NOT NULL DEFAULT '',duration INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'active',created INTEGER NOT NULL DEFAULT (unixepoch()),finished INTEGER,share_token TEXT UNIQUE,expires INTEGER, status_message INTEGER, status_updated INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS upload_jobs (owner TEXT NOT NULL, message_id INTEGER NOT NULL, state TEXT NOT NULL, touched INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY(owner,message_id));

CREATE TABLE IF NOT EXISTS vault_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE INDEX IF NOT EXISTS audit_owner_id ON audit(owner,id DESC);

CREATE INDEX IF NOT EXISTS files_batch_idx ON files(batch_id,owner,id);

CREATE INDEX IF NOT EXISTS files_owner_bytes ON files(owner,deleted,bytes,id);

CREATE INDEX IF NOT EXISTS files_owner_fav ON files(owner,deleted,favorite,id);

CREATE INDEX IF NOT EXISTS files_owner_folder ON files(owner,deleted,folder,id DESC);

CREATE INDEX IF NOT EXISTS files_owner_kind ON files(owner,deleted,kind,id DESC);

CREATE INDEX IF NOT EXISTS files_owner_name ON files(owner,deleted,name COLLATE NOCASE,id);

CREATE INDEX IF NOT EXISTS files_owner_state ON files(owner,deleted,id DESC);

CREATE INDEX IF NOT EXISTS files_owner_unique ON files(owner,unique_file,deleted);

CREATE INDEX IF NOT EXISTS managed_storage_bots_owner ON managed_storage_bots(owner,updated);

CREATE INDEX IF NOT EXISTS managed_storage_files_owner ON managed_storage_files(bot_id,owner,id);

CREATE INDEX IF NOT EXISTS managed_storage_shares_file ON managed_storage_shares(bot_id,owner,file_id);

CREATE INDEX IF NOT EXISTS nx_recipient_due ON nx_recipient(job,state,next_at);

CREATE INDEX IF NOT EXISTS nx_transfer_queue ON nx_transfer(state,bot,updated);

CREATE INDEX IF NOT EXISTS nx_transfer_view ON nx_transfer(bot,viewer,updated);

CREATE INDEX IF NOT EXISTS shares_expiry ON shares(expires);

CREATE INDEX IF NOT EXISTS shares_file_owner ON shares(file_id,owner);

CREATE INDEX IF NOT EXISTS shares_owner_expiry ON shares(owner,expires);

CREATE INDEX IF NOT EXISTS shares_owner_file ON shares(owner,file_id);

CREATE INDEX IF NOT EXISTS storage_archive_due ON storage_archive_jobs(next_at,lease_until);

CREATE INDEX IF NOT EXISTS storage_delivery_due ON storage_delivery(next_at,lease_until);

CREATE INDEX IF NOT EXISTS storage_file_list ON files(owner,deleted,id);

CREATE INDEX IF NOT EXISTS storage_group_files ON files(owner,batch_id,deleted,id);

CREATE UNIQUE INDEX IF NOT EXISTS storage_groups_active ON storage_groups(owner) WHERE state='active';

CREATE INDEX IF NOT EXISTS storage_groups_owner ON storage_groups(owner,created);

CREATE INDEX IF NOT EXISTS updates_touched ON processed_updates(touched);

CREATE UNIQUE INDEX IF NOT EXISTS upload_batches_one_active ON upload_batches(owner) WHERE state='active';

CREATE INDEX IF NOT EXISTS upload_jobs_touched ON upload_jobs(touched);

INSERT OR IGNORE INTO storage_engine(name) VALUES('archive');

-- Additive V4.3 migration. No existing storage or share records are modified.
CREATE TABLE IF NOT EXISTS nx_share_alias(bot TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('g','s')),token TEXT NOT NULL,owner TEXT NOT NULL,slug TEXT NOT NULL,code TEXT,code_expires INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(bot,kind,token),UNIQUE(bot,slug),UNIQUE(bot,code));
CREATE TABLE IF NOT EXISTS nx_used_codes(bot TEXT NOT NULL,code TEXT NOT NULL,PRIMARY KEY(bot,code));
CREATE TABLE IF NOT EXISTS nx_code_limits(scope TEXT PRIMARY KEY,window INTEGER NOT NULL,hits INTEGER NOT NULL);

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
