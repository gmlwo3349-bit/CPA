'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {compare}=require('../assets/camo-shadow-compare.js');
const optimizer=require('../assets/camo-exam-optimization.js');
const asOf='2026-12-09',examDay='2027-02-28';
const m=(id,subject='세법')=>({id,subject}),must=m('must'),a=m('a'),b=m('b','기업법'),c=m('c','재무회계');
const api={optimizer,cost:{fit:()=>({estimate:id=>id==='missing'?null:{seconds:10}})},memory:{examProjection:items=>items.map(m=>({id:m.id,without:.1,withReview:m.id==='a'?.2:.4}))}};
const input={items:[must,a,b,c],mandatory:[must],baseline:[a,b],pool:[a,b,c],asOf,examDay};
test('same baseline count and cost ceiling, mandatory unchanged and aggregate only',()=>{
 const before=JSON.stringify(input),r=compare(input,api);
 assert.equal(r.status,'ok');assert.equal(r.baseline.seconds,20);assert.equal(r.alternative.seconds,20);assert.equal(r.overlap,1);assert.equal(r.mandatoryCount,1);assert.equal(r.comparable,true);assert.ok(r.alternative.gain>r.baseline.gain);assert.equal(JSON.stringify(input),before);assert.ok(!JSON.stringify(r).includes('must'));
 assert.equal(r.costGain.replacements,1);assert.equal(r.costGain.secondsSaved,0);
 assert.ok(Math.abs(r.costGain.gainDelta-.2)<1e-12);
 assert.ok(Math.abs(r.costGain.alternativeGainPerMinute-1.8)<1e-12);
});
test('missing baseline measurements and no optional queue fail closed',()=>{
 const x=m('missing'),r=compare({...input,items:[...input.items,x],baseline:[x,b],pool:[...input.pool,x]},api);
 assert.equal(r.status,'insufficient-baseline-coverage');assert.equal(r.alternative,null);assert.equal(r.baselineCovered,1);
 assert.equal(compare({...input,baseline:[]},api).status,'no-baseline-optional');
 assert.equal(compare({...input,pool:[must,a,b,c]},api).status,'invalid-input');
 assert.equal(compare({...input,items:[...input.items,a]},api).status,'invalid-input');
});
test('explicit subject policy may leave partial alternative, no fabricated matches',()=>{
 const r=compare({...input,subjectLimits:[{subject:'기업법',min:0,max:1}]},api);
 assert.equal(r.status,'partial-alternative');assert.equal(r.comparable,false);assert.equal(r.alternative.count,1);
 assert.equal(r.costGain,undefined);
});
