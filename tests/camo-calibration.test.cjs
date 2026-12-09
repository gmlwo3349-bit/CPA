'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const calibration=require('../assets/camo-calibration.js');
const camo=require('../assets/camo-v1.js');
const rows=Array.from({length:30},(_,d)=>Array.from({length:8},(_,i)=>({day:new Date(Date.UTC(2026,0,d+1)).toISOString().slice(0,10),id:String(i),p:.9,y:i<4?1:0}))).flat();
test('walk-forward calibration uses same paired outcomes, improves synthetic overconfidence',()=>{
 const r=calibration.evaluate(rows);
 assert.equal(r.n,160);assert.equal(r.days,20);
 assert.ok(r.calibrated.brier<r.raw.brier);assert.ok(r.calibrated.logLoss<r.raw.logLoss);
 assert.equal(r.paired[0].trainN,80);
 assert.equal(r.bins.reduce((n,b)=>n+b.n,0),r.n);
});
test('no future or same-day leakage',()=>{
 const full=calibration.evaluate(rows),short=calibration.evaluate(rows.slice(0,160));
 assert.deepEqual(full.paired.slice(0,short.n),short.paired);
 const altered=rows.map(r=>r.day==='2026-01-11'?{...r,y:1-r.y}:r);
 const a=full.paired.filter(r=>r.day==='2026-01-11'),b=calibration.evaluate(altered).paired.filter(r=>r.day==='2026-01-11');
 assert.deepEqual(a.map(r=>[r.trainN,r.calibrated,r.offset]),b.map(r=>[r.trainN,r.calibrated,r.offset]));
});
test('minimum evidence gates and ambiguous duplicates',()=>{
 assert.equal(calibration.evaluate(rows.slice(0,20)).n,0);
 assert.equal(calibration.evaluate(rows.map(r=>({...r,y:1}))).n,0);
 assert.equal(calibration.evaluate([...rows,rows[0],{day:'2026-02-30',id:'bad',p:.5,y:1}]).total,239);
});
test('extracts prior regular distinct-day predictions without state changes or sample records',()=>{
 const m={id:'a',reviewHistory:[{date:'2026-01-01',result:'정답'},{date:'2026-01-02',result:'오답'},{date:'2026-01-03',result:'정답',schedule:'practice-v80'},{date:'2026-01-04',result:'정답'}],camoClosing:{first:{day:'2026-01-02',result:'정답'}}};
 const items=[m,{...m,id:'sample',sample:true}],before=JSON.stringify(items);
 const r=calibration.collect(items,'2026-01-03',camo);
 assert.equal(r.length,1);assert.equal(r[0].day,'2026-01-02');assert.equal(r[0].y,0);assert.ok(r[0].p>0&&r[0].p<1);
 assert.equal(JSON.stringify(items),before);
 assert.deepEqual(calibration.collect([m,m],'2026-01-03',camo),[]);
});
