import test from "node:test";import assert from "node:assert/strict";
import {handleRequest,lightVerdict,runCron} from "../src/index.js";
class Stmt{constructor(db,sql){this.db=db;this.sql=sql;this.args=[]}bind(...a){this.args=a;return this}
 async first(){if(this.sql.includes("FROM settings"))return this.db.settings?{value:this.db.settings,updated_at:"x"}:null;if(this.sql.includes("FROM cache"))return null;if(this.sql.includes("FROM snapshots"))return this.db.snapshots.at(-1)||null;if(this.sql.includes("FROM journal")&&this.sql.includes("status='open'"))return this.db.journal.find(x=>x.symbol===this.args[0]&&x.status==="open")||null;return null}
 async all(){if(this.sql.includes("FROM watchlist"))return{results:this.db.watchlist.map(symbol=>({symbol}))};if(this.sql.includes("FROM journal"))return{results:this.db.journal};return{results:[]}}
 async run(){const s=this.sql;
  if(s.includes("INSERT INTO journal")){const[id,symbol,side,entry,stop,target,rr,verdict,score,opened_at,status,result_r,closed_at,outcome,note]=this.args;this.db.journal=[{id,symbol,side,entry,stop,target,rr,verdict,score,opened_at,status,result_r,closed_at,outcome,note}]}
  else if(s.includes("INSERT INTO settings"))this.db.settings=this.args[0];
  else if(s.includes("DELETE FROM watchlist WHERE symbol")){if(s.includes("COUNT(*)")&&this.db.watchlist.length>1)this.db.watchlist=this.db.watchlist.filter(x=>x!==this.args[0]);}
  else if(s.includes("DELETE FROM watchlist"))this.db.watchlist=[];
  else if(s.includes("INSERT OR IGNORE INTO watchlist"))this.db.watchlist.push(this.args[0]);
  else if(s.includes("INSERT INTO snapshots"))this.db.snapshots.push({symbol:this.args[0],verdict:this.args[1]});
  return{success:true}}}
class DB{constructor(){this.journal=[];this.watchlist=["BTCUSDT"];this.snapshots=[];this.settings=null}prepare(sql){return new Stmt(this,sql)}async batch(stmts){for(const s of stmts)await s.run()}}
const candles=(n=400,start=100,step=86400000)=>Array.from({length:n},(_,i)=>{const t=Date.now()-(n-i)*step,c=start+i*0.2;return[t,c-0.1,c+0.3,c-0.3,c,1000]});
const mockFetch=async url=>{const u=String(url);const data=u.includes("ticker")?[{symbol:"BTCUSDT",lastPrice:"123",bidPrice:"122.9",askPrice:"123.1",priceChangePercent:"1",openPrice:"120",highPrice:"130",lowPrice:"110",closeTime:Date.now()}]:candles(400,100,u.includes("4h")?14400000:86400000);return new Response(JSON.stringify(data),{status:200,headers:{"content-type":"application/json"}})};
const env=()=>({DB:new DB(),APP_TOKEN:"test-token-123",CACHE:{async get(){return null},async put(){}},ASSETS:{fetch:async()=>new Response("asset")}});
const req=(p,opt={})=>new Request("https://example.test"+p,opt);
test("health + public market proxy",async()=>{const e=env();let r=await handleRequest(req("/api/health"),e,{},mockFetch);assert.equal(r.status,200);r=await handleRequest(req("/api/tickers?symbols=BTCUSDT"),e,{},mockFetch);let j=await r.json();assert.equal(j.tickers[0].lastPrice,"123");r=await handleRequest(req("/api/klines?symbol=BTCUSDT&interval=1d&limit=10"),e,{},mockFetch);j=await r.json();assert.equal(j.klines.length,400)});
test("private APIs require token and sync/export works",async()=>{const e=env();let r=await handleRequest(req("/api/journal"),e,{},mockFetch);assert.equal(r.status,401);
 r=await handleRequest(req("/api/sync",{method:"POST",headers:{authorization:"Bearer test-token-123","content-type":"application/json"},body:JSON.stringify({journal:[{id:"1",sym:"BTCUSDT",side:"LONG",entry:100,stop:90,target:120,rr:2,openedAt:1,status:"open"}],settings:{risk:0.5},symbols:["BTCUSDT","ETHUSDT"]})}),e,{},mockFetch);assert.equal(r.status,200);
 r=await handleRequest(req("/api/export",{headers:{authorization:"Bearer test-token-123"}}),e,{},mockFetch);const j=await r.json();assert.equal(j.journal.length,1);assert.deepEqual(j.symbols,["BTCUSDT","ETHUSDT"])});
