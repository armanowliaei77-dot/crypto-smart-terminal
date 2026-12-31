import {test} from 'node:test';import assert from 'node:assert';import '../public/patterns.js';
const {detect,entryModel}=globalThis.CandlePatterns;
const K=([o,h,l,c])=>({o,h,l,c});
export const trend=d=>Array.from({length:14},(_,i)=>{const o=100+d*i*2,c=o+d*2;return[o,Math.max(o,c)+.5,Math.min(o,c)-.5,c]});
const D=trend(-1),U=trend(1); // D ends at 72, U ends at 128
export const cases={doji:[D,[[72,73,71,72.05]]],dragonfly_doji:[D,[[72,72.1,68,72]]],gravestone_doji:[D,[[72,76,71.9,72]]],long_legged_doji:[D,[[72,76,68,72]]],
hammer:[D,[[71,72.1,67,72]]],hanging_man:[U,[[129,130.1,125,130]]],inverted_hammer:[D,[[71,76,70.9,72]]],shooting_star:[U,[[129,134,128.9,130]]],
bullish_marubozu:[D,[[72,77,72,77]]],bearish_marubozu:[U,[[128,128,123,123]]],spinning_top:[D,[[72,74,70,72.6]]],
bullish_engulfing:[D,[[71.5,76,71,75]]],bearish_engulfing:[U,[[128.5,129,124,125]]],bullish_harami:[D,[[72.5,73.5,72.3,73]]],bearish_harami:[U,[[127.5,127.7,126.5,127]]],
piercing_line:[D,[[71.8,73.8,71,73.5]]],dark_cloud_cover:[U,[[128.2,129,126,126.5]]],tweezer_bottom:[D,[[72,74,71.5,73.5]]],tweezer_top:[U,[[128,128.5,126,126.5]]],
morning_star:[D,[[71.5,72,70.5,71.2],[71.5,75,71.3,74.5]]],evening_star:[U,[[128.5,129.5,128,128.8],[128.5,128.7,125,125.5]]],
three_white_soldiers:[D,[[72,75.2,71.8,75],[74,77.2,73.8,77],[76,79.2,75.8,79]]],three_black_crows:[U,[[128,128.2,124.8,125],[126,126.2,122.8,123],[124,124.2,120.8,121]]]};
const run=a=>detect(a.map(K),a.length-1).map(x=>x.id);
for(const [id,[pre,tail]] of Object.entries(cases))test('positive '+id,()=>assert.ok(run([...pre,...tail]).includes(id),run([...pre,...tail]).join()));
test('negative: ordinary candle has no pattern',()=>assert.deepEqual(run([...D,[72,73,70,71]]),[]));
test('negative: hammer shape needs a downtrend',()=>assert.ok(!run([...U,[129,130.1,125,130]]).includes('hammer')));
test('no lookahead',()=>{const a=[...D,[71,72.1,67,72]].map(K);assert.deepEqual(detect(a,a.length-1),detect([...a,K([1,999,1,999])],a.length-1))});
const base=Array.from({length:70},()=>K([100,101,99,100])),zone={lo:97,hi:99.5};
test('entry: sweep then break = setup',()=>{const r=entryModel([...base,K([100,100.5,98,99.8]),K([99.8,102,99.7,101.8])],zone,1);assert.equal(r.state,'PAPER SETUP',r.why);assert.ok(r.stop<r.entry&&r.target>r.entry)});
test('entry: sweep without break = watch',()=>assert.equal(entryModel([...base,K([100,100.5,98,99.8])],zone,1).state,'WATCH'));
test('entry: no direction = no trade',()=>assert.equal(entryModel(base,zone,0).state,'NO TRADE'));

