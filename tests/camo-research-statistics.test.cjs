'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {summarize,snapshot}=require('../assets/camo-research-statistics.js');
const {summarize:dashboard}=require('../assets/camo-research-dashboard.js');
const api={
 memory:require('../assets/camo-v1.js'),
 calibration:require('../assets/camo-calibration.js'),
 knowledge:require('../assets/camo-knowledge.js'),
 uncertainty:require('../assets/camo-uncertainty.js'),
 cost:require('../assets/camo-review-cost.js')
};
const day=i=>new Date(Date.UTC(2026,10,24+i)).toISOString().slice(0,10);
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-10,`${value} != ${expected}`);

test('matching requires the same item, day and outcome and computes paired loss',()=>{
 const records=Array.from({length:20},(_,i)=>({id:'synthetic-'+(i%10),day:day(Math.floor(i/10)),y:i%2}));
 const calibration=records.map(r=>({...r,raw:.7,calibrated:.6,baseline:.5}));
 const knowledge=records.map(r=>({...r,bkt:.65,pfa:.8,baseline:.55}));
 const result=summarize(calibration,knowledge,[]);
 const pfa=result.matched.find(r=>r.model==='pfa');
 assert.equal(pfa.brier.n,20);
 assert.equal(pfa.brier.items,10);
 near(pfa.brier.value,.34);
 near(pfa.deltaBrier.value,.09);
 near(pfa.deltaLogLoss.value,-.5*Math.log(.8*.2)+Math.log(.5));
 assert.deepEqual(result,summarize([...calibration].reverse(),[...knowledge].reverse(),[]));
 const mismatch=summarize(calibration,[...knowledge.slice(1),{...knowledge[0],y:1}],[]);
 assert.equal(mismatch.matched[0].brier.n,19);
 assert.equal(mismatch.matched[0].brier.value,null);
 for(const [left,right] of [[calibration.concat(calibration[0]),knowledge],
  [calibration,knowledge.concat(knowledge[0])]]){
  const ambiguous=summarize(left,right,[]);
  assert.deepEqual(ambiguous.matched,mismatch.matched);
 }
});

test('resampling uses whole items and leaves unsupported and invariant ranges unavailable',()=>{
 const transitions=Array.from({length:20},(_,i)=>({id:'synthetic-'+(i%10),band:'1-3',prior:'헷갈림',next:i%10>=5?'정답':'오답'}));
 const report=summarize([],[],transitions);
 const retention=report.retention.find(r=>r.band==='1-3'&&r.prior==='헷갈림');
 assert.deepEqual(retention.correct,{n:20,items:10,value:.5,interval:[.2,.8]});
 assert.equal(report.retention.find(r=>r.band==='4-7').correct.value,null);
 const oneItem=summarize([],[],transitions.map(r=>({...r,id:'single'})));
 assert.deepEqual(snapshot(oneItem,'2026-12-11T00:00:00Z'),null);
 const allCorrect=summarize([],[],transitions.map(r=>({...r,next:'정답'})));
 assert.deepEqual(allCorrect.retention.find(r=>r.prior==='헷갈림').correct,{n:20,items:10,value:1,interval:null});
 const saved=snapshot(report,'2026-12-11T00:00:00Z');
 assert.equal(saved.capturedAt,'2026-12-11T00:00:00Z');
 assert.ok(!JSON.stringify(saved).includes('synthetic-'));
 assert.equal(snapshot(report,'invalid'),null);
});

test('PFA diagnostics distinguish mean overprediction from interval evidence',()=>{
 const rows=Array.from({length:20},(_,i)=>({
  id:'synthetic-'+(i%10),day:day(i),y:Number(i%10<2),pfa:.8,bkt:.6,baseline:.5
 }));
 const report=summarize([],rows,[]);
 const high=report.pfa.at(-1);
 near(high.meanPrediction,.8);
 near(high.observed,.2);
 near(high.gap.value,.6);
 assert.ok(high.gap.interval[0]>0);
 assert.equal(report.pfa[3].gap.value,null);
});

test('future and same-day outcomes cannot train predictions for the evaluation day',()=>{
 const items=Array.from({length:10},(_,i)=>({
  id:'item-'+i,subject:'세법',subsubject:'단원',
  reviewHistory:Array.from({length:20},(_,j)=>({date:day(j),schedule:'v72',result:(i+j)%2?'정답':'오답'}))
 }));
 const asOf=day(19),cutoff=day(12),before=JSON.stringify(items);
 const modified=items.map(item=>({...item,reviewHistory:item.reviewHistory.map(row=>
  row.date<cutoff?row:{...row,result:row.result==='정답'?'오답':'정답'})}));
 const calibrate=x=>api.calibration.evaluate(api.calibration.collect(x,asOf,api.memory)).paired;
 const knowledge=x=>api.knowledge.evaluate(x,asOf).paired;
 for(const [collect,select] of [[calibrate,r=>[r.id,r.day,r.raw,r.calibrated,r.baseline]],[knowledge,r=>[r.id,r.day,r.bkt,r.pfa,r.baseline]]]){
  const prefix=x=>collect(x).filter(r=>r.day<=cutoff).map(select);
  assert.ok(prefix(items).some(row=>row[1]===cutoff));
  assert.deepEqual(prefix(items),prefix(modified));
 }
 const report=dashboard([...items,{...items[0],id:'sample',sample:true}],asOf,null,api);
 assert.deepEqual(report.statistics.trends.knowledge.map(r=>r.month),['2026-11','2026-12']);
 assert.ok(report.statistics.matched.every(r=>r.brier.n>=20));
 assert.equal(report.excluded,1);
 assert.equal(JSON.stringify(items),before);
 assert.ok(!JSON.stringify(report.statistics).includes('item-'));
});

test('the research statistics asset runs before its dashboard and is cached',()=>{
 const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
 const html=read('index.html'),asset='assets/camo-research-statistics.js';
 const entry=html.indexOf('./'+asset);
 assert.ok(entry>0&&entry<html.indexOf('./assets/camo-research-dashboard.js'));
 assert.ok(read('sw.js').includes("'"+asset+"'"));
});
