# v1.1.0 (paper trading only; strategy NOT PROVEN)
Fixed: import/storage sanitising; closed-candle verdicts; stale klines cache at candle close; flat RSI; nearest-level R:R; backtest uses 4H; cloud-backup import; remote delete sync; demo data no longer closes trades; equal highs/lows; tiny FVGs; stop wording.
Added: scripts/donchian.mjs (research benchmark: node scripts/donchian.mjs).
Open: open API routes without auth; server-over-local merge; replace-import not atomic; fees absent from sizing/journal; Worker light rule differs from browser engine; no browser or real Cloudflare test.

## v1.2.0
23 candle patterns (the v1.2 notes undercounted the detector ids; v1.3 documents the exact set), 15m entry model (experimental, not backtested), 1H/15m charts, TP/SL box, section tabs. Worker HTTP 451 still open.
