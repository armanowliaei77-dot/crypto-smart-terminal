// Research benchmark (not wired to the terminal): long/cash Donchian 20/50/100, vol-targeted.
export function donchian(c,cost=0.0015){let on=[0,0,0],w=0,eq=1,peak=1,dd=0;const N=[20,50,100];
for(let i=100;i<c.length-2;i++){N.forEach((n,k)=>{const p=c.slice(i-n,i),hi=Math.max(...p.map(x=>x.h)),lo=Math.min(...p.map(x=>x.l));if(c[i].c>hi)on[k]=1;else if(c[i].c<(hi+lo)/2)on[k]=0});
const r=c.slice(i-29,i+1).map((x,j)=>Math.log(x.c/c[i-30+j].c)),m=r.reduce((a,b)=>a+b)/30,vol=Math.sqrt(r.reduce((a,b)=>a+(b-m)**2,0)/29*365);
const t=(on[0]+on[1]+on[2])/3*Math.min(1,.25/(vol||1));eq*=(1-Math.abs(t-w)*cost)*(1+t*(c[i+2].o/c[i+1].o-1));w=t;peak=Math.max(peak,eq);dd=Math.max(dd,1-eq/peak)}
return{totalReturn:eq-1,maxDrawdown:dd,buyHold:c.at(-1).o/c[101].o-1}}
if(process.argv[1]?.endsWith('donchian.mjs'))for(const s of['BTCUSDT','ETHUSDT']){const d=await(await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${s}&interval=1d&limit=1000`)).json();const c=d.slice(0,-1).map(k=>({o:+k[1],h:+k[2],l:+k[3],c:+k[4]}));console.log(s,donchian(c),'2x cost',donchian(c,.003))}
