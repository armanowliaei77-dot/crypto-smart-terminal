# Strategy and signal specification — v1.3.0

## Purpose and status

This terminal is a deterministic, rule-based research and paper-trading tool. It is not a trained predictive model, does not place orders, and has no demonstrated profitability claim. Pattern names are algorithmic descriptions of price geometry, not guarantees of a future move. All numeric tolerances below are implementation choices that must be validated on unseen market data; they are not universal market laws.

## Main browser verdict

The full browser engine produces five directional votes, each in `{-1, 0, +1}`:

1. **Trend:** daily EMA20/EMA50/EMA200 context, with 4H EMA20/EMA50 alignment.
2. **Momentum:** RSI(14) and MACD histogram direction.
3. **SMC structure/location:** live, unmitigated FVG or order-block zone; recent BOS/CHoCH and liquidity-sweep context.
4. **Range location:** price position in the trailing 60-day high/low range; discount at or below 35%, premium at or above 65%.
5. **Volume:** last closed daily candle volume relative to the 20-day average; the existing 1.15x threshold is retained.

The score is the sum of those five votes (-5 to +5). A score alone cannot create a `PAPER SETUP`: data freshness/history, volatility, SMC alignment, 4H conflict, risk-plan validity, minimum 1.5R and range-location gates remain in force. `WATCH` and `NO TRADE` are valid outcomes; the system is allowed to return no trade.

## Structural risk plan

The browser engine now asks `CandlePatterns.riskPlan()` for a plan. The preferred stop anchor is the more conservative of the active directional zone boundary and the latest confirmed directional swing that occurs after the zone was created. A buffer of `max(0.12 × ATR(14), 0.05% × entry)` is placed beyond that anchor.

The structural stop is never moved inward merely to fit a preferred risk width. An ATR-only fallback is reported for information but is not eligible for a setup. The current acceptance gates are 0.25–3.5 ATR stop distance and at least 1.5R reward/risk. The target uses the nearest valid S/R cluster only when it is closer than 2R; otherwise the target is 2R. If the nearer structural target makes the ratio lower than 1.5R, the setup is rejected.

These are explicit product guardrails, not externally established optimal constants. ATR measures volatility rather than direction; its use as a volatility-aware sizing reference does not prove a stop will avoid losses. See Fidelity's ATR guide in Sources.

## Candlestick and chart-pattern recognition

### Candlestick patterns

The detector recognizes 23 common candle formations (including doji variants, hammer/shooting-star family, engulfing/harami, piercing/dark-cloud, tweezer, morning/evening star, and three-soldier/three-crow groups). Some rules use the preceding ten candles as relative body/range context. Crypto is continuous, so star patterns do not require session gaps. These are displayed as recent observations; they do not independently add a vote to the five-family verdict or trigger a trade.

### Chart patterns

The 4H geometric recognizer includes:

- Head and Shoulders / Inverse Head and Shoulders
- Double Top / Double Bottom
- Triple Top / Triple Bottom
- Ascending, Descending and Symmetrical Triangles
- Rising and Falling Wedges
- Bull and Bear Flags

Pivots use three bars on each side by default and are not exposed until the right-side confirmation bars have closed. The baseline similarity tolerance is `max(0.75 × ATR(14), 0.35% × price)`; breakout confirmation uses a close beyond the computed neckline/boundary by `0.08 × ATR`. Only patterns whose confirmation/last structural point is within the most recent 20 bars are displayed. Overlapping same-direction subpatterns are suppressed in favor of the larger structure where their intervals overlap by at least 70%.

`FORMING` means the geometry exists but breakout is not confirmed. `CONFIRMED` means a completed candle closed through the calculated neckline/boundary after the final pivot was confirmable. For Head & Shoulders, the measured-move target projects the head-to-neckline height from the neckline at breakout; inverse Head & Shoulders uses the mirrored calculation. It does not mean the pattern is statistically predictive. The 15m entry model only uses an opposing confirmed 4H pattern as a conservative veto; the chart patterns are not themselves a 5-family score vote.

