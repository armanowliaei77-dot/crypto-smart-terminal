/*
 * Crypto Smart Terminal 1.3.0 — deterministic pattern and entry primitives.
 * All routines consume CLOSED OHLCV candles only. Thresholds are explicit
 * engineering heuristics, not claims of predictive edge or profitability.
 */
(function(g){
"use strict";

function finite(n){return typeof n==="number"&&Number.isFinite(n)}
function mean(a){return a.length?a.reduce(function(x,y){return x+y},0)/a.length:0}
function trAt(c,i){if(i<=0)return c[i].h-c[i].l;var p=c[i-1].c;return Math.max(c[i].h-c[i].l,Math.abs(c[i].h-p),Math.abs(c[i].l-p))}
function atrLast(c,p){p=p||14;if(!Array.isArray(c)||c.length<p+1)return null;var s=0;for(var i=c.length-p;i<c.length;i++)s+=trAt(c,i);var v=s/p;return finite(v)&&v>0?v:null}
function validCandles(c){return Array.isArray(c)&&c.every(function(x){return x&&finite(x.o)&&finite(x.h)&&finite(x.l)&&finite(x.c)&&x.h>=Math.max(x.o,x.c)&&x.l<=Math.min(x.o,x.c)&&x.h>=x.l})}

/* Candlestick rules: thresholds are relative to the preceding 10 candles. */
function detect(c,i){
 if(!Array.isArray(c)||i<12||i>=c.length||!validCandles(c.slice(Math.max(0,i-12),i+1)))return[];
 var k=c[i],p=c[i-1],q=c[i-2],n=0,ab=0,ar=0;
 for(n=i-12;n<i-2;n++){ab+=Math.abs(c[n].c-c[n].o)/10;ar+=(c[n].h-c[n].l)/10}
 function m(x){var b=Math.abs(x.c-x.o),r=x.h-x.l;return{b:b,r:r,u:x.h-Math.max(x.o,x.c),d:Math.min(x.o,x.c)-x.l,up:x.c>x.o,dn:x.c<x.o,long:b>ab,small:b<=.5*ab,mid:(x.o+x.c)/2,top:Math.max(x.o,x.c),bot:Math.min(x.o,x.c)}}
 var a=m(k),B=m(p),C=m(q),out=[];if(!a.r)return out;
 function tr(s){var d=c[s-1].c-c[s-8].c;return d>ar?1:d<-ar?-1:0}
 var t1=tr(i),t2=tr(i-1),t3=tr(i-2);
 function add(id,dir){out.push({id:id,dir:dir,i:i})}
 var doji=a.b<=.1*a.r;
 if(doji){if(a.u<=.1*a.r&&a.d>=.6*a.r)add("dragonfly_doji",0);else if(a.d<=.1*a.r&&a.u>=.6*a.r)add("gravestone_doji",0);else if(a.u>=.35*a.r&&a.d>=.35*a.r&&a.r>ar)add("long_legged_doji",0);else add("doji",0)}
 else{
  if(a.d>=2*a.b&&a.u<=.5*a.b&&a.r>=.6*ar){if(t1<0)add("hammer",1);if(t1>0)add("hanging_man",-1)}
  if(a.u>=2*a.b&&a.d<=.5*a.b&&a.r>=.6*ar){if(t1<0)add("inverted_hammer",1);if(t1>0)add("shooting_star",-1)}
  if(a.long&&a.u<=.05*a.r&&a.d<=.05*a.r)add(a.up?"bullish_marubozu":"bearish_marubozu",a.up?1:-1);
  if(a.small&&a.u>a.b&&a.d>a.b)add("spinning_top",0);
 }
 var engulf=a.top>=B.top&&a.bot<=B.bot&&a.b>B.b,inside=a.top<B.top&&a.bot>B.bot;
 if(t2<0&&B.dn){if(a.up&&engulf)add("bullish_engulfing",1);if(B.long&&a.small&&inside)add("bullish_harami",1);
  if(B.long&&a.up&&k.o<=p.c&&k.c>B.mid&&k.c<p.o)add("piercing_line",1);if(a.up&&Math.abs(k.l-p.l)<=.05*ar)add("tweezer_bottom",1)}
 if(t2>0&&B.up){if(a.dn&&engulf)add("bearish_engulfing",-1);if(B.long&&a.small&&inside)add("bearish_harami",-1);
  if(B.long&&a.dn&&k.o>=p.c&&k.c<B.mid&&k.c>p.o)add("dark_cloud_cover",-1);if(a.dn&&Math.abs(k.h-p.h)<=.05*ar)add("tweezer_top",-1)}
 /* Crypto trades 24/7, so star patterns do not require session gaps. */
 if(t3<0&&C.dn&&C.long&&B.small&&a.up&&k.c>C.mid)add("morning_star",1);
 if(t3>0&&C.up&&C.long&&B.small&&a.dn&&k.c<C.mid)add("evening_star",-1);
 function three(s){return[q,p,k].every(function(x,j){var v=m(x),prev=j?[q,p][j-1]:null;return(s>0?v.up:v.dn)&&v.b>.7*ab&&(s>0?v.u:v.d)<=.3*v.r&&(!prev||(s*(x.c-prev.c)>0&&x.o>=Math.min(prev.o,prev.c)&&x.o<=Math.max(prev.o,prev.c)))})}
 if(three(1))add("three_white_soldiers",1);if(three(-1))add("three_black_crows",-1);
 return out;
}

/* Confirmed pivots: a pivot is not exposed until `right` later bars exist. */
function pivots(c,left,right){
 left=left||3;right=right||3;var hi=[],lo=[];
 for(var i=left;i<c.length-right;i++){
  var isH=true,isL=true;
  for(var j=i-left;j<=i+right;j++){
   if(j===i)continue;
   if(j<i?c[j].h>=c[i].h:c[j].h>c[i].h)isH=false;
   if(j<i?c[j].l<=c[i].l:c[j].l<c[i].l)isL=false;
  }
  if(isH)hi.push({type:"H",i:i,p:c[i].h,t:c[i].t,confirmedAt:i+right});
  if(isL)lo.push({type:"L",i:i,p:c[i].l,t:c[i].t,confirmedAt:i+right});
 }
 return hi.concat(lo).sort(function(a,b){return a.i-b.i||a.type.localeCompare(b.type)});
}
function lineAt(a,b,i){if(!a||!b||b.i===a.i)return a?a.p:null;return a.p+(b.p-a.p)*(i-a.i)/(b.i-a.i)}
function breakoutAfter(c,from,dir,levelFn,buffer){
 for(var i=from;i<c.length;i++){
  var lv=levelFn(i);if(!finite(lv))continue;
  if(dir<0&&c[i].c<lv-buffer)return i;
  if(dir>0&&c[i].c>lv+buffer)return i;
 }
 return null;
}
function packPattern(id,dir,pts,neckline,target,breakIndex,meta){
 var last=pts[pts.length-1];return Object.assign({id:id,dir:dir,state:breakIndex==null?"FORMING":"CONFIRMED",
  startIndex:pts[0].i,endIndex:last.i,confirmedAt:last.confirmedAt,breakIndex:breakIndex,
  neckline:neckline,target:target,points:pts.map(function(x){return{i:x.i,p:x.p,type:x.type}})},meta||{});
}

/*
 * Geometric chart-pattern recognizer.
 * Pattern names describe a measured price shape; only CONFIRMED means a
 * close beyond the computed neckline/boundary after the final pivot is known.
 * It deliberately returns FORMING separately and never upgrades it to a trade.
 */
function detectChartPatterns(c,opts){
 opts=opts||{};if(!validCandles(c)||c.length<45)return[];
 var left=Number.isInteger(opts.left)?Math.max(2,Math.min(6,opts.left)):3;
 var right=Number.isInteger(opts.right)?Math.max(2,Math.min(6,opts.right)):3;
 var atr=atrLast(c,14);if(!atr)return[];
 var ps=pivots(c,left,right),recent=ps.filter(function(p){return p.i>=c.length-120}).slice(-16),out=[],seen={};
 var tol=Math.max(atr*0.75,c[c.length-1].c*0.0035),buffer=atr*0.08;
 function push(p){var reference=p.breakIndex==null?p.endIndex:p.breakIndex;if(c.length-1-reference>20)return;var key=p.id+":"+p.startIndex+":"+p.endIndex;if(!seen[key]){seen[key]=1;out.push(p)}}
 /* Head-and-shoulders / inverse H&S and triple tops/bottoms: H-L-H-L-H or reverse. */
 for(var a=0;a<=recent.length-5;a++){
  var q=recent.slice(a,a+5),types=q.map(function(x){return x.type}).join("");
  if(types==="HLHLH"){
   var h1=q[0].p,head=q[2].p,h3=q[4].p,neck1=q[1],neck2=q[3];
   var shoulders=Math.abs(h1-h3)<=tol,headUp=head-Math.max(h1,h3)>=Math.max(atr*0.65,tol*0.8);
   if(shoulders&&headUp){
    var neckFn=function(i){return lineAt(neck1,neck2,i)},conf=q[4].confirmedAt;
    var br=breakoutAfter(c,conf+1,-1,neckFn,buffer),measureNeck=neckFn(q[2].i),projectionIndex=br==null?c.length-1:br;
    var target=neckFn(projectionIndex)-(head-measureNeck);
    push(packPattern("head_shoulders",-1,q,neckFn(c.length-1),target,br,{necklineType:"sloping",tolerance:tol}));
   }else if(Math.max(h1,head,h3)-Math.min(h1,head,h3)<=tol){
    var neck=Math.min(neck1.p,neck2.p),lv=function(){return neck};
    var br3=breakoutAfter(c,q[4].confirmedAt+1,-1,lv,buffer);
    push(packPattern("triple_top",-1,q,neck,neck-(Math.max(h1,head,h3)-neck),br3,{tolerance:tol}));
   }
  }
  if(types==="LHLHL"){
   var l1=q[0].p,headL=q[2].p,l3=q[4].p,neckL1=q[1],neckL2=q[3];
   var shouldersL=Math.abs(l1-l3)<=tol,headDown=Math.min(l1,l3)-headL>=Math.max(atr*0.65,tol*0.8);
   if(shouldersL&&headDown){
    var neckFnL=function(i){return lineAt(neckL1,neckL2,i)},confL=q[4].confirmedAt;
    var brL=breakoutAfter(c,confL+1,1,neckFnL,buffer),measureNeckL=neckFnL(q[2].i),projectionIndexL=brL==null?c.length-1:brL;
    var targetL=neckFnL(projectionIndexL)+(measureNeckL-headL);
    push(packPattern("inverse_head_shoulders",1,q,neckFnL(c.length-1),targetL,brL,{necklineType:"sloping",tolerance:tol}));
   }else if(Math.max(l1,headL,l3)-Math.min(l1,headL,l3)<=tol){
    var neckLo=Math.max(neckL1.p,neckL2.p),lvL=function(){return neckLo};
    var br3L=breakoutAfter(c,q[4].confirmedAt+1,1,lvL,buffer);
    push(packPattern("triple_bottom",1,q,neckLo,neckLo+(neckLo-Math.min(l1,headL,l3)),br3L,{tolerance:tol}));
   }
  }
 }
 /* Double top/bottom, using three consecutive confirmed pivots. */
 for(var b=0;b<=recent.length-3;b++){
  var d=recent.slice(b,b+3),dt=d.map(function(x){return x.type}).join("");
  if(dt==="HLH"&&Math.abs(d[0].p-d[2].p)<=tol){
   var nTop=d[1].p,top=(d[0].p+d[2].p)/2,levelTop=function(){return nTop};
   var bt=breakoutAfter(c,d[2].confirmedAt+1,-1,levelTop,buffer);
   push(packPattern("double_top",-1,d,nTop,nTop-(top-nTop),bt,{tolerance:tol}));
  }
  if(dt==="LHL"&&Math.abs(d[0].p-d[2].p)<=tol){
   var nBot=d[1].p,bot=(d[0].p+d[2].p)/2,levelBot=function(){return nBot};
   var bb=breakoutAfter(c,d[2].confirmedAt+1,1,levelBot,buffer);
   push(packPattern("double_bottom",1,d,nBot,nBot+(nBot-bot),bb,{tolerance:tol}));
  }
 }
 /* Triangles and wedges from the last two confirmed highs and lows. */
 var hs=recent.filter(function(x){return x.type==="H"}).slice(-2),ls=recent.filter(function(x){return x.type==="L"}).slice(-2);
 if(hs.length===2&&ls.length===2){
  var hSlope=(hs[1].p-hs[0].p)/(hs[1].i-hs[0].i),lSlope=(ls[1].p-ls[0].p)/(ls[1].i-ls[0].i);
  var start=Math.max(hs[0].i,ls[0].i),end=c.length-1;
  var upNow=lineAt(hs[0],hs[1],end),loNow=lineAt(ls[0],ls[1],end);
  var upStart=lineAt(hs[0],hs[1],start),loStart=lineAt(ls[0],ls[1],start),widthNow=upNow-loNow,widthStart=upStart-loStart;
  var converge=widthNow>0&&widthStart>0&&widthNow<widthStart*0.9&&hSlope<lSlope;
  var flatTol=atr*0.035;
  if(converge&&end-start>=8){
   var id=null,dir=0;
   if(Math.abs(hSlope)<=flatTol&&lSlope>flatTol){id="ascending_triangle";dir=1}
   else if(Math.abs(lSlope)<=flatTol&&hSlope<-flatTol){id="descending_triangle";dir=-1}
   else if(hSlope<-flatTol&&lSlope>flatTol){id="symmetrical_triangle";dir=0}
   else if(hSlope>flatTol&&lSlope>flatTol&&hSlope<lSlope){id="rising_wedge";dir=-1}
   else if(hSlope<-flatTol&&lSlope<-flatTol&&hSlope<lSlope){id="falling_wedge";dir=1}
   if(id){
    var conf=Math.max(hs[1].confirmedAt,ls[1].confirmedAt),breakUp=breakoutAfter(c,conf+1,1,function(i){return lineAt(hs[0],hs[1],i)},buffer),
      breakDn=breakoutAfter(c,conf+1,-1,function(i){return lineAt(ls[0],ls[1],i)},buffer),br=null,actualDir=dir;
    if(breakUp!=null&&(breakDn==null||breakUp<breakDn)){br=breakUp;actualDir=1}
    else if(breakDn!=null){br=breakDn;actualDir=-1}
    var points=[hs[0],ls[0],hs[1],ls[1]].sort(function(x,y){return x.i-y.i});
    push(packPattern(id,actualDir,points,(upNow+loNow)/2,actualDir>0?upNow:actualDir<0?loNow:null,br,{upperNow:upNow,lowerNow:loNow,upperSlope:hSlope,lowerSlope:lSlope}));
   }
  }
 }
 /* Flags: an ATR-sized impulse followed by a compact counter-trend pause. */
 if(c.length>=55){
  var last=c.length-1;
  for(var impEnd=last-6;impEnd>=Math.max(24,last-24);impEnd--){
   var impStart=impEnd-8,delta=c[impEnd].c-c[impStart].c,dirImp=delta>0?1:-1,imp=Math.abs(delta);
   if(imp<2.2*atr)continue;
   var cs=impEnd+1,ce=last-1;if(ce-cs+1<5)continue;
   var block=c.slice(cs,ce+1),hi=Math.max.apply(null,block.map(function(x){return x.h})),lo=Math.min.apply(null,block.map(function(x){return x.l}));
   if(hi-lo>0.65*imp)continue;
   var retrace=dirImp>0?(c[impEnd].c-lo):(hi-c[impEnd].c);if(retrace>0.55*imp)continue;
   var confirmed=dirImp>0?c[last].c>hi+buffer:c[last].c<lo-buffer;
   var pts=[{i:impStart,p:c[impStart].c,confirmedAt:impStart},{i:impEnd,p:c[impEnd].c,confirmedAt:impEnd},{i:ce,p:dirImp>0?hi:lo,confirmedAt:ce}];
   push(packPattern(dirImp>0?"bull_flag":"bear_flag",dirImp,pts,dirImp>0?hi:lo,dirImp>0?hi+imp:lo-imp,confirmed?last:null,{impulse:imp,consolidationHigh:hi,consolidationLow:lo}));
   break;
  }
 }
 /* Suppress heavily overlapping same-direction labels. A larger structure such as
    H&S takes precedence over a smaller double/triple-top or flag carved from it. */
 function priority(p){if(p.id==="head_shoulders"||p.id==="inverse_head_shoulders")return 6;
  if(p.id.indexOf("triangle")>=0||p.id.indexOf("wedge")>=0)return 4;
  if(p.id.indexOf("triple_")===0)return 3;if(p.id.indexOf("double_")===0)return 2;return 1}
 var ranked=out.sort(function(a,b){return priority(b)-priority(a)||
  (b.breakIndex==null?b.endIndex:b.breakIndex)-(a.breakIndex==null?a.endIndex:a.breakIndex)}),kept=[];
 ranked.forEach(function(p){var suppressed=kept.some(function(q){if(q.dir!==p.dir)return false;
   var overlap=Math.max(0,Math.min(q.endIndex,p.endIndex)-Math.max(q.startIndex,p.startIndex)+1);
   var shorter=Math.max(1,Math.min(q.endIndex-q.startIndex+1,p.endIndex-p.startIndex+1));
   return overlap/shorter>=0.7&&priority(q)>=priority(p);
  });if(!suppressed)kept.push(p)});
 return kept.sort(function(a,b){return (b.breakIndex==null?b.endIndex:b.breakIndex)-(a.breakIndex==null?a.endIndex:a.breakIndex)}).slice(0,8);
}

/* Structural stop/target plan. Never clips a distant structural stop inward. */
function riskPlan(entry,dir,atr,swings,zone,sr,opts){
 opts=opts||{};var maxAtr=finite(opts.maxStopAtr)?opts.maxStopAtr:3.5;
 if(!finite(entry)||!finite(atr)||atr<=0||(dir!==1&&dir!==-1))return{valid:false,reason:"invalid_inputs"};
 var anchors=[];
 if(zone&&zone.mitigatedAt==null&&finite(zone.lo)&&finite(zone.hi)&&zone.lo<zone.hi){
  anchors.push({price:dir>0?zone.lo:zone.hi,source:zone.kind||"zone"});
 }
 var list=dir>0?(swings&&swings.lo||[]):(swings&&swings.hi||[]);
 var eligible=list.filter(function(s){return finite(s.p)&&(dir>0?s.p<entry:s.p>entry)&&(!zone||!finite(zone.i)||s.i>=zone.i)&&(!finite(opts.currentIndex)||s.i<=opts.currentIndex)}).sort(function(a,b){return b.i-a.i});
 if(eligible.length)anchors.push({price:eligible[0].p,source:"confirmed_swing",index:eligible[0].i});
 var structural=anchors.length>0,anchor;
 if(structural)anchor=dir>0?Math.min.apply(null,anchors.map(function(x){return x.price})):Math.max.apply(null,anchors.map(function(x){return x.price}));
 else anchor=entry-dir*1.5*atr;
 var buffer=Math.max(0.12*atr,entry*0.0005),stop=anchor-dir*buffer,dist=Math.abs(entry-stop),distAtr=dist/atr;
 var nearest=(sr||[]).filter(function(x){return x&&finite(x.p)&&(dir>0?x.p>entry:x.p<entry)}).sort(function(a,b){return Math.abs(a.p-entry)-Math.abs(b.p-entry)})[0];
 var twoR=entry+dir*2*dist,target=nearest&&Math.abs(nearest.p-entry)<Math.abs(twoR-entry)?nearest.p:twoR;
 var targetSource=nearest&&target===nearest.p?"nearest_swing_cluster":"2R";
 var rr=dist>0?Math.abs(target-entry)/dist:0;
 var sideValid=(dir>0&&stop<entry&&target>entry)||(dir<0&&stop>entry&&target<entry);
 var valid=structural&&distAtr>=0.25&&distAtr<=maxAtr&&rr>=1.5&&sideValid;
 var reasons=[];if(!structural)reasons.push("No confirmed structural anchor; ATR fallback is informational only.");
 if(!sideValid)reasons.push("Stop and target must be on the correct sides of entry for the selected direction.");
 if(distAtr<0.25)reasons.push("Stop is too close to entry relative to ATR.");
 if(distAtr>maxAtr)reasons.push("Structural stop is wider than the configured ATR risk limit; it was not pulled closer artificially.");
 if(rr<1.5)reasons.push("Nearest structural target provides less than 1.5R.");
 return{valid:valid,structural:structural,stop:stop,target:target,rr:rr,stopAtr:distAtr,buffer:buffer,
  anchor:anchor,anchors:anchors,stopSource:anchors.map(function(x){return x.source}).join(" + ")||"ATR fallback",targetSource:targetSource,reasons:reasons};
}

/* 15m entry: zone contact -> liquidity sweep -> close beyond pre-sweep structure. */
function entryModel(c,zone,dir,opts){
 opts=opts||{};var n=Array.isArray(c)?c.length:0;
 if((dir!==1&&dir!==-1)||!zone||zone.mitigatedAt!=null||n<60||!validCandles(c))return{state:"NO TRADE",why:"Need 60+ closed 15m candles, a direction, and a live higher-timeframe zone."};
 var atr=atrLast(c,14);if(!atr)return{state:"NO TRADE",why:"ATR is unavailable for the 15m risk check."};
 var opposed=(opts.higherTimeframePatterns||[]).filter(function(p){return p.state==="CONFIRMED"&&p.dir===-dir&&p.breakIndex!=null&&n-1>=0;});
 if(opposed.length)return{state:"WATCH",why:"An opposing confirmed higher-timeframe chart pattern is active: "+opposed[0].id.replace(/_/g," ")+"."};
 var from=Math.max(20,n-24),to=n-1;
 for(var s=to;s>=from;s--){
  var prior=c.slice(s-20,s),k=c[s],level=dir>0?Math.min.apply(null,prior.map(function(x){return x.l})):Math.max.apply(null,prior.map(function(x){return x.h}));
  var swept=dir>0?(k.l<level&&k.c>level):(k.h>level&&k.c<level);
  var inZone=k.l<=zone.hi&&k.h>=zone.lo;if(!swept||!inZone)continue;
  var pre=c.slice(Math.max(0,s-6),s);if(pre.length<5)continue;
  var brk=dir>0?Math.max.apply(null,pre.map(function(x){return x.h})):Math.min.apply(null,pre.map(function(x){return x.l}));
  var stop=dir>0?k.l-0.1*atr:k.h+0.1*atr;
  var expired=false;
  for(var j=s+1;j<=Math.min(n-1,s+6);j++){
   if(dir>0?c[j].l<=stop:c[j].h>=stop){expired=true;break}
   if(dir*(c[j].c-brk)>0.05*atr){
    if(j<n-2)return{state:"WATCH",why:"The 15m structure break is more than one completed candle old; do not chase."};
    var entry=c[j].c,risk=Math.abs(entry-stop),target=entry+dir*2*risk;
    if(risk<0.2*atr||risk>2.5*atr)return{state:"WATCH",why:"Sweep invalidation distance is outside the 0.2–2.5 ATR 15m guardrail."};
    return{state:"PAPER SETUP",why:"Live zone touch, sweep of the prior 20-bar extreme, then a confirmed 15m close beyond the pre-sweep 6-bar structure.",
      entry:entry,stop:stop,target:target,side:dir>0?"LONG":"SHORT",rr:2,triggerIndex:j,sweepIndex:s,level:level,breakLevel:brk,atr:atr};
   }
  }
  if(!expired)return{state:"WATCH",why:"Liquidity sweep found inside the live zone; waiting up to six 15m candles for a close beyond "+brk+"."};
 }
 return{state:"WATCH",why:"Waiting for a 15m sweep inside the live higher-timeframe zone."};
}

g.CandlePatterns={detect:detect,detectChartPatterns:detectChartPatterns,riskPlan:riskPlan,entryModel:entryModel};
})(typeof window!=="undefined"?window:globalThis);
