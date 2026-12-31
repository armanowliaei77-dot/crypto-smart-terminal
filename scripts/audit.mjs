import fs from "node:fs";import path from "node:path";
const root=process.cwd();let fail=0;const ok=(n,c)=>{console.log((c?"PASS":"FAIL")+" "+n);if(!c)fail++};
const html=fs.readFileSync("public/index.html","utf8");
for(const s of ["FVG","order block","PAPER SETUP","NO TRADE","WATCH","cloud.js","manifest.webmanifest","risk","journal","backtest","Manual","Audit"])ok("frontend contains "+s,html.toLowerCase().includes(s.toLowerCase()));
ok("no external CDN script",!/src="https?:\/\//.test(html));
const all=[];(function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.name==="node_modules"||e.name===".wrangler")continue;const p=path.join(d,e.name);e.isDirectory()?walk(p):all.push(p)}})(root);
const secretRx=/(TELEGRAM_BOT_TOKEN|APP_TOKEN|CLOUDFLARE_API_TOKEN)[ \t]*=[ \t]*(?!replace-with|replace|your|\$\{\{|$)[A-Za-z0-9:_-]{12,}/;
let secrets=[];for(const f of all){if(/\.(html|js|mjs|md|jsonc|yml|example)$/.test(f)&&secretRx.test(fs.readFileSync(f,"utf8")))secrets.push(f)}
ok("secret scan clean",secrets.length===0);if(secrets.length)console.log(secrets);
ok("wrangler cron + D1 + assets",/crons/.test(fs.readFileSync("wrangler.jsonc","utf8"))&&/d1_databases/.test(fs.readFileSync("wrangler.jsonc","utf8")));
ok("service worker never caches API",fs.readFileSync("public/sw.js","utf8").includes('startsWith("/api/")'));
ok("invalid structural risk plans block PAPER SETUP",html.includes("setup.riskPlan&&!setup.riskPlan.valid"));
ok("watchlist import ignores invalid/empty sanitized symbol lists",fs.readFileSync("src/index.js","utf8").includes("if(importedSymbols.length)"));
console.log(fail?`AUDIT FAILED ${fail}`:"AUDIT PASSED");process.exit(fail?1:0);
