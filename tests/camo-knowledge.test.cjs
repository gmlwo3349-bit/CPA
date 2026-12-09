'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-knowledge.js');
const h=(date,result,schedule)=>({date,result,schedule});
const m=(id,reviewHistory,extra={})=>({id,subject:'세법',subsubject:'국세기본법',reviewHistory,...extra});
const data=[m('a',[h('2026-01-01','정답'),h('2026-01-02','오답')]),m('b',[h('2026-01-01','정답'),h('2026-01-02','정답')]),m('c',[h('2026-01-02','정답')])];
test('paired chronological forecasts, first observed item subset, no mutation',()=>{
 const before=JSON.stringify(data),r=api.evaluate(data,'2026-01-02');
 assert.equal(r.metrics.n,3);assert.equal(r.newToLog.n,1);
 assert.equal(new Set(r.paired.map(x=>x.bkt)).size,1);
 assert.equal(new Set(r.paired.map(x=>x.pfa)).size,1);
 assert.equal(r.paired.find(x=>x.id==='c').newToLog,true);
 assert.equal(JSON.stringify(data),before);
 assert.ok(Number.isFinite(r.metrics.bkt.logLoss));
});
test('same-day responses and later records do not affect that day forecasts',()=>{
 const original=api.evaluate(data,'2026-01-02');
 const altered=data.map(x=>({...x,reviewHistory:x.reviewHistory.map(e=>e.date==='2026-01-02'?{...e,result:'오답'}:e).concat(h('2026-01-03','정답'))}));
 const actual=api.evaluate(altered,'2026-01-03').paired.filter(x=>x.day==='2026-01-02');
 assert.deepEqual(actual.map(x=>[x.id,x.bkt,x.pfa,x.baseline]),original.paired.map(x=>[x.id,x.bkt,x.pfa,x.baseline]));
 assert.deepEqual(api.evaluate([...data].reverse(),'2026-01-02'),original);
});
test('ignores uncertain, practice, ambiguous days, samples, missing units and duplicate ids',()=>{
 const a=m('a',[h('2026-01-01','정답'),h('2026-01-01','헷갈림'),h('2026-01-02','헷갈림'),h('2026-01-03','정답','practice-v80'),h('2026-02-30','정답'),h('2026-01-04','오답')]);
 assert.deepEqual(api.collect([a,m('s',[h('2026-01-01','정답')],{sample:true}),m('b',[h('2026-01-01','정답')],{subsubject:''})],'2026-03-01').map(x=>[x.id,x.day,x.y]),[['a','2026-01-04',0]]);
 assert.equal(api.collect([a,a],'2026-03-01').length,0);
 assert.equal(api.evaluate([a],'2026-03-01').metrics.n,0);
});
test('subject and unit both identify proxy and other units cannot train it',()=>{
 const r=api.evaluate([...data,m('z',[h('2026-01-01','오답'),h('2026-01-02','오답')],{subject:'기업법'})],'2026-01-02');
 assert.equal(r.units.length,2);assert.equal(r.metrics.n,3);
});
