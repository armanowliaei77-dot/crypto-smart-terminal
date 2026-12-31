// Post-deploy smoke check. Set CST_BASE_URL to the deployed workers.dev/custom domain.
const base=String(process.env.CST_BASE_URL||"").replace(/\/$/,"");
if(!/^https:\/\//.test(base)){console.error("Set CST_BASE_URL=https://your-worker.your-subdomain.workers.dev");process.exit(2)}
async function get(path){const r=await fetch(base+path,{headers:{accept:"application/json"}});if(!r.ok)throw new Error(path+" returned HTTP "+r.status);return r.json()}
const health=await get("/api/health");if(!health.ok||health.version!=="1.3.0")throw new Error("health/version mismatch: "+JSON.stringify(health));
const board=await get("/api/board");if(!board.ok||!Array.isArray(board.board))throw new Error("board response invalid");
const k=await get("/api/klines?symbol=BTCUSDT&interval=1d&limit=5");if(!Array.isArray(k.klines)||!k.klines.length)throw new Error("BTCUSDT daily kline response invalid");
console.log(JSON.stringify({ok:true,version:health.version,db:health.db,authConfigured:health.authConfigured,boardSymbols:board.board.length,btcDailyBars:k.klines.length},null,2));
