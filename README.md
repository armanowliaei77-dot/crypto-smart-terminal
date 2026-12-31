# Crypto Smart Terminal — GitHub + Cloudflare FREE package v1.3.0
Independent of Muse. Paper-trading decision support only. No order execution, no exchange keys, no profit guarantee, strategy NOT PROVEN.
## Version 1.3.0
See `CHANGELOG.md` for implemented changes and `STRATEGY.md` for the exact signal rules, thresholds, references, and validation limitations. The chart-pattern and 15m detectors are deterministic heuristics, not validated profitable strategies.
## Architecture
GitHub = code/backup/CI/heavy weekly backtest. Cloudflare Workers Static Assets = PWA link. Worker API = Binance public proxy/cache + private journal/settings/watchlist in D1 + Cron snapshots + optional Telegram alerts. Browser = full SMC engine (FVG/OB/BOS/CHoCH/sweeps/SR/premium-discount), five-family verdicts, chart, risk, backtest, EN/FA, manual/audit, Binance WebSocket live price.
## Quick start
Read DEPLOYMENT.md. You need your own free GitHub + Cloudflare accounts. Replace D1/KV placeholder IDs in wrangler.jsonc, set APP_TOKEN secret, deploy. Cost $0 within free tiers; free limits/no SLA apply (LIMITS.md).
## API
GET /api/health /api/tickers /api/klines /api/board /api/audit/status (public, cached/rate-conscious)
DELETE /api/watchlist/:symbol (private, authenticated; cannot remove the final symbol)
Private (Bearer APP_TOKEN): /api/journal CRUD, /api/settings, /api/watchlist, /api/export, /api/import, /api/sync, /api/cron/run
