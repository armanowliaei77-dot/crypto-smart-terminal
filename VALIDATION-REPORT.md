# v1.3.0 — Validation report

Validation performed against the source tree in this release package.

## Completed locally

- `npm test`: **61 tests passed, 0 failed**. Coverage includes 23 candlestick recognizers, all 13 geometric chart-pattern IDs (including forming/confirmed Head & Shoulders and inverse Head & Shoulders), structural stop rejection cases, 15m entry conditions, closed-candle/as-of protections, conservative same-bar backtest resolution, Worker API authentication, watchlist deletion guards, malformed/oversized request bodies and watchlist-import safety.
- `npm run audit`: **passed**. Checks frontend features, absence of external CDN script dependencies, secret scan, Wrangler/D1/assets configuration, Service Worker API-cache exclusion, structural risk-plan gating and malformed watchlist import handling.
- `node --check`: passed for all `.js` and `.mjs` source/test files; the inline application script in `public/index.html` also passed syntax checking.
- SQLite validation: both D1 migration SQL files applied successfully to a temporary SQLite database; expected indexes were created; the snapshot-retention statement retained the newest 2,000 rows.
- ZIP integrity: release archive is checked with `unzip -t` before delivery.

## Not verified in this environment

- The historical Binance fetch/backtest job was attempted, but outbound network requests from this execution environment failed (`fetch failed`). Consequently, no live historical performance result is asserted or included as proof. The repeatable Worker-light backtest script is included for a network-enabled environment.
- A live Cloudflare deployment, remote D1 migration, authenticated cloud sync and post-deployment smoke test were not run because they require the owner's Cloudflare account, deployment URL, database identifiers and secrets. Follow `DEPLOYMENT.md`; run the optional `npm run smoke` after deployment.
- Automated browser end-to-end testing against a real browser session was not completed. The release has static analysis, syntax checks, unit/API tests and SQL validation, but those do not prove the absence of every runtime/UI defect.

## Interpretation

The recognizers are deterministic geometric heuristics. The academic and platform references in `STRATEGY.md` support systematic pattern definition, evaluation discipline, ATR interpretation, market-data retrieval and database practices; they do **not** validate the exact thresholds here or establish profitability. This build is for analysis and paper trading only.
