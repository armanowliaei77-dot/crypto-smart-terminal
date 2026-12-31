// Weekly data audit of the Worker LIGHT alert model. Browser SMC / 15m has a separate replay in the UI.
import fs from "node:fs";
import { lightVerdict } from "../src/index.js";
import { runLightWalkForward } from "./backtest-engine.mjs";

const hosts = ["https://data-api.binance.vision", "https://api.binance.com"];
async function fetchKlines(symbol, interval, pages) {
  let endTime = null, all = [];
  for (let page = 0; page < pages; page++) {
    let rows = null, lastError = null;
    const query = `/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=1000${endTime == null ? "" : `&endTime=${endTime}`}`;
    for (const host of hosts) {
      try {
        const response = await fetch(host + query, { headers: { "user-agent": "crypto-smart-terminal-audit/1.3.0" } });
        if (!response.ok) throw new Error(`${host} HTTP ${response.status}`);
        rows = await response.json();
        break;
      } catch (error) { lastError = error; }
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      if (page === 0) throw lastError || new Error(`No ${interval} data for ${symbol}`);
      break;
    }
    all = rows.concat(all);
    if (rows.length < 1000) break;
    endTime = +rows[0][0] - 1;
  }
  const unique = new Map();
  all.forEach(row => unique.set(+row[0], row));
  return [...unique.values()].sort((a,b) => +a[0]-+b[0]);
}

const report = { generatedAt: new Date().toISOString(), version: "1.3.0", symbols: {},
  warning: "NOT PROVEN. This scheduled test is the Worker-light alert model only. It is not the browser SMC/15m strategy." };
for (const symbol of ["BTCUSDT", "ETHUSDT", "SOLUSDT"]) {
  try {
    const [daily, h4] = await Promise.all([fetchKlines(symbol, "1d", 4), fetchKlines(symbol, "4h", 8)]);
    const result = runLightWalkForward(symbol, daily, h4, lightVerdict, {
      costBpsPerSide: Number(process.env.CST_COST_BPS_PER_SIDE ?? 10),
      atrMultiple: 1.5, targetR: 1.8, maxHoldBars: 20
    });
    report.symbols[symbol] = result;
  } catch (error) {
    report.symbols[symbol] = { error: error.message, proven: false };
  }
}
fs.writeFileSync("backtest-report.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
