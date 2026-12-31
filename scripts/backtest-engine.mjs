/* Walk-forward harness for the Worker LIGHT alert model only. */
const DAY = 86_400_000;
const FOUR_HOURS = 14_400_000;
const finite = n => Number.isFinite(n);

export function runLightWalkForward(symbol, dailyRows, h4Rows, lightVerdict, options = {}) {
  if (!Array.isArray(dailyRows) || !Array.isArray(h4Rows) || typeof lightVerdict !== "function") {
    throw new TypeError("dailyRows, h4Rows and lightVerdict are required");
  }
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const costBpsPerSide = Number.isFinite(options.costBpsPerSide) ? Math.max(0, options.costBpsPerSide) : 10;
  const atrMultiple = Number.isFinite(options.atrMultiple) ? Math.max(0.1, options.atrMultiple) : 1.5;
  const targetR = Number.isFinite(options.targetR) ? Math.max(0.1, options.targetR) : 1.8;
  const maxHoldBars = Number.isInteger(options.maxHoldBars) ? Math.max(1, options.maxHoldBars) : 20;
  const d = dailyRows.filter(r => Array.isArray(r) && +r[0] + DAY <= now).sort((a,b) => +a[0]-+b[0]);
  const h = h4Rows.filter(r => Array.isArray(r) && +r[0] + FOUR_HOURS <= now).sort((a,b) => +a[0]-+b[0]);
  if (d.length < 100 || h.length < 100) return { error: "Need at least 100 fully closed daily and 4H candles.", trades: [] };

  const earliestH4 = +h[0][0];
  const daily = d.filter(r => +r[0] >= earliestH4);
  const trades = [];
  let i = 80;
  while (i < daily.length - 1) {
    const signalDay = daily[i];
    const asOf = +signalDay[0] + DAY;
    const dailyHistory = daily.slice(0, i + 1);
    // Strict as-of cut: no 4H candle whose close is later than the daily signal close.
    const h4History = h.filter(r => +r[0] + FOUR_HOURS <= asOf);
    if (h4History.length < 80) { i++; continue; }
    const verdict = lightVerdict(symbol, dailyHistory, h4History);
    if (!verdict || verdict.verdict !== "PAPER SETUP" || !finite(+verdict.price) || !finite(+verdict.atrPct)) { i++; continue; }

    const dir = verdict.bias === "long" ? 1 : verdict.bias === "short" ? -1 : 0;
    if (!dir) { i++; continue; }
    const entryBar = daily[i + 1];
    const entry = +entryBar[1];
    const signalAtr = +verdict.price * (+verdict.atrPct / 100);
    if (!finite(entry) || !finite(signalAtr) || signalAtr <= 0) { i++; continue; }
    const risk = atrMultiple * signalAtr;
    const stop = entry - dir * risk;
    const target = entry + dir * risk * targetR;
    let exit = null, exitIndex = null, exitReason = "time";
    const end = Math.min(daily.length - 1, i + maxHoldBars);

    for (let j = i + 1; j <= end; j++) {
      const bar = daily[j], open = +bar[1], high = +bar[2], low = +bar[3];
      const hitStop = dir > 0 ? low <= stop : high >= stop;
      const hitTarget = dir > 0 ? high >= target : low <= target;
      // Conservative same-bar rule: stop wins when both levels are touched.
      if (hitStop) {
        exit = dir > 0 && open < stop ? open : dir < 0 && open > stop ? open : stop;
        exitIndex = j; exitReason = "stop"; break;
      }
      if (hitTarget) { exit = target; exitIndex = j; exitReason = "target"; break; }
    }
    if (exit == null) { exitIndex = end; exit = +daily[end][4]; }
    const grossR = dir * (exit - entry) / risk;
    const costRate = costBpsPerSide / 10000;
    const costR = ((entry + exit) * costRate) / risk;
    trades.push({ signalTime: +signalDay[0], side: dir > 0 ? "LONG" : "SHORT", entry, stop, target, exit,
      exitTime: +daily[exitIndex][0], exitReason, grossR, costR, netR: grossR - costR,
      signalScore: verdict.score, signalEngine: verdict.engine || "worker-light" });
    i = exitIndex + 1;
  }

  const splitTime = +daily[Math.floor(daily.length * 0.6)][0];
  function stats(list) {
    if (!list.length) return { n: 0, winRate: null, totalR: 0, expectancyR: null, maxDrawdownR: 0 };
    const wins = list.filter(t => t.netR > 0).length;
    const total = list.reduce((sum,t) => sum + t.netR, 0);
    let equity = 0, peak = 0, drawdown = 0;
    list.forEach(t => { equity += t.netR; peak = Math.max(peak, equity); drawdown = Math.max(drawdown, peak - equity); });
    return { n: list.length, winRate: wins / list.length * 100, totalR: total,
      expectancyR: total / list.length, maxDrawdownR: drawdown };
  }
  return { symbol, candles: { daily: daily.length, h4: h.length }, start: +daily[0][0], end: +daily.at(-1)[0],
    splitTime, assumptions: { entry: "next daily open", stop: `${atrMultiple} × signal-day ATR`, target: `${targetR}R`,
      maxHoldBars, costBpsPerSide, sameBar: "stop first", data: "closed 1D + closed 4H, as-of cut" },
    inSample: stats(trades.filter(t => t.signalTime < splitTime)),
    outOfSample: stats(trades.filter(t => t.signalTime >= splitTime)), all: stats(trades), trades,
    proven: false, note: "Worker-light alert audit only. Not the browser SMC/15m engine; results do not prove profitability." };
}
