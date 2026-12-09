'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-uncertainty.js');
const h=(date,result,schedule)=>({date,result,schedule});
test('uses subsequent distinct-day regular outcome, separates unsure from wrong and correct',()=>{
 const items=[{id:'a',subject:'세법',reviewHistory:[h('2026-01-01','헷갈림'),h('2026-01-03','정답'),h('2026-01-04','오답','practice-v80'),h('2026-01-09','오답')],camoClosing:{first:{day:'2026-01-02',result:'오답'}}}];
 const before=JSON.stringify(items),p=api.collect(items,'2026-01-09');
 assert.equal(p.length,2);assert.deepEqual(p.map(x=>[x.prior,x.next,x.band]),[['헷갈림','정답','1-3'],['정답','오답','4-7']]);
 assert.equal(JSON.stringify(items),before);assert.equal(api.collect(items,'2026-01-03').length,1);
 assert.equal(api.summarize(items,'2026-01-09').groups.find(x=>x.prior==='헷갈림'&&x.band==='1-3').displayRate,null);
});
test('excludes samples, duplicate IDs, impossible dates and ambiguous adjacent dates',()=>{
 const a={id:'a',reviewHistory:[h('2026-01-01','정답'),h('2026-01-02','오답'),h('2026-01-02','정답'),h('2026-01-04','헷갈림'),h('2026-01-05','정답'),h('2026-02-30','정답')]};
 const p=api.collect([a,{...a,id:'sample',sample:true}],'2026-03-01');
 assert.equal(p.length,1);assert.equal(p[0].from,'2026-01-04');assert.equal(p[0].to,'2026-01-05');
 assert.equal(api.collect([a,a],'2026-03-01').length,0);assert.equal(api.collect([a],'bad').length,0);
});
test('reports interval-specific observed rates only with minimum item and pair coverage',()=>{
 const items=Array.from({length:20},(_,i)=>({id:String(i),reviewHistory:[h('2026-01-01','헷갈림'),h('2026-01-04',i<12?'정답':i<16?'오답':'헷갈림')]}));
 const g=api.summarize(items,'2026-01-04').groups.find(x=>x.prior==='헷갈림'&&x.band==='1-3');
 assert.equal(g.n,20);assert.equal(g.unique,20);assert.equal(g.displayRate,.6);assert.deepEqual(g.counts,{'정답':12,'헷갈림':4,'오답':4});
});