const {detectChartPatterns,riskPlan}=globalThis.CandlePatterns;
function makeHeadShoulders(breakout){
 const c=[];let idx=0;
 function put(v){const prev=c.length?c[c.length-1].c:v;c.push({t:idx*900000,o:prev,h:Math.max(prev,v)+0.25,l:Math.min(prev,v)-0.25,c:v,v:100});idx++}
 for(let i=0;i<60;i++)put(100+Math.sin(i/3));
 let cur=c.at(-1).c;
 for(const [x,y] of [[64,105],[72,100],[80,112],[88,100],[96,105],[97,104],[98,103],[99,102.5]]){
  const start=idx-1,delta=(y-cur)/(x-start);while(idx<=x)put(cur+delta*(idx-start));cur=y;
 }
 if(breakout)put(98);
 return c;
}
test('chart recognizer labels head-and-shoulders as forming before neckline break',()=>{
 const p=detectChartPatterns(makeHeadShoulders(false));
 assert.ok(p.some(x=>x.id==='head_shoulders'&&x.state==='FORMING'));
});
test('chart recognizer confirms head-and-shoulders only after a close through neckline and projects full measured height',()=>{
 const p=detectChartPatterns(makeHeadShoulders(true));
 const hs=p.find(x=>x.id==='head_shoulders'&&x.state==='CONFIRMED'&&x.breakIndex===100);
 assert.ok(hs);
 const a=hs.points[1],head=hs.points[2],b=hs.points[3],neckAtHead=a.p+(b.p-a.p)*(head.i-a.i)/(b.i-a.i);
 const neckAtBreak=a.p+(b.p-a.p)*(hs.breakIndex-a.i)/(b.i-a.i);
 assert.ok(Math.abs(hs.target-(neckAtBreak-(head.p-neckAtHead)))<1e-8);
});
test('structural risk plan never clips an excessive stop inward',()=>{
 const r=riskPlan(100,1,2,{lo:[{p:90,i:90}]},{kind:'OB',lo:90,hi:92,i:80,mitigatedAt:null},[],{currentIndex:100,maxStopAtr:3.5});
 assert.equal(r.valid,false);assert.ok(r.stop<90);assert.ok(r.stopAtr>3.5);
});
test('structural risk plan requires an actual structure anchor',()=>{
 const r=riskPlan(100,1,2,{lo:[],hi:[]},null,[],{});
 assert.equal(r.structural,false);assert.equal(r.valid,false);assert.ok(r.reasons.some(x=>x.includes('No confirmed structural anchor')));
});
test('structural risk plan uses structural stop and refuses too-close invalidation',()=>{
 const r=riskPlan(100,1,2,{lo:[{p:99.9,i:95}],hi:[]},{kind:'FVG',lo:99.9,hi:100.2,i:90,mitigatedAt:null},[],{currentIndex:100});
 assert.ok(r.stop<99.9);assert.equal(r.valid,false);assert.ok(r.stopAtr<0.25);
});
test('15m entry rejects an opposing confirmed higher-timeframe pattern',()=>{
 const r=entryModel([...base],zone,1,{higherTimeframePatterns:[{id:'head_shoulders',dir:-1,state:'CONFIRMED',breakIndex:5}]});
 assert.equal(r.state,'WATCH');assert.match(r.why,/opposing confirmed/);
});

test('inverse head-and-shoulders is recognized with inverted geometry',()=>{
 const inverted=makeHeadShoulders(true).map(x=>({t:x.t,o:210-x.o,h:210-x.l,l:210-x.h,c:210-x.c,v:x.v}));
 assert.ok(detectChartPatterns(inverted).some(x=>x.id==='inverse_head_shoulders'&&x.state==='CONFIRMED'));
});
test('overlapping same-direction subpatterns are suppressed in favor of the larger structure',()=>{
 const p=detectChartPatterns(makeHeadShoulders(true));
 assert.ok(p.some(x=>x.id==='head_shoulders'));
 const hs=p.find(x=>x.id==='head_shoulders');
 assert.ok(!p.some(x=>x.dir===hs.dir&&(x.id==='double_top'||x.id==='triple_top')&&Math.max(0,Math.min(x.endIndex,hs.endIndex)-Math.max(x.startIndex,hs.startIndex)+1)/Math.min(x.endIndex-x.startIndex+1,hs.endIndex-hs.startIndex+1)>=0.7));
});

