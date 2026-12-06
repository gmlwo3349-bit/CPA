'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../assets/v1287-analytics.js'),'utf8');
function load(cutoff){
 const el={classList:{contains:()=>true,add(){}},setAttribute(){},querySelector:()=>null};
 const root={...el,insertBefore(){}};
 const window={addEventListener(){}};
 const document={getElementById:id=>id==='analytics'?root:id==='cpaV126Core'?el:null,createElement:()=>({...el}),querySelector:()=>null};
 vm.runInNewContext(script,{window,document,YPT_DAILY_AUTO_FROM:cutoff,MutationObserver:class{observe(){}},requestAnimationFrame(){}});
 return window.CPA_V1289_ANALYTICS_WINDOWS;
}
const iso=back=>{const d=new Date();d.setDate(d.getDate()-back);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const plain=x=>JSON.parse(JSON.stringify(x));
const num=n=>Number.isFinite(n)?n:0;
function referenceStudy(s,cutoff){return Array.from({length:14},(_,i)=>{
 const date=iso(13-i),a=s.yptDaily.filter(x=>x.date===date),b=date>=cutoff?s.logs.filter(x=>x.date===date):[];
 return {date,recorded:!!(a.length||b.length),hours:Math.max(0,a.length?a.reduce((n,x)=>n+num(Number(x.seconds)),0)/3600:b.reduce((n,x)=>n+num(Number(x.minutes)),0)/60)};
})}
function referenceAccuracy(s){return Array.from({length:7},(_,i)=>{
 const date=iso(6-i);let total=0,correct=0;
 for(const item of s.mistakes){if(!item||item.sample===true||item.sample==='예')continue;
 const r=(item.reviewHistory||[]).filter(h=>h&&h.date===date&&h.schedule!=='practice-v80');if(!r.length)continue;
 total++;if(r.at(-1).result==='정답')correct++;
 }
 return {date,total,correct,rate:total?Math.round(correct/total*100):null};
})}
test('indexed study window matches original date-by-date calculation, including zero, cutoff and duplicate dates',()=>{
 const cutoff=iso(9),api=load(cutoff),s={yptDaily:[{date:iso(0),seconds:0},{date:iso(5),seconds:3600},{date:iso(5),seconds:-600},{date:iso(12),seconds:7200}],logs:[{date:iso(0),minutes:120},{date:iso(2),minutes:30},{date:iso(2),minutes:'45'},{date:iso(5),minutes:99},{date:iso(11),minutes:90},{date:iso(3),minutes:'bad'},{date:iso(20),minutes:999}]};
 assert.deepEqual(plain(api.studyData(s)),referenceStudy(s,cutoff));
});
test('indexed recall window matches original last-regular result per unique question/day',()=>{
 const api=load(iso(20)),s={mistakes:[{reviewHistory:[{date:iso(0),result:'오답'},{date:iso(0),result:'정답',schedule:'practice-v80'},{date:iso(1),result:'정답'},{date:iso(0),result:'헷갈림'}]},{reviewHistory:[null,{date:iso(0),result:'정답'},{date:iso(8),result:'오답'}]},{sample:'예',reviewHistory:[{date:iso(0),result:'정답'}]}]};
 assert.deepEqual(plain(api.accuracyData(s)),referenceAccuracy(s));
});
test('large deterministic fixture preserves exact study and review results without mutating input',()=>{
 const cutoff=iso(10),api=load(cutoff),s={yptDaily:Array.from({length:300},(_,i)=>({date:iso(i%31),seconds:i%7*600})),logs:Array.from({length:3000},(_,i)=>({date:iso(i%67),minutes:i%97})),mistakes:Array.from({length:300},(_,i)=>({reviewHistory:Array.from({length:24},(_,j)=>({date:iso(j%14),schedule:j%5===0?'practice-v80':'v72',result:(i+j)%3===0?'정답':'오답'}))}))};
 const before=JSON.stringify(s);assert.deepEqual(plain(api.studyData(s)),referenceStudy(s,cutoff));assert.deepEqual(plain(api.accuracyData(s)),referenceAccuracy(s));assert.equal(JSON.stringify(s),before);
});
