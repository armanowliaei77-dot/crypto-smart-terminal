-- Indexes match the current query paths; INTEGER PRIMARY KEY columns already have rowid indexes.
CREATE INDEX IF NOT EXISTS idx_journal_opened_at ON journal(opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_journal_symbol_status ON journal(symbol, status);
CREATE INDEX IF NOT EXISTS idx_snapshots_symbol_id ON snapshots(symbol, id DESC);
CREATE INDEX IF NOT EXISTS idx_watchlist_position_symbol ON watchlist(position, symbol);
