'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-explanation.js');
const h=(date,result,schedule)=>({date,result,schedule});
const m=(id,reviewHistory,extra={})=>({id,statement:'이론 선지',explanation:'근거 해설',reviewHistory,...extra});
const weak=[h('2026-12-01','오답'),h('2026-12-02','헷갈림')];
test('optional prompts only for selected candidates with explanation and repeated prior weak days',()=>{
 const items=[m('a',weak),m('b',[h('2026-12-01','정답'),h('2026-12-02','오답')]),m('c',weak,{explanation:''})],before=JSON.stringify(items);
 const r=api.preview(items,'2026-12-09');
 assert.equal(r.inputCount,3);assert.deepEqual(r.prompts.map(x=>x.id),['a']);assert.equal(r.prompts[0].position,0);
 assert.equal(JSON.stringify(items),before);assert.ok(!JSON.stringify(r).includes('근거 해설'));
});
test('excludes ambiguous dates, same-day and future outcomes, old history, practice and samples',()=>{
 const items=[m('a',[...weak,h('2026-12-01','정답')]),m('b',[h('2026-12-09','오답'),h('2026-12-10','오답')]),m('c',[h('2026-11-01','오답'),h('2026-12-01','오답')]),m('d',[h('2026-12-01','오답','practice-v80'),h('2026-12-02','오답')]),m('e',weak,{sample:true}),m('f',weak),m('f',weak)];
 assert.equal(api.preview(items,'2026-12-09').prompts.length,0);
 assert.equal(api.preview(items,'2026-02-30').prompts.length,0);
});
test('deterministic caps without changing candidate order or adding questions',()=>{
 const items=Array.from({length:15},(_,i)=>m(String(i),weak)),before=JSON.stringify(items);
 assert.equal(api.preview(items,'2026-12-09').prompts.length,5);
 assert.equal(api.preview(items,'2026-12-09',{maxPrompts:100}).prompts.length,10);
 assert.equal(api.preview(items,'2026-12-09',{maxPrompts:0}).prompts.length,0);
 assert.deepEqual(api.preview(items,'2026-12-09'),api.preview(items,'2026-12-09'));
 assert.equal(JSON.stringify(items),before);
});
test('interaction counts do not measure explanation quality or mastery',()=>{
 const a={sessionId:'s1',itemId:'a',day:'2026-12-09',promptShown:true,action:'reveal'};
 const r=api.summarize([a,{...a,sessionId:'s2',action:'skip'},{...a,sessionId:'s3',action:'unknown'},{...a,sessionId:'s4'},{...a,sessionId:'s4'}]);
 assert.deepEqual(r,{mode:'interaction-only',prompted:2,skipped:1,revealed:1,unknown:3,completionRate:.5});
 assert.equal(api.summarize([]).completionRate,null);
});
