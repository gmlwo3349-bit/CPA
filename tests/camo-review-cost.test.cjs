'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-review-cost.js');
const asOf='2026-12-09',h=(date,total=2000,extra={})=>({date,schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:{version:1,decisionMs:500,reviewMs:total-500,totalMs:total},...extra});
const m=(id,reviewHistory,subject='세법',extra={})=>({id,subject,reviewHistory,...extra});
test('robust item median, prior-only window, no mutation, no unsupported estimates',()=>{
 const items=[m('a',[h('2026-12-01',1000),h('2026-12-02',3000),h('2026-12-03',500000),h(asOf,1000),h('2026-12-10',1000),h('2026-11-01',1000)]),m('b',[])];
 const before=JSON.stringify(items),r=api.fit(items,asOf);
 assert.equal(r.summary.global.n,3);assert.equal(r.estimate('a').seconds,3);assert.equal(r.estimate('a').level,'item');assert.equal(r.estimate('b'),null);assert.equal(r.estimate('unknown'),null);assert.equal(JSON.stringify(items),before);
});
test('reject invalid timing, ambiguous days, practice, duplicate and sample records',()=>{
 const a=m('a',[h('2026-12-01'),{date:'2026-12-01',schedule:'v72'},h('2026-12-02',2000,{schedule:'practice-v80'}),h('2026-12-03',2000,{oxChoice:''}),h('2026-12-04',2000,{camoTimingV1:{version:1,decisionMs:500,reviewMs:100,totalMs:2000}}),h('2026-12-05')]);
 assert.equal(api.collect([a,m('s',[h('2026-12-01')],'세법',{sample:true})],asOf).length,1);
 assert.equal(api.collect([a,a],asOf).length,0);assert.equal(api.collect([a],'2026-02-30').length,0);
});
test('subject and global fallback require independent item and date coverage',()=>{
 const rows=Array.from({length:30},(_,i)=>m(String(i),[h('2026-12-0'+(i%5+1),4000),h('2026-12-0'+((i+1)%5+1),6000)],i<10?'세법':'재무회계'));
 const items=[...rows,m('subject-new',[],'세법'),m('global-new',[],'기업법')],f=api.fit(items,asOf);
 assert.equal(f.summary.global.n,60);assert.equal(f.summary.globalReady,true);
 assert.equal(f.estimate('subject-new').level,'subject');assert.equal(f.estimate('subject-new').seconds,5);
 assert.equal(f.estimate('global-new').level,'global');assert.equal(f.estimate('global-new').seconds,5);
 assert.equal(api.fit([m('a',[h('2026-12-01'),h('2026-12-02')]),m('b',[])],asOf).estimate('b'),null);
});
