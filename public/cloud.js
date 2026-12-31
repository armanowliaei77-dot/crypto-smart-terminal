/* Hosted adapter: same-origin Worker API first, direct Binance fallback.
   Private sync uses APP_TOKEN entered by owner; never embedded in code. */
(function(){
"use strict";
var TOKEN_KEY="cst_app_token", origFetch=window.fetch.bind(window), syncTimer=null, syncing=false;
function token(){try{return sessionStorage.getItem(TOKEN_KEY)||""}catch(e){return""}}
try{var legacyToken=localStorage.getItem(TOKEN_KEY);if(legacyToken){sessionStorage.setItem(TOKEN_KEY,legacyToken);localStorage.removeItem(TOKEN_KEY)}}catch(e){}
function authHeaders(){var t=token();return t?{"authorization":"Bearer "+t}:{}}
/* Seed journal/settings/watchlist from D1 before main engine reads localStorage.
   Synchronous same-origin request is intentional and tiny; failure = local mode. */
try{
 if(token()&&location.protocol.indexOf("http")===0){
  var x=new XMLHttpRequest();x.open("GET","/api/export",false);x.setRequestHeader("authorization","Bearer "+token());x.send();
  if(x.status===200){var d=JSON.parse(x.responseText);
   if(Array.isArray(d.journal)){var local=[];try{local=JSON.parse(localStorage.getItem("csti_journal")||"[]")}catch(e){}
    var map={};local.concat(d.journal).forEach(function(j){if(j&&j.id)map[j.id]=j});
    localStorage.setItem("csti_journal",JSON.stringify(Object.keys(map).map(function(k){return map[k]}).sort(function(a,b){return b.openedAt-a.openedAt})));}
   if(d.settings&&Object.keys(d.settings).length)localStorage.setItem("csti_settings",JSON.stringify(d.settings));
   if(Array.isArray(d.symbols)&&d.symbols.length)localStorage.setItem("csti_symbols",JSON.stringify(d.symbols));
  }
 }
}catch(e){}
/* Rewrite Binance REST to Worker proxy/cache; keep direct fallback. */
window.fetch=function(input,init){
 var url=typeof input==="string"?input:(input&&input.url)||"";
 var m=url.match(/\/api\/v3\/klines\?(.+)$/), t=url.match(/\/api\/v3\/ticker\/24hr\?symbols=(.+)$/);
 if(location.protocol.indexOf("http")===0&&(m||t)){
  var api=m?"/api/klines?"+m[1]:"/api/tickers?symbols="+decodeURIComponent(t[1]).replace(/[\[\]"]/g,"");
  return origFetch(api,init).then(function(r){
   if(!r.ok)throw new Error("worker api "+r.status);
   return r.clone().json().then(function(j){
    var arr=m?j.klines:j.tickers;
    if(!Array.isArray(arr))throw new Error("bad worker payload");
    return new Response(JSON.stringify(arr),{status:200,headers:{"content-type":"application/json","x-cst-source":j.source||"worker","x-cst-cached":j.cached?"1":"0"}});
   });
  }).catch(function(){return origFetch(input,init)});
 }
 return origFetch(input,init);
};
function payload(){
 function get(k,def){try{var v=localStorage.getItem("csti_"+k);return v?JSON.parse(v):def}catch(e){return def}}
 return{app:"crypto-smart-terminal-cloudflare",version:1,journal:get("journal",[]),settings:get("settings",{}),symbols:get("symbols",["BTCUSDT","ETHUSDT","SOLUSDT"])};
}
function syncNow(){
 if(!token()||syncing||location.protocol.indexOf("http")!==0)return Promise.resolve(false);syncing=true;
 return origFetch("/api/sync",{method:"POST",headers:Object.assign({"content-type":"application/json"},authHeaders()),body:JSON.stringify(payload())})
  .then(function(r){setStatus(r.ok?"Cloud sync: ON (D1)":"Cloud sync failed: HTTP "+r.status);return r.ok})
  .catch(function(e){setStatus("Cloud sync failed: "+e.message);return false})
  .then(function(v){syncing=false;return v});
}
function removeSymbol(sym){
 if(!token()||location.protocol.indexOf("http")!==0)return Promise.resolve({ok:false,error:"cloud_token_required"});
 return origFetch("/api/watchlist/"+encodeURIComponent(sym),{method:"DELETE",headers:authHeaders()})
  .then(function(r){return r.json().then(function(j){return{ok:r.ok,error:j&&j.error||"HTTP "+r.status}})})
  .catch(function(e){return{ok:false,error:e.message||"network_error"}});
}
function scheduleSync(){clearTimeout(syncTimer);syncTimer=setTimeout(syncNow,1200)}
var origSet=Storage.prototype.setItem;
function ids(s){try{return JSON.parse(s||"[]").map(function(j){return j.id})}catch(e){return[]}}
function dropRemote(before,after){var keep=ids(after);ids(before).forEach(function(id){if(keep.indexOf(id)<0&&token())fetch("/api/journal/"+encodeURIComponent(id),{method:"DELETE",headers:{authorization:"Bearer "+token()}}).catch(function(){})})}
Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==="csti_journal")dropRemote(localStorage.getItem(k),v);origSet.call(this,k,v);if(this===localStorage&&/^csti_(journal|settings|symbols)$/.test(k))scheduleSync()};
function setStatus(txt){var el=document.getElementById("cloudStatus");if(el)el.textContent=txt}
document.addEventListener("DOMContentLoaded",function(){
 var actions=document.querySelector(".top-actions");if(!actions)return;
 var btn=document.createElement("button");btn.className="btn";btn.id="cloudBtn";btn.textContent=token()?"☁ Cloud: ON":"☁ Cloud: set token";
 btn.title="Private D1 journal/settings sync. Token is stored only in this browser.";
 btn.onclick=function(){
  var cur=token();var v=prompt("Enter your APP_TOKEN (same value as Cloudflare Worker secret). It is kept in this tab's session storage and cleared when the browser session ends. Leave empty to disconnect.",cur);
  if(v===null)return;
  try{if(v.trim())sessionStorage.setItem(TOKEN_KEY,v.trim());else sessionStorage.removeItem(TOKEN_KEY);localStorage.removeItem(TOKEN_KEY)}catch(e){}
  if(v.trim()){syncNow().then(function(ok){if(ok)location.reload()})}else location.reload();
 };
 actions.appendChild(btn);
 var st=document.createElement("span");st.className="pill";st.id="cloudStatus";st.textContent=token()?"Cloud sync: checking…":"Cloud sync: OFF (local journal only)";actions.appendChild(st);
 if("serviceWorker" in navigator&&location.protocol.indexOf("http")===0)navigator.serviceWorker.register("/sw.js").catch(function(){});
 if(token())setTimeout(syncNow,2500);
});
window.CST_CLOUD={syncNow:syncNow,hasToken:function(){return!!token()},removeSymbol:removeSymbol};
})();
