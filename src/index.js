// Crypto Smart Terminal — Cloudflare Worker (free-tier, light CPU)
// Static PWA is served from public/ via Workers Static Assets.
// This Worker only handles /api/* and Cron. Heavy SMC/backtest runs in browser/GitHub Actions.
export const VERSION = "1.3.0";
const BINANCE_HOSTS = ["https://data-api.binance.vision","https://api.binance.com","https://api-gcp.binance.com","https://api1.binance.com"];
const DEFAULT_SYMBOLS = ["BTCUSDT","ETHUSDT","SOLUSDT"];
const rate = new Map();

const json = (data,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...headers}});
const nowIso = () => new Date().toISOString();
const cleanSymbol = s => /^[A-Z0-9]{5,20}$/.test(String(s||"").toUpperCase()) ? String(s).toUpperCase() : null;
const clampInt=(v,min,max,def)=>{const n=parseInt(v,10);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):def};
function timingSafeEqual(a,b){a=String(a||"");b=String(b||"");let d=a.length^b.length;const n=Math.max(a.length,b.length);for(let i=0;i<n;i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0&&a.length>0}
function authed(req,env){const h=req.headers.get("authorization")||"";const tok=h.toLowerCase().startsWith("bearer ")?h.slice(7):(req.headers.get("x-app-token")||"");return !!env.APP_TOKEN&&timingSafeEqual(tok,env.APP_TOKEN)}
function requireAuth(req,env){if(!env.APP_TOKEN)return json({ok:false,error:"setup_required",message:"Set APP_TOKEN Worker secret before using private APIs."},503);if(!authed(req,env))return json({ok:false,error:"unauthorized"},401);return null}
function rateLimited(req,bucket,limit=120){const ip=req.headers.get("cf-connecting-ip")||"local";const key=bucket+":"+ip;const t=Date.now();const cur=rate.get(key);if(!cur||t-cur.at>60000){rate.set(key,{at:t,n:1});return false}cur.n++;return cur.n>limit}
async function bodyJson(req){
 const limit=512000,declared=Number(req.headers.get("content-length")||0);
 if(declared>limit)throw Object.assign(new Error("body_too_large"),{status:413});
 const txt=await req.text();if(new TextEncoder().encode(txt).byteLength>limit)throw Object.assign(new Error("body_too_large"),{status:413});
 if(!txt)return{};try{return JSON.parse(txt)}catch{throw Object.assign(new Error("invalid_json"),{status:400})}
}
async function cacheGet(env,key){try{if(env.CACHE)return await env.CACHE.get(key,"json")}catch{}try{if(env.DB){const r=await env.DB.prepare("SELECT value,expires_at FROM cache WHERE key=?").bind(key).first();if(r&&r.expires_at>Date.now())return JSON.parse(r.value)}}catch{}return null}
async function cachePut(env,key,value,ttlSec){const exp=Date.now()+ttlSec*1000;try{if(env.CACHE)await env.CACHE.put(key,JSON.stringify(value),{expirationTtl:Math.max(60,ttlSec)})}catch{}try{if(env.DB)await env.DB.prepare("INSERT INTO cache(key,value,expires_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,expires_at=excluded.expires_at,updated_at=excluded.updated_at").bind(key,JSON.stringify(value),exp,nowIso()).run()}catch{}}
async function binance(path,env,fetchImpl=fetch){let last;for(const host of BINANCE_HOSTS){try{const r=await fetchImpl(host+path,{headers:{"user-agent":"crypto-smart-terminal/1.0"}});if(!r.ok){last=new Error("HTTP "+r.status+" "+host);continue}return{data:await r.json(),source:host.replace("https://","")}}catch(e){last=e}}throw last||new Error("Binance unreachable")}
async function tickers(env,symbols,fetchImpl){const key="tickers:"+symbols.join(",");const hit=await cacheGet(env,key);if(hit)return{...hit,cached:true};const q="/api/v3/ticker/24hr?symbols="+encodeURIComponent(JSON.stringify(symbols));const{data,source}=await binance(q,env,fetchImpl);const out={ok:true,at:nowIso(),source,tickers:data};await cachePut(env,key,out,15);return out}
async function klines(env,symbol,interval,limit,endTime,fetchImpl){const key=`klines:${symbol}:${interval}:${limit}:${endTime||"latest"}`;const ms={"15m":9e5,"1h":36e5,"4h":144e5,"1d":864e5}[interval],bar=t=>Math.floor(t/ms);const hit=endTime?null:await cacheGet(env,key);if(hit&&bar(Date.parse(hit.at))===bar(Date.now()))return{...hit,cached:true};let q=`/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;if(endTime)q+="&endTime="+encodeURIComponent(endTime);const{data,source}=await binance(q,env,fetchImpl);const out={ok:true,at:nowIso(),source,symbol,interval,klines:data};if(!endTime)await cachePut(env,key,out,interval==="1d"?1800:600);return out}
// --- light cron analysis (browser full SMC engine remains authoritative) ---
const ema=(a,p)=>{const k=2/(p+1);let e=a[0];for(let i=1;i<a.length;i++)e=a[i]*k+e*(1-k);return e};
function rsi(c,p=14){let g=0,l=0;for(let i=c.length-p;i<c.length;i++){const d=c[i]-c[i-1];if(d>0)g+=d;else l-=d}return l===0?(g===0?50:100):100-100/(1+g/l)}
function atr(rows,p=14){let s=0;for(let i=rows.length-p;i<rows.length;i++){const h=+rows[i][2],l=+rows[i][3],pc=+rows[i-1][4];s+=Math.max(h-l,Math.abs(h-pc),Math.abs(l-pc))}return s/p}
export function lightVerdict(symbol,daily,h4){
 const closed=(rows,ms)=>rows.filter(r=>+r[0]+ms<=Date.now());
 const d=closed(daily,86400000),h=closed(h4,14400000);
 if(d.length<80||h.length<80)return{symbol,verdict:"NO TRADE",score:0,bias:"neutral",reasons:["Not enough closed candles"],conflicts:[],gates:["insufficient_history"],at:nowIso(),engine:"worker-light"};
 const dc=d.map(r=>+r[4]),hc=h.map(r=>+r[4]),price=dc.at(-1);
 const votes=[];const reasons=[],conflicts=[],gates=[];
 const trendD=price>ema(dc,20)&&ema(dc,20)>ema(dc,50)?1:price<ema(dc,20)&&ema(dc,20)<ema(dc,50)?-1:0;
 const trendH=hc.at(-1)>ema(hc,20)?1:hc.at(-1)<ema(hc,20)?-1:0;
 votes.push(trendD===trendH?trendD:0);reasons.push(`Trend daily ${trendD}, 4H ${trendH}`);
 const r=rsi(dc);votes.push(r>55?1:r<45?-1:0);reasons.push(`RSI ${r.toFixed(1)}`);
 const win=d.slice(-60),hi=Math.max(...win.map(x=>+x[2])),lo=Math.min(...win.map(x=>+x[3])),pos=(price-lo)/(hi-lo||1);
 votes.push(pos<0.3?1:pos>0.7?-1:0);reasons.push(`60d range position ${(pos*100).toFixed(0)}%`);
 const a=atr(d),atrPct=a/price*100;votes.push(atrPct>6?0:trendD);if(atrPct>6)gates.push("extreme_volatility");reasons.push(`ATR ${atrPct.toFixed(2)}%`);
 const last=d.at(-1),bull=+last[4]>+last[1]&&(+last[4]-+last[3])/(+last[2]-+last[3]||1)>0.65,bear=+last[4]<+last[1]&&(+last[2]-+last[4])/(+last[2]-+last[3]||1)>0.65;
 votes.push(bull?1:bear?-1:0);reasons.push(bull?"Bullish trigger candle":bear?"Bearish trigger candle":"No trigger candle");
 const score=votes.reduce((x,y)=>x+y,0);
 if((score>0&&pos>0.85)||(score<0&&pos<0.15))gates.push("bad_location_into_level");
 if(trendD!==0&&trendH!==0&&trendD!==trendH)conflicts.push("Daily and 4H trend conflict");
 let verdict="NO TRADE";if(!gates.length&&Math.abs(score)>=4)verdict="PAPER SETUP";else if(!gates.length&&Math.abs(score)>=2)verdict="WATCH";
 return{symbol,verdict,score,bias:score>0?"long":score<0?"short":"neutral",price,rangePosition:pos,rsi:r,atrPct,reasons,conflicts,gates,nextCondition:verdict==="PAPER SETUP"?"Open terminal, verify full SMC zones/risk before any paper entry":verdict==="WATCH"?"Wait for full-family confirmation in terminal":"Wait for regime/location/trigger alignment",rangeBoundary:score>0?lo:score<0?hi:null,at:nowIso(),engine:"worker-light"};
}
async function watchlist(env){if(!env.DB)return DEFAULT_SYMBOLS;try{const r=await env.DB.prepare("SELECT symbol FROM watchlist ORDER BY position,symbol").all();const s=(r.results||[]).map(x=>x.symbol).filter(cleanSymbol);return s.length?s:DEFAULT_SYMBOLS}catch{return DEFAULT_SYMBOLS}}
async function board(env,fetchImpl){const symbols=await watchlist(env);const out=[];for(const s of symbols.slice(0,12)){try{const[d,h]=await Promise.all([klines(env,s,"1d",400,null,fetchImpl),klines(env,s,"4h",400,null,fetchImpl)]);out.push(lightVerdict(s,d.klines,h.klines))}catch(e){out.push({symbol:s,verdict:"NO TRADE",score:0,bias:"neutral",reasons:[],conflicts:[],gates:["data_error:"+String(e.message||e)],at:nowIso(),engine:"worker-light"})}}return{ok:true,at:nowIso(),board:out,note:"Cron/board verdict is a light gate. Full SMC verdict is computed in the browser terminal."}}
async function telegram(env,text,fetchImpl=fetch){if(!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID)return{sent:false,reason:"not_configured"};const r=await fetchImpl(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID,text,disable_web_page_preview:true})});return{sent:r.ok,status:r.status}}
export async function runCron(env,fetchImpl=fetch){const b=await board(env,fetchImpl);const changes=[];if(env.DB){for(const v of b.board){const prev=await env.DB.prepare("SELECT verdict FROM snapshots WHERE symbol=? ORDER BY id DESC LIMIT 1").bind(v.symbol).first();await env.DB.prepare("INSERT INTO snapshots(symbol,verdict,score,bias,payload,created_at) VALUES(?,?,?,?,?,?)").bind(v.symbol,v.verdict,v.score,v.bias,JSON.stringify(v),nowIso()).run();if(prev&&prev.verdict!==v.verdict&&(v.verdict==="PAPER SETUP"||v.verdict==="WATCH"))changes.push(v)}await env.DB.prepare("DELETE FROM snapshots WHERE id < (SELECT id FROM snapshots ORDER BY id DESC LIMIT 1 OFFSET 1999)").run();await env.DB.prepare("INSERT INTO audit_runs(kind,status,payload,created_at) VALUES('cron','ok',?,?)").bind(JSON.stringify({symbols:b.board.length,changes:changes.length}),nowIso()).run()}
 for(const v of changes)await telegram(env,`Crypto Smart Terminal: ${v.symbol} ${v.verdict} (${v.bias}, score ${v.score})\n${v.reasons.join("; ")}\nPaper trading only. Verify full SMC terminal before any paper entry.`,fetchImpl);
 return{ok:true,at:b.at,board:b.board,changes:changes.map(x=>x.symbol)}}
const journalRow=r=>({id:r.id,sym:r.symbol,side:r.side,entry:r.entry,stop:r.stop,target:r.target,rr:r.rr,verdict:r.verdict,score:r.score,openedAt:r.opened_at,status:r.status,resultR:r.result_r,closedAt:r.closed_at,outcome:r.outcome,note:r.note||""});
async function exportAll(env){const j=env.DB?(await env.DB.prepare("SELECT * FROM journal ORDER BY opened_at DESC").all()).results||[]:[];const s=env.DB?await env.DB.prepare("SELECT value FROM settings WHERE key='app'").first():null;return{app:"crypto-smart-terminal-cloudflare",version:1,exportedAt:nowIso(),journal:j.map(journalRow),settings:s?JSON.parse(s.value):{},symbols:await watchlist(env)}}
async function importAll(env,data,replace=false){if(!env.DB)throw new Error("DB binding missing");if(!data||!Array.isArray(data.journal))throw new Error("invalid_backup");if(replace)await env.DB.prepare("DELETE FROM journal").run();const stmts=[];for(const j of data.journal.slice(0,5000)){if(!j.id||!cleanSymbol(j.sym))continue;stmts.push(env.DB.prepare("INSERT INTO journal(id,symbol,side,entry,stop,target,rr,verdict,score,opened_at,status,result_r,closed_at,outcome,note,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,result_r=excluded.result_r,closed_at=excluded.closed_at,outcome=excluded.outcome,note=excluded.note,updated_at=excluded.updated_at").bind(String(j.id),cleanSymbol(j.sym),j.side==="SHORT"?"SHORT":"LONG",+j.entry||0,+j.stop||0,+j.target||0,+j.rr||0,String(j.verdict||""),+j.score||0,+j.openedAt||Date.now(),j.status==="closed"?"closed":"open",j.resultR==null?null:+j.resultR,j.closedAt||null,j.outcome||null,String(j.note||""),nowIso()))}
 if(stmts.length)await env.DB.batch(stmts);
 if(data.settings)await env.DB.prepare("INSERT INTO settings(key,value,updated_at) VALUES('app',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(JSON.stringify(data.settings),nowIso()).run();
 const importedSymbols=Array.isArray(data.symbols)?[...new Set(data.symbols.map(cleanSymbol).filter(s=>s&&s.endsWith("USDT")))].slice(0,25):[];
 /* Never erase a valid watchlist because a malformed/foreign backup supplied
    a non-empty array that sanitizes to zero usable USDT pairs. */
 if(importedSymbols.length){await env.DB.prepare("DELETE FROM watchlist").run();await env.DB.batch(importedSymbols.map((s,i)=>env.DB.prepare("INSERT OR IGNORE INTO watchlist(symbol,position,updated_at) VALUES(?,?,?)").bind(s,i,nowIso())))}
 return{ok:true,imported:stmts.length}}
export async function handleRequest(req,env,ctx,fetchImpl=fetch){
 const url=new URL(req.url),p=url.pathname;
 try{
  if(!p.startsWith("/api/")){if(env.ASSETS)return env.ASSETS.fetch(req);return new Response("Not found",{status:404})}
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"access-control-allow-origin":url.origin,"access-control-allow-headers":"authorization,content-type,x-app-token","access-control-allow-methods":"GET,POST,PUT,PATCH,DELETE,OPTIONS"}});
  if(p==="/api/health")return json({ok:true,version:VERSION,at:nowIso(),db:!!env.DB,kv:!!env.CACHE,authConfigured:!!env.APP_TOKEN,telegramConfigured:!!(env.TELEGRAM_BOT_TOKEN&&env.TELEGRAM_CHAT_ID)});
  if(p==="/api/tickers"&&req.method==="GET"){if(rateLimited(req,"tickers",180))return json({ok:false,error:"rate_limited"},429);let syms=(url.searchParams.get("symbols")||"").split(",").map(cleanSymbol).filter(Boolean);if(!syms.length)syms=await watchlist(env);return json(await tickers(env,syms.slice(0,25),fetchImpl))}
  if(p==="/api/klines"&&req.method==="GET"){if(rateLimited(req,"klines",240))return json({ok:false,error:"rate_limited"},429);const s=cleanSymbol(url.searchParams.get("symbol")),iv=url.searchParams.get("interval");if(!s||!["1d","4h","1h","15m"].includes(iv))return json({ok:false,error:"bad_symbol_or_interval"},400);const out=await klines(env,s,iv,clampInt(url.searchParams.get("limit"),1,1000,1000),url.searchParams.get("endTime"),fetchImpl);return json(out)}
  if((p==="/api/board"||p==="/api/snapshot")&&req.method==="GET"){if(rateLimited(req,"board",60))return json({ok:false,error:"rate_limited"},429);return json(await board(env,fetchImpl))}
  if(p==="/api/audit/status"&&req.method==="GET"){let last=null;if(env.DB){try{last=await env.DB.prepare("SELECT kind,status,created_at FROM audit_runs ORDER BY id DESC LIMIT 1").first()}catch{}}return json({ok:true,version:VERSION,lastCron:last,checks:{db:!!env.DB,kv:!!env.CACHE,auth:!!env.APP_TOKEN,telegram:!!(env.TELEGRAM_BOT_TOKEN&&env.TELEGRAM_CHAT_ID)}})}
  const denied=requireAuth(req,env);if(denied)return denied;
  if(!env.DB)return json({ok:false,error:"db_binding_missing"},503);
  if(p==="/api/journal"&&req.method==="GET"){const r=await env.DB.prepare("SELECT * FROM journal ORDER BY opened_at DESC LIMIT 1000").all();return json({ok:true,journal:(r.results||[]).map(journalRow)})}
  if(p==="/api/journal"&&req.method==="POST"){const d=await bodyJson(req);const data={journal:[d]};await importAll(env,data);return json({ok:true},201)}
  const jm=p.match(/^\/api\/journal\/(.+)$/);
  if(jm&&(req.method==="PATCH"||req.method==="PUT")){const d=await bodyJson(req);await env.DB.prepare("UPDATE journal SET status=?,result_r=?,closed_at=?,outcome=?,note=?,updated_at=? WHERE id=?").bind(d.status==="closed"?"closed":"open",d.resultR==null?null:+d.resultR,d.closedAt||null,d.outcome||null,String(d.note||""),nowIso(),decodeURIComponent(jm[1])).run();return json({ok:true})}
  if(jm&&req.method==="DELETE"){await env.DB.prepare("DELETE FROM journal WHERE id=?").bind(decodeURIComponent(jm[1])).run();return json({ok:true})}
  if(p==="/api/settings"&&req.method==="GET"){const r=await env.DB.prepare("SELECT value,updated_at FROM settings WHERE key='app'").first();return json({ok:true,settings:r?JSON.parse(r.value):{},updatedAt:r?.updated_at||null})}
  if(p==="/api/settings"&&(req.method==="PUT"||req.method==="POST")){const d=await bodyJson(req);await env.DB.prepare("INSERT INTO settings(key,value,updated_at) VALUES('app',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(JSON.stringify(d.settings||d),nowIso()).run();return json({ok:true})}
  if(p==="/api/watchlist"&&req.method==="GET")return json({ok:true,symbols:await watchlist(env)});
  const wm=p.match(/^\/api\/watchlist\/([A-Za-z0-9]{5,24})$/);
  if(wm&&req.method==="DELETE"){
   const sym=cleanSymbol(decodeURIComponent(wm[1]));if(!sym||!sym.endsWith("USDT"))return json({ok:false,error:"bad_symbol"},400);
   const rows=await env.DB.prepare("SELECT symbol FROM watchlist ORDER BY position,symbol").all();
   let current=(rows.results||[]).map(x=>x.symbol).filter(cleanSymbol);
   /* D1 may still be empty on a first-time deployment even though the UI exposes defaults. */
   if(!current.length&&DEFAULT_SYMBOLS.includes(sym)){
    await env.DB.batch(DEFAULT_SYMBOLS.map((s,i)=>env.DB.prepare("INSERT OR IGNORE INTO watchlist(symbol,position,updated_at) VALUES(?,?,?)").bind(s,i,nowIso())));
    current=DEFAULT_SYMBOLS.slice();
   }
   if(current.indexOf(sym)<0)return json({ok:false,error:"symbol_not_found"},404);
   if(current.length<=1)return json({ok:false,error:"last_symbol_required"},409);
   const open=await env.DB.prepare("SELECT id FROM journal WHERE symbol=? AND status='open' LIMIT 1").bind(sym).first();
   if(open)return json({ok:false,error:"open_journal_position"},409);
   await env.DB.prepare("DELETE FROM watchlist WHERE symbol=? AND (SELECT COUNT(*) FROM watchlist)>1").bind(sym).run();
   const remaining=await env.DB.prepare("SELECT symbol FROM watchlist ORDER BY position,symbol").all();
   const after=(remaining.results||[]).map(x=>x.symbol).filter(cleanSymbol);
   if(after.indexOf(sym)>=0)return json({ok:false,error:"last_symbol_required"},409);
   return json({ok:true,removed:sym,symbols:after.length?after:DEFAULT_SYMBOLS});
  }
  if(p==="/api/watchlist"&&(req.method==="PUT"||req.method==="POST")){const d=await bodyJson(req);const symbols=Array.isArray(d.symbols)?d.symbols.map(cleanSymbol).filter(s=>s&&s.endsWith("USDT")):[];if(!symbols.length)return json({ok:false,error:"watchlist_requires_one_symbol"},400);await importAll(env,{journal:[],symbols:symbols});return json({ok:true,symbols:await watchlist(env)})}
  if(p==="/api/export"&&req.method==="GET")return json(await exportAll(env));
  if(p==="/api/import"&&req.method==="POST"){const d=await bodyJson(req);return json(await importAll(env,d,!!d.replace))}
  if(p==="/api/sync"&&req.method==="POST"){const d=await bodyJson(req);return json(await importAll(env,d,false))}
  if(p==="/api/cron/run"&&req.method==="POST")return json(await runCron(env,fetchImpl));
  return json({ok:false,error:"not_found"},404);
 }catch(e){const status=e&&e.status===413?413:e&&e.status===400?400:500;return json({ok:false,error:String(e&&e.message||e)},status)}
}
export default{fetch:(req,env,ctx)=>handleRequest(req,env,ctx),async scheduled(event,env,ctx){ctx.waitUntil(runCron(env))}};
