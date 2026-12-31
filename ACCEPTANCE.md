# Acceptance: Muse link ability -> this package
| Ability | Package | Limit |
|---|---|---|
| Live price | Browser Binance WS + Worker ticker proxy/cache, LIVE/STALE | Binance/region dependent |
| Auto-scan BTC/ETH/SOL + add pairs 1D/4H | Yes, browser + Cron snapshots | Cron light gate |
| SMC FVG/OB/BOS/CHoCH/sweep/SR/premium-discount visual | Yes, full frontend engine | Browser compute |
| Candlestick and geometric chart patterns | 23 candle patterns + 13 chart-pattern IDs with forming/confirmed states | Deterministic heuristics; not predictive proof |
| Structural stop/target planning | Zone/swing invalidation, ATR buffer, risk gates | Rejects missing or out-of-range structure; no forced stop clipping |
| Watchlist management | Add and remove with authenticated cloud DELETE | At least one pair remains; open journal positions block removal |
| Five-family verdict/reasons/conflicts/invalidation/next | Yes | Paper only, not proven |
| Hard gates/risk/journal/backtest/EN-FA/manual/audit | Yes | Backtest small-sample warnings |
| Persistent journal/settings sync | D1 + APP_TOKEN | Token entry per device |
| Scheduled refresh/alerts | Cloudflare Cron 4H/daily + Telegram optional | Telegram setup required |
| Independent link PC/mobile PWA | workers.dev HTTPS | Free-tier/no SLA |
| Export/import backup | App JSON/CSV + /api/export/import | Store privately |
