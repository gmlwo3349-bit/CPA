'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {audit}=require('../scripts/camo-research-audit.cjs');
const asOf='2026-12-09',examDay='2027-02-28';
const h=(date,result)=>({date,result});
const m=(id,unit,reviewHistory)=>({id,subject:'synthetic-subject',subsubject:unit,statement:'private statement '+id,explanation:'private explanation',reviewHistory});
const items=[m('secret-A','unit-A',[h('2026-12-01','오답'),h('2026-12-02','헷갈림'),h('2026-12-03','정답')]),m('secret-B','unit-B',[h('2026-12-01','정답'),h('2026-12-04','정답')]),m('secret-C','unit-A',[h('2026-12-01','정답'),h('2026-12-04','오답')])];
test('audit integrates existing research modules and emits aggregate-only report',()=>{
 const before=JSON.stringify(items),r=audit({mistakes:items},{asOf,examDay});
 assert.equal(r.coverage.eligibleItems,3);assert.equal(r.reference.n,4);assert.equal(r.calibration.total,4);assert.ok(r.uncertainty.pairCount>=1);assert.equal(r.knowledge.unitCount,2);
 assert.deepEqual(r.scenarios,{});assert.equal(JSON.stringify(items),before);
 const json=JSON.stringify(r);for(const secret of ['secret-A','private statement','private explanation','synthetic-subject','unit-A'])assert.ok(!json.includes(secret));
 assert.deepEqual(audit(items,{asOf,examDay}),r);
});
test('rejects unknown input shape/dates and removes duplicates and samples before all engines',()=>{
 assert.throws(()=>audit({data:items},{asOf,examDay}));assert.throws(()=>audit(items,{asOf:'2026-02-30',examDay}));assert.throws(()=>audit(items,{asOf,examDay:'2026-12-08'}));
 const r=audit([...items,items[0],{...items[1],id:'sample',sample:true}],{asOf,examDay});
 assert.equal(r.coverage.eligibleItems,2);assert.equal(r.coverage.excludedItems,3);
});
test('explicit synthetic scenarios exercise contrast, explanation, transfer and optimization when installed',()=>{
 const variant={id:'variant-private',sourceId:'secret-A',sourceStatement:items[0].statement,statement:'private changed statement',answer:'X',explanation:'fixture',verified:true,reviewer:'private reviewer',reference:'fixture',revision:'r1',verifiedOn:'2026-12-03',effectiveFrom:'2026-12-01',effectiveThrough:'2027-02-28'};
 const scenario={contrast:{optionalIds:['secret-A','secret-B'],links:[{subject:'synthetic-subject',a:'unit-A',b:'unit-B',verified:true,reference:'fixture'}]},explanation:{selectedIds:['secret-A','secret-B']},transfer:{variants:[variant],attempts:[{variantId:variant.id,day:'2026-12-05',revision:'r1',statement:variant.statement,choice:'X',feedbackBefore:false}]},optimization:{mandatoryIds:['secret-B'],optionalIds:['secret-A'],secondsBudget:60,costsAndWeights:[{id:'secret-A',seconds:20,weight:1}]}};
 const r=audit(items,{asOf,examDay,scenario});
 assert.equal(r.scenarios.contrast.pairCount,1);assert.equal(r.scenarios.explanation.promptCount,1);assert.equal(r.scenarios.transfer.correct,1);
 const installed=fs.existsSync(path.join(__dirname,'../assets/camo-exam-optimization.js'));
 assert.equal(r.scenarios.optimization.status,installed?'ok':'module-not-installed');
 if(installed){assert.equal(r.scenarios.optimization.mandatoryCount,1);assert.ok(r.scenarios.optimization.selectedSeconds<=60)}
 const json=JSON.stringify(r);for(const s of ['secret-A','variant-private','private reviewer','private changed statement'])assert.ok(!json.includes(s));
 assert.throws(()=>audit(items,{asOf,examDay,scenario:{explanation:{selectedIds:['unknown']}}}));
});