The geometry tolerances are heuristic and require out-of-sample review. The academic paper by Lo, Mamaysky and Wang is relevant because it demonstrates a systematic method for turning subjective chart patterns into algorithms, but its tested universe was US equities from 1962–1996. It does not validate these exact rules for modern crypto markets.

## 15m entry model

The model is explicitly marked experimental. It requires at least 60 closed 15m candles, an aligned daily/1H direction, and a live higher-timeframe (4H) OB/FVG zone. It looks for:

1. A touch of that zone.
2. A sweep beyond the prior 20-candle low/high followed by a close back across the swept level.
3. Within six subsequent candles, a close at least 0.05 ATR beyond the pre-sweep local structure measured from the prior six bars.
4. A stop 0.1 ATR beyond the sweep wick, with stop distance constrained to 0.2–2.5 ATR.
5. A 2R target before fees; stale triggers are downgraded to `WATCH` rather than chased.

The model does not use a detected candlestick name as an entry trigger. The candle-pattern list is descriptive. This separation is intentional: a visually familiar candle should not silently become a trade rule without its own measured evidence.

## Backtesting and non-lookahead controls

The browser replay evaluates the browser's daily verdict with the available closed 4H context. It enters at the next daily open, keeps the signal's original structural stop and target unchanged, rejects a next-open gap that invalidates the plan or lowers the achievable planned ratio below 1.5R, checks the stop before the target when both occur in one candle, and charges the user-entered fee and slippage on both entry and exit. It reports the first 60% of the sample as in-sample and the final 40% as out-of-sample. This simple chronological split is a diagnostic, not a fully optimized rolling walk-forward study.

`scripts/backtest.mjs` is a separate Worker-light audit. It fetches actual 1D and 4H candle series independently from Binance, applies a strict as-of cut so no 4H bar closing after the daily signal close is visible, enters at the next daily open, uses an explicitly declared 1.5× signal-day ATR stop, 1.8R target, 20-day maximum hold, 10 basis points per side by default, and stop-first same-bar resolution. It evaluates only the simplified Worker alert rules. It is **not** a backtest of the full browser SMC engine or 15m entry model. Both reporting paths deliberately label results as unproven.

A credible strategy validation still needs more than a positive result on one historical split: more symbols and regimes, sufficiently long out-of-sample periods, realistic spread/fees/slippage/funding where relevant, sensitivity analysis, multiple-testing/data-snooping controls, and forward paper trading. A 2024 Bitcoin study by Deprez and Frömmel explicitly considers a very large search over candidate rules, realistic trading costs and out-of-sample evaluation; that study is a validation-method reference, not evidence for this terminal's custom rules.

## Sources

- Lo, A.W., Mamaysky, H. & Wang, J. (2000), *Foundations of Technical Analysis: Computational Algorithms, Statistical Inference, and Empirical Implementation*, Journal of Finance 55(4), 1705–1765. https://doi.org/10.1111/0022-1082.00265
- Deprez, N. & Frömmel, M. (2024), *Are simple technical trading rules profitable in bitcoin markets?*, International Review of Economics & Finance 93(B), 858–874. https://doi.org/10.1016/j.iref.2024.05.003
- Fidelity, *Average True Range (ATR)* — definition, True Range calculation and volatility interpretation. https://www.fidelity.com/learning-center/trading-investing/technical-analysis/technical-indicator-guide/atr
- Binance Spot API, public market-data endpoints and Kline/candlestick data. https://github.com/binance/binance-spot-api-docs/blob/master/faqs/market_data_only.md
- Cloudflare D1, *Use indexes* and *Migrations* — index trade-offs and versioned schema migrations. https://developers.cloudflare.com/d1/best-practices/use-indexes/ and https://developers.cloudflare.com/d1/reference/migrations/
