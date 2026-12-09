'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-exam-optimization.js');
const asOf='2026-12-09',examDay='2027-02-28';
const m=(id,subject)=>({id,subject});
const p=(id,gain,seconds=10)=>({id,asOf,examDay,method:'single-review-reference',without:.1,withReview:.1+gain,seconds,weight:1});
const base={asOf,examDay,maxUnique:4,secondsBudget:30,mandatory:[m('must','세법')],optional:[m('a','세법'),m('b','세법'),m('c','세법'),m('d','기업법'),m('e','재무회계')],projections:[p('a',.5),p('b',.4),p('c',.3),p('d',.1),p('e',.05)]};
const limits=[{subject:'세법',min:0,max:1},{subject:'기업법',min:1,max:1},{subject:'재무회계',min:1,max:1}];
test('explicit optional caps and coverage targets preserve mandatory and budgets',()=>{
 const input={...base,subjectLimits:limits},before=JSON.stringify(input),r=api.preview(input);
 assert.deepEqual(r.mandatoryIds,['must']);assert.deepEqual(new Set(r.optionalIds),new Set(['a','d','e']));assert.equal(r.selectedSeconds,30);assert.equal(r.balance.minimumShortfall,0);assert.equal(r.balance.subjects.find(x=>x.subject==='세법').selected,1);assert.equal(JSON.stringify(input),before);
 assert.deepEqual(api.preview(base).optionalIds,['a','b','c']);
 assert.deepEqual(api.preview({...input,subjectLimits:[...limits].reverse()}),r);
});
test('reports unmet minimum, never violates time or invents candidates',()=>{
 const r=api.preview({...base,secondsBudget:10,subjectLimits:limits});
 assert.equal(r.selectedSeconds,10);assert.equal(r.balance.minimumShortfall,1);assert.equal(r.optionalIds.length,1);
 const s=api.preview({...base,subjectLimits:[{subject:'경제학',min:2,max:2}]});
 assert.equal(s.balance.minimumShortfall,2);assert.equal(s.balance.unlisted,5);assert.equal(s.optionalIds.length,0);
});
test('zero cap excludes optional but never mandatory; invalid policies fail closed',()=>{
 const r=api.preview({...base,subjectLimits:[{subject:'세법',min:0,max:0}]});
 assert.deepEqual(r.mandatoryIds,['must']);assert.deepEqual(r.optionalIds,[]);
 for(const subjectLimits of [[],null,[{subject:'세법',min:2,max:1}],[limits[0],limits[0]],[{subject:'세법',min:0,max:251}]])assert.equal(api.preview({...base,subjectLimits}).status,'invalid-subject-limits');
 const x=api.preview({...base,maxUnique:1,subjectLimits:limits});assert.equal(x.status,'mandatory-only');assert.equal(x.balance.minimumShortfall,2);
});
test('cheaper coverage candidates first, then remaining gain-density order',()=>{
 const r=api.preview({...base,secondsBudget:20,subjectLimits:[{subject:'세법',min:1,max:2},{subject:'기업법',min:1,max:1}],projections:[p('a',.5,20),p('b',.2,5),p('c',.3,10),p('d',.1,10),p('e',.05)]});
 assert.deepEqual(new Set(r.optionalIds),new Set(['b','d']));assert.equal(r.selectedSeconds,15);assert.equal(r.balance.minimumShortfall,0);
});
