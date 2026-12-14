'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/v1289-evidence-core.js'),'utf8'),ctx);
const {analyze}=ctx.window.CPA_D_EVIDENCE;
const day='2026-12-09';
const make=(subject='경영학',max=80,values=[50,55,60,65,70,75,80,85,90])=>values.map((pct,i)=>({
 subject,max,score:pct*max/100,kind:'기출',date:'2026-12-'+String(i+1).padStart(2,'0'),examRound:'r'+i
}));
const run=(scores,examTargets,asOf=day)=>analyze({scores,examTargets},asOf).series[0];
test('fixed four-date rolling predictions stay M1 even when M0 and M2 beat it',()=>{
 const rows=Object.freeze(make().reverse().map(Object.freeze));
 const x=run(rows,Object.freeze({경영학:70}));
 assert.equal(x.folds,5);assert.equal(x.referencePct,82.5);assert.equal(x.gap,4);
 for(const [key,score,error] of [['M0',72,5],['M1',66,12.5],['M2',68,10]]){
  const m=x.models[key];
  assert.equal(m.score,score);assert.equal(m.pct.mae,error);assert.equal(m.pct.rmse,error);
  assert.equal(m.pct.bias,-error);assert.equal(m.pct.over,0);
  assert.equal(m.points.mae,error*0.8);assert.equal(m.points.rmse,error*0.8);
 }
});
test('overprediction uses all folds and signed errors cancel only for bias',()=>{
 const x=run(make('회계학',150,[60,60,60,60,80,60,60,60,60]),{회계학:85});
 const m=x.models.M0;
 assert.equal(m.pct.over,4);assert.equal(m.pct.bias,0);assert.equal(m.pct.mae,8);
 assert.equal(m.pct.rmse,Math.sqrt(160));assert.equal(m.points.rmse,Math.sqrt(160)*1.5);
 assert.equal(m.points.over,6);assert.equal(x.gap,-5);
 assert.equal(x.models.M2.pct.over,4);
});
test('M2 weights stay 1:2:3:4 on each of the last four scores',()=>{
 for(let i=0;i<4;i++){
  const values=Array(9).fill(0);values[5+i]=100;
  const x=run(make('기업법',100,values));
  assert.equal(x.models.M2.score,10*(i+1));assert.equal(x.models.M1.score,0);
 }
});
test('only the affected goal is withheld and no synthetic total is created',()=>{
 for(const goal of [undefined,'',null,-1,81,Infinity]){
  const x=run(make(),{경영학:goal});assert.equal(x.gap,null);assert.equal(x.models.M1.score,66);
 }
 const scores=[['경영학',80],['경제원론',80],['기업법',100],['세법개론',100],['회계학',150]]
  .flatMap(([s,cap])=>make(s,cap).map(r=>({...r,examRound:s+r.examRound})));
 const x=analyze({scores,examTargets:{경영학:0}},day);
 assert.equal(x.series[0].gap,-66);assert.equal(x.sessions.length,0);assert.equal(x.series.length,5);
 assert.doesNotMatch(JSON.stringify(x),/probability|forecastTotal|predictedTotal/i);
});
test('no future leakage, mixed kinds, stale scores or short-series predictions',()=>{
 const rows=make(),base=run(rows);
 const extra=[{...rows[0],date:'2026-12-10',examRound:'next',score:80},{...rows[5],kind:'실전 세트'}];
 assert.deepEqual(run([...rows,...extra]),base);
 assert.equal(run(rows,null,'2027-03-09').eligible,true);
 for(const x of [run(rows.slice(0,8)),run(rows,null,'2027-03-10')]){
  assert.equal(x.eligible,false);assert.equal(x.referencePct,null);
  for(const m of Object.values(x.models))assert.equal(m.score,null);
 }
});
