'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {summarize}=require('../assets/camo-research-dashboard.js');
const api={memory:require('../assets/camo-v1.js'),calibration:require('../assets/camo-calibration.js'),uncertainty:require('../assets/camo-uncertainty.js'),knowledge:require('../assets/camo-knowledge.js'),cost:require('../assets/camo-review-cost.js')};
const day='2026-12-09',exam='2027-02-28';
test('historical snapshot ignores future registrations before duplicate detection',()=>{
 const a={id:'a',subject:'세법',createdAt:day,camoRegisteredAt:new Date(2026,11,9,23,59).toISOString(),
  reviewHistory:[{date:day,result:'정답',schedule:'v72'}]};
 const before=summarize([a],day,exam,api);
 assert.equal(before.items,1);
 const future={...a,id:'b',camoRegisteredAt:new Date(2026,11,10,0,1).toISOString()};
 assert.deepEqual(summarize([a,future,{...a,createdAt:'2026-12-10'}],day,exam,api),before);
 assert.deepEqual(summarize([{...a,reviewHistory:[...a.reviewHistory,{date:'2026-12-10',result:'오답',schedule:'v72'}]}],day,exam,api),before);
});
test('integrated aggregate dashboard preserves records and counts distinct items',()=>{
 const h=(date,result,schedule='v72')=>({date,result,schedule}),a={id:'private-id',subject:'세법',subsubject:'단원',statement:'private text',reviewHistory:[h('2026-12-01','정답'),h(day,'정답'),h(day,'정답','practice-v80')]},b={id:'b',subject:'세법',subsubject:'단원',reviewHistory:[h(day,'오답','practice-v80')]},items=[a,b,{...b,id:'sample',sample:true},{...b,id:'dup'},{...b,id:'dup'}],before=JSON.stringify(items);
 const r=summarize(items,day,exam,api);assert.equal(r.items,2);assert.equal(r.excluded,3);assert.equal(r.reference.n,1);assert.equal(r.calibration.n,0);assert.equal(r.cost.global.n,0);assert.equal(r.cost.globalReady,false);assert.deepEqual(r.subjects,[{subject:'세법',items:2,today:2,regular:1,practiceOnly:1}]);assert.equal(JSON.stringify(items),before);assert.ok(!JSON.stringify(r).includes('private text'));assert.ok(!JSON.stringify(r).includes('private-id'));
});
test('empty and unknown exam dates remain unavailable',()=>{const r=summarize([],day,null,api);assert.equal(r.reference.brier,null);assert.equal(r.projection.n,0);assert.equal(r.projection.without,null);assert.equal(r.examDay,null);assert.throws(()=>summarize([],'bad',exam,api))});
