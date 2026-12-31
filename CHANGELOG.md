# Changelog

## 1.3.0 — 2026-12-31

- Added explicit watchlist removal in the UI and authenticated `DELETE /api/watchlist/:symbol` endpoint. Prevents removing the final pair and preserves journal history; handles first-run default symbols.
- Replaced inward-clipped ATR/swing stop logic with a structural invalidation plan. Stops remain beyond the selected active zone/swing; excessively wide or too-close stops, missing structural anchors, wrong-side stops and sub-1.5R plans block `PAPER SETUP` through an explicit risk-plan validity gate.
- Added deterministic 4H chart-pattern recognition: Head & Shoulders, inverse Head & Shoulders, double/triple tops and bottoms, triangles, wedges and flags. Separates `FORMING` from close-confirmed `CONFIRMED`, suppresses highly overlapping same-direction subpatterns and documents all thresholds.
- Preserved 23 candlestick recognizers; their list is informative and does not directly create entry signals.
- Refined 15m entry model with zone touch, liquidity sweep, local structure break, explicit ATR guardrails and opposition veto from confirmed 4H chart patterns. It remains experimental.
- Fixed stale TP/SL chart overlays: only open journal positions draw position rectangles; close/delete events repaint the chart.
- Moved the browser APP_TOKEN from persistent localStorage to sessionStorage with migration of an existing token. This reduces persistence; it is not an XSS defense.
- Added D1 query indexes in `0002_indexes.sql` and bounded snapshot retention; made watchlist deletion safe on a first-run empty D1 and prevented malformed backup symbol arrays from erasing a valid watchlist.
- Corrected browser backtest to keep signal-time structural stop/target instead of translating a risk distance to next-day entry. Added invalidation-gap filter and conservative same-bar stop-first handling.
- Rebuilt Worker-light audit to fetch 1D and 4H independently, enforce a strict as-of cutoff, include explicit costs, and clearly separate its results from browser SMC/15m.
- Added standalone backtest-engine tests, chart-pattern/risk-plan tests, Worker API tests, and an optional post-deploy smoke check.
- Added `STRATEGY.md` documenting rules, thresholds, sources and validation limits.

## 1.0.0 — 2026-12-26

GitHub + Cloudflare package: Workers Static Assets PWA, Worker API/cache/Cron, D1 journal/settings/watchlist/snapshots, KV cache, APP_TOKEN auth, Telegram optional alerts, GitHub CI + weekly heavy backtest + manual deploy, docs EN/FA summary.
