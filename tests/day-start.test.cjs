'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../assets/final-note.js');
const day='2026-12-31',prior='2026-12-30',today='2027-01-01';
const h=(result='오답',schedule='v72',date=day)=>({date,schedule,result});
const m=(id,extra={})=>({id,subject:'기업법',statement:'지문 '+id,actualJudgment:'X',...extra});
test('yesterday merges new and wrong once, including corrected practice, retry and legacy closing',()=>{
 const data=[
  m('both',{createdAt:day,reviewHistory:[h(),h('정답')]}),
  m('practice',{reviewHistory:[{...h('정답','practice-v80'),wrongAttempts:1}]}),
  m('retry',{camoReviewClosingV1:{[day]:{first:{day,result:'헷갈림'},retry:{day,result:'오답'}}}}),
  m('old',{camoClosing:{first:{day,result:'오답'},retry:{day,result:'정답'}}}),
  m('new',{createdAt:day}),m('legacy',{reviewHistory:[h('오답','legacy')]}),
  m('new',{createdAt:day}),m('other',{createdAt:prior,reviewHistory:[h('헷갈림'),h('오답','v72',today)]}),
  m('sample',{sample:true,createdAt:day}),m('future',{createdAt:today}),
  m('wrongday',{camoReviewClosingV1:{[day]:{first:{day:prior,result:'오답'}}}}),
  m('correct',{reviewHistory:[h('정답')],lastResult:'오답'}),m('empty',{statement:' ',createdAt:day})
 ];
 const snap=JSON.stringify(data),rows=F.morning(data,day);
 assert.deepEqual(rows.map(r=>r.id).sort(),['both','legacy','new','old','practice','retry']);
 assert.equal(rows.filter(r=>r.wrong).length,5);assert.equal(rows.filter(r=>r.fresh).length,2);
 assert.ok(rows.find(r=>r.id==='both').fresh&&rows.find(r=>r.id==='both').wrong);
 assert.equal(JSON.stringify(data),snap);
});
test('registration respects tracker calendar fields before local timestamp fallback',()=>{
 const date=new Date(2026,11,31,0,5).toISOString();
 const filtered=F.morning([m(1,{createdAt:prior,camoRegisteredAt:date}),m(2,{camoRegisteredAt:date}),
 m(3,{createdAt:date}),m(4,{createdAt:'2026-12-31x'}),m(5,{createdAt:day,sample:'예'})],day);
 assert.deepEqual(filtered.map(r=>r.id),['2','3']);
});
