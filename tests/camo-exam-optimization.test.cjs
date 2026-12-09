'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-exam-optimization.js');
const day='2026-12-09',exam='2027-02-28',m=(id,extra={})=>({id,subject:'세법',...extra}),p=(id,gain,seconds,extra={})=>({id,asOf:day,examDay:exam,method:'single-review-reference',without:.1,withReview:.1+gain,seconds,weight:1,...extra});
const base={asOf:day,examDay:exam,maxUnique:3,secondsBudget:30,mandatory:[m('must')],optional:[m('a'),m('b'),m('c')],projections:[p('a',.2,20),p('b',.15,10),p('c',.3,40)]};
test('preserves mandatory and ranks optional marginal gain per second within both budgets',()=>{
 const before=JSON.stringify(base),r=api.preview(base);
 assert.deepEqual(r.mandatoryIds,['must']);assert.deepEqual(r.optionalIds,['b','a']);assert.equal(r.selectedSeconds,30);assert.equal(r.shortfall,0);assert.ok(Math.abs(r.weightedGain-.35)<1e-9);
 assert.equal(JSON.stringify(base),before);assert.deepEqual(api.preview(base),r);
});
test('mandatory overflow never drops due items; invalid mandatory fails closed',()=>{
 const required=[m('1'),m('2'),m('3'),m('4')];
 const r=api.preview({...base,mandatory:required});assert.equal(r.status,'mandatory-only');assert.deepEqual(r.mandatoryIds,['1','2','3','4']);assert.equal(r.optionalIds.length,0);
 assert.equal(api.preview({...base,mandatory:[m('1'),m('1')]}).status,'invalid-mandatory');
 assert.equal(api.preview({...base,mandatory:[m('1',{sample:true})]}).status,'invalid-mandatory');
});
test('rejects stale, invalid, duplicate or ungrounded projections without filling missing slots',()=>{
 const r=api.preview({...base,optional:[m('must'),m('a'),m('a'),m('b'),m('c'),m('d'),m('e'),m('f',{sample:true}),m('g')],projections:[p('a',.2,10),p('b',.2,10,{asOf:'2026-12-08'}),p('c',.2,10,{seconds:0}),p('d',-.05,10),p('f',.2,10),p('g',.1,10),p('g',.2,10)]});
 assert.deepEqual(r.optionalIds,[]);assert.equal(r.shortfall,2);assert.equal(r.coverage.duplicate,3);assert.equal(r.coverage.missingProjection,2);assert.equal(r.coverage.nonpositive,1);assert.equal(r.coverage.invalid,3);
});
test('exam window, total caps, zero optional budget and weight handling',()=>{
 assert.equal(api.preview({...base,examDay:'2026-12-08'}).status,'invalid-input');assert.equal(api.preview({...base,maxUnique:251}).status,'invalid-input');assert.equal(api.preview({...base,secondsBudget:0}).optionalIds.length,0);
 const r=api.preview({...base,maxUnique:2,projections:[p('a',.2,20,{weight:4}),p('b',.15,10)]});assert.deepEqual(r.optionalIds,['a']);
});
