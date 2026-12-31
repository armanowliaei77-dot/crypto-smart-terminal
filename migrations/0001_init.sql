CREATE TABLE IF NOT EXISTS journal(id TEXT PRIMARY KEY,symbol TEXT NOT NULL,side TEXT NOT NULL,entry REAL,stop REAL,target REAL,rr REAL,verdict TEXT,score REAL,opened_at INTEGER,status TEXT,result_r REAL,closed_at INTEGER,outcome TEXT,note TEXT,updated_at TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at TEXT);
CREATE TABLE IF NOT EXISTS watchlist(symbol TEXT PRIMARY KEY,position INTEGER,updated_at TEXT);
CREATE TABLE IF NOT EXISTS snapshots(id INTEGER PRIMARY KEY AUTOINCREMENT,symbol TEXT,verdict TEXT,score REAL,bias TEXT,payload TEXT,created_at TEXT);
CREATE TABLE IF NOT EXISTS cache(key TEXT PRIMARY KEY,value TEXT,expires_at INTEGER,updated_at TEXT);
CREATE TABLE IF NOT EXISTS audit_runs(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT,status TEXT,payload TEXT,created_at TEXT);
INSERT OR IGNORE INTO watchlist(symbol,position,updated_at) VALUES('BTCUSDT',0,datetime('now')),('ETHUSDT',1,datetime('now')),('SOLUSDT',2,datetime('now'));
