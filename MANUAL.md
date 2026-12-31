# Manual
Open link > check LIVE + time > read board verdict first. NO TRADE = do nothing. WATCH = wait for next condition. PAPER SETUP = open pair, verify SMC zones, invalidation, risk calculator (default small risk, no leverage), add to paper journal only. Never live-trade because app said so; backtest NOT PROVEN.
Tabs: Terminal (chart/zones/reasons/conflicts), Journal (D1 synced when Cloud ON), Backtest (daily verdict replay, fees/slippage, fixed signal-time structural levels, out-of-sample warning), Manual, Audit (self-tests/data status).
Add pair: type XRP or XRPUSDT. Language EN/FA button. Backup: Journal export/import + /api/export with token (BACKUP-RESTORE.md).
## خلاصه فارسی
اول وضعیت LIVE و زمان را چک کن. NO TRADE یعنی هیچ کاری نکن. WATCH یعنی صبر کن. PAPER SETUP فقط برای معامله آزمایشی روی کاغذ است، نه پول واقعی. ناحیه‌ها، ابطال و ریسک را چک کن، بعد در ژورنال ثبت کن. این سیستم سود را تضمین نمی‌کند و هنوز اثبات نشده است.


## v1.3.0 additions
- Watchlist cards now have a remove (×) control. A pair with an open paper-journal position cannot be removed; close it first. Its historical journal records are retained. The final watchlist symbol cannot be removed.
- The Entry panel lists recent 15m candlestick formations and 4H chart-pattern observations. `در حال شکل‌گیری` is not a breakout; `تأییدشده` means a closed candle crossed the computed boundary. Pattern recognition is geometric and heuristic, not a buy/sell promise.
- The 15m setup needs an aligned 1D/1H direction, a live 4H OB/FVG zone, a 15m sweep, and a close through local structure. It is experimental and not backtested independently.
- Structural stop levels are never pulled closer just to satisfy an ATR cap. If the stop is missing, too close, too wide or leaves less than 1.5R, the terminal does not issue `PAPER SETUP`.
- See `STRATEGY.md` for exact definitions, limits and research references.
