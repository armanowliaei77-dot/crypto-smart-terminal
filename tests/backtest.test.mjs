import test from "node:test";
import assert from "node:assert/strict";
import { runLightWalkForward } from "../scripts/backtest-engine.mjs";

const DAY = 86_400_000;
const H4 = 14_400_000;
function makeDaily(n = 120) {
  return Array.from({ length: n }, (_, i) => {
    const t = Date.UTC(2025, 0, 1) + i * DAY;
    const open = i === 81 ? 100 : 100;
    const high = i === 82 ? 106 : 101;
    const low = i === 82 ? 96 : 99;
    return [t, open, high, low, 100, "1000", t + DAY - 1, "1000", 10, "500", "500", "0"];
  });
}
function makeH4(n = 120 * 6) {
  return Array.from({ length: n }, (_, i) => {
    const t = Date.UTC(2025, 0, 1) + i * H4;
    return [t, 100, 101, 99, 100, "100", t + H4 - 1, "100", 1, "50", "50", "0"];
  });
}

test("walk-forward uses only 4H candles closed by the daily signal close", () => {
  const daily = makeDaily();
  const h4 = makeH4();
  const seen = [];
  const signal = (_symbol, d, h) => {
    const asOf = +d.at(-1)[0] + DAY;
    seen.push({ asOf, maxH4Close: Math.max(...h.map(x => +x[0] + H4)) });
    return { verdict: "NO TRADE" };
  };
  runLightWalkForward("BTCUSDT", daily, h4, signal, { now: Date.UTC(2026, 0, 1) });
  assert.ok(seen.length > 0);
  assert.ok(seen.every(x => x.maxH4Close <= x.asOf));
});

test("same-bar stop and target touch resolves conservatively as stop", () => {
  const daily = makeDaily();
  const h4 = makeH4();
  const signal = (_symbol, d) => d.length === 81
    ? { verdict: "PAPER SETUP", bias: "long", price: 100, atrPct: 2, score: 4 }
    : { verdict: "NO TRADE" };
  const result = runLightWalkForward("BTCUSDT", daily, h4, signal, {
    now: Date.UTC(2026, 0, 1), costBpsPerSide: 0, atrMultiple: 1.5, targetR: 1.8,
  });
  assert.equal(result.trades.length, 1);
  assert.equal(result.trades[0].exitReason, "stop");
  assert.equal(result.trades[0].exit, result.trades[0].stop);
  assert.equal(result.proven, false);
});

test("closed-candle guard excludes the currently open daily and 4H bars", () => {
  const daily = makeDaily();
  const h4 = makeH4();
  const now = +daily.at(-1)[0] + DAY - 1;
  const result = runLightWalkForward("BTCUSDT", daily, h4, () => ({ verdict: "NO TRADE" }), { now });
  assert.equal(result.candles.daily, daily.length - 1);
  assert.equal(result.proven, false);
});