test('structural risk plan rejects a stop on the wrong side of entry',()=>{
 const r=riskPlan(100,1,2,{lo:[],hi:[]},{kind:'OB',lo:101,hi:102,i:90,mitigatedAt:null},[],{currentIndex:100});
 assert.equal(r.structural,true);assert.equal(r.valid,false);assert.ok(r.stop>100);assert.ok(r.reasons.some(x=>x.includes('correct sides')));
});

function makeTurnSeries(points,total=96){
 const c=[];let idx=0;
 function put(v){const prev=c.length?c.at(-1).c:v;c.push({t:idx*14400000,o:prev,h:Math.max(prev,v)+0.25,l:Math.min(prev,v)-0.25,c:v,v:100});idx++}
 for(let i=0;i<60;i++)put(100+i*0.01);
 let cur=c.at(-1).c;
 for(const [x,y] of points){const start=idx-1,delta=(y-cur)/(x-start);while(idx<=x)put(cur+delta*(idx-start));cur=y;}
 while(idx<total)put(cur);
 return c;
}
function makeFlag(dir){
 const c=[];let idx=0;
 function put(v){const prev=c.length?c.at(-1).c:v;c.push({t:idx*14400000,o:prev,h:Math.max(prev,v)+0.12,l:Math.min(prev,v)-0.12,c:v,v:100});idx++}
 for(let i=0;i<60;i++)put(100+Math.sin(i/3)*0.3);
 let cur=c.at(-1).c;
 for(let i=0;i<9;i++){cur+=dir*1.2;put(cur)}
 for(let i=0;i<7;i++){cur-=dir*0.12;put(cur)}
 put(cur+dir*1);
 return c;
}
const hasPattern=(candles,id,state)=>detectChartPatterns(candles).some(p=>p.id===id&&(!state||p.state===state));
test('double top confirms only after its neckline breaks',()=>assert.ok(hasPattern(makeTurnSeries([[64,110],[70,100],[76,110.1],[82,98],[90,97]]),'double_top','CONFIRMED')));
test('double bottom confirms only after its neckline breaks',()=>assert.ok(hasPattern(makeTurnSeries([[64,90],[70,100],[76,90.1],[82,102],[90,103]]),'double_bottom','CONFIRMED')));
test('triple top geometry is recognized',()=>assert.ok(hasPattern(makeTurnSeries([[64,110],[69,100],[74,110.1],[79,100.2],[84,109.9],[90,98]]),'triple_top')));
test('triple bottom geometry is recognized',()=>assert.ok(hasPattern(makeTurnSeries([[64,90],[69,100],[74,90.1],[79,100.2],[84,90.2],[90,102]]),'triple_bottom')));
test('ascending triangle geometry is recognized',()=>assert.ok(hasPattern(makeTurnSeries([[60,110],[66,100],[72,110.1],[78,103],[84,110.2],[90,106],[95,108]]),'ascending_triangle')));
test('descending triangle geometry is recognized',()=>assert.ok(hasPattern(makeTurnSeries([[60,110],[66,100],[72,106],[78,100.1],[84,104],[90,100.2],[95,101]]),'descending_triangle')));
test('symmetrical triangle geometry is recognized',()=>assert.ok(hasPattern(makeTurnSeries([[60,110],[66,100],[72,109.28],[78,100.72],[84,108.56],[90,101.44],[95,105]]),'symmetrical_triangle')));
test('rising wedge geometry is recognized',()=>assert.ok(hasPattern(makeTurnSeries([[60,103],[66,101],[72,105.4],[78,104],[84,107.8],[90,107],[95,108.4]]),'rising_wedge')));
test('falling wedge geometry is recognized',()=>assert.ok(hasPattern(makeTurnSeries([[60,107],[66,109],[72,104.6],[78,106],[84,102.2],[90,103],[95,101.6]]),'falling_wedge')));
test('bull and bear flags require impulse, compact pause and breakout',()=>{
 assert.ok(hasPattern(makeFlag(1),'bull_flag','CONFIRMED'));
 assert.ok(hasPattern(makeFlag(-1),'bear_flag','CONFIRMED'));
});