test("light verdict + cron snapshot",async()=>{const v=lightVerdict("BTCUSDT",candles(),candles(400,100,14400000));assert.ok(["NO TRADE","WATCH","PAPER SETUP"].includes(v.verdict));const e=env();const c=await runCron(e,mockFetch);assert.equal(c.ok,true);assert.equal(e.DB.snapshots.length,1)});
test("bad kline params rejected",async()=>{const r=await handleRequest(req("/api/klines?symbol=bad!&interval=1d"),env(),{},mockFetch);assert.equal(r.status,400)});

test("watchlist DELETE requires auth and preserves one symbol",async()=>{
 const e=env();e.DB.watchlist=["BTCUSDT","ETHUSDT"];
 let r=await handleRequest(req("/api/watchlist/ETHUSDT",{method:"DELETE"}),e,{},mockFetch);assert.equal(r.status,401);
 r=await handleRequest(req("/api/watchlist/ETHUSDT",{method:"DELETE",headers:{authorization:"Bearer test-token-123"}}),e,{},mockFetch);assert.equal(r.status,200);let j=await r.json();assert.equal(j.removed,"ETHUSDT");assert.deepEqual(j.symbols,["BTCUSDT"]);
 r=await handleRequest(req("/api/watchlist/BTCUSDT",{method:"DELETE",headers:{authorization:"Bearer test-token-123"}}),e,{},mockFetch);assert.equal(r.status,409);assert.deepEqual(e.DB.watchlist,["BTCUSDT"]);
 r=await handleRequest(req("/api/watchlist/UNKNOWN",{method:"DELETE",headers:{authorization:"Bearer test-token-123"}}),e,{},mockFetch);assert.equal(r.status,400);
});

test("watchlist DELETE seeds the documented defaults on an empty first-run database",async()=>{
 const e=env();e.DB.watchlist=[];
 const r=await handleRequest(req("/api/watchlist/BTCUSDT",{method:"DELETE",headers:{authorization:"Bearer test-token-123"}}),e,{},mockFetch);
 assert.equal(r.status,200);const j=await r.json();assert.deepEqual(j.symbols,["ETHUSDT","SOLUSDT"]);assert.deepEqual(e.DB.watchlist,["ETHUSDT","SOLUSDT"]);
});

test("private API rejects oversized and malformed JSON with client error statuses",async()=>{
 const e=env();const headers={authorization:"Bearer test-token-123","content-type":"application/json"};
 let r=await handleRequest(req("/api/sync",{method:"POST",headers,body:JSON.stringify({journal:[],payload:"x".repeat(513000)})}),e,{},mockFetch);
 assert.equal(r.status,413);assert.equal((await r.json()).error,"body_too_large");
 r=await handleRequest(req("/api/sync",{method:"POST",headers,body:"{not-json"}),e,{},mockFetch);
 assert.equal(r.status,400);assert.equal((await r.json()).error,"invalid_json");
});

test("watchlist DELETE refuses a pair with an open paper journal position",async()=>{
 const e=env();e.DB.watchlist=["BTCUSDT","ETHUSDT"];e.DB.journal=[{id:"open-1",symbol:"ETHUSDT",status:"open"}];
 const r=await handleRequest(req("/api/watchlist/ETHUSDT",{method:"DELETE",headers:{authorization:"Bearer test-token-123"}}),e,{},mockFetch);
 assert.equal(r.status,409);assert.equal((await r.json()).error,"open_journal_position");assert.deepEqual(e.DB.watchlist,["BTCUSDT","ETHUSDT"]);
});
test("Worker-light verdict labels the 60-day boundary as context, not stop invalidation",()=>{
 const v=lightVerdict("BTCUSDT",candles(),candles(400,100,14400000));
 assert.ok(Object.prototype.hasOwnProperty.call(v,"rangeBoundary"));assert.equal(Object.prototype.hasOwnProperty.call(v,"invalidation"),false);
});

test("import with only invalid watchlist symbols does not erase the existing list",async()=>{
 const e=env();e.DB.watchlist=["BTCUSDT","ETHUSDT"];
 const r=await handleRequest(req("/api/import",{method:"POST",headers:{authorization:"Bearer test-token-123","content-type":"application/json"},body:JSON.stringify({journal:[],symbols:["not-a-market","BTCUSD"]})}),e,{},mockFetch);
 assert.equal(r.status,200);assert.deepEqual(e.DB.watchlist,["BTCUSDT","ETHUSDT"]);
});
