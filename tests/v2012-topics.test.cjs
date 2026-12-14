'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx=vm.createContext({window:{CPA_CAMO:require('../assets/camo-v1.js')},document:{getElementById:()=>null}});
vm.runInContext(read('assets/v1289-evidence-core.js'),ctx);
vm.runInContext(read('index.html').match(/const v35TopicParts=[\s\S]*?window.cpaV35TopicParts=v35TopicParts;/)[0],ctx);
vm.runInContext(read('assets/v2012-topics.js'),ctx);
const day=i=>'2026-12-'+String(i).padStart(2,'0');
const at=(i,h)=>new Date(2026,11,i,h).toISOString();
const event=(i,c,schedule='v72')=>({date:day(i),schedule,result:{C:'정답',W:'오답',U:'헷갈림'}[c]});
const item=(id,seq)=>({id,subject:'세법',subsubject:'소득세',chapter:'공제',createdAt:day(1),
 reviewHistory:[...seq].map((c,i)=>event(i+1,c))});
const run=items=>ctx.window.CPA_TOPIC_ANALYSIS.analyze(items,day(30));
const topic=(...seq)=>run(seq.map((s,i)=>item(i,s))).topics[0];
test('equal question weights, separate W/U transitions and fixed sensitivity',()=>{
 const t=topic('WUWUWUWUWUWUWUWUWUWUWUWUWUWUWU','WC','WC');
 assert.equal(t.metrics.persistent.n,31);
 assert.equal(t.metrics.persistent.rate,100/3);
 assert.equal(t.metrics.unstable.rate,100);
 const p=topic('WWWCC','WWWCC','WWWCC').metrics.persistent;
 assert.deepEqual([...p.flags],[true,true,false]);
 assert.equal(p.rate,100*2/3);
});
test('eligibility is specific to each denominator',()=>{
 assert.equal(topic('WC','W','C').ready,false);
 assert.equal(topic('WC','WC','U').ready,true);
 assert.equal(topic('WC','WC','U').metrics.persistent.rate,null);
 assert.equal(topic('WWWWWW','WWWWWW').metrics.persistent.rate,null);
 assert.equal(topic('WWW','WWW','WW').metrics.persistent.rate,100);
 assert.equal(topic('WWW','WWW','WW').metrics.forgot.rate,null);
});
test('recovery requires two observed successors, failures and pending are distinct',()=>{
 const t=topic('WCCUWC','WCCUWC','WCCUWC');
 assert.equal(t.pending,3);assert.equal(t.metrics.recovered.n,6);
 assert.equal(t.metrics.recovered.rate,50);
 assert.equal(t.metrics.forgot.rate,50);
});
test('spacing is measured between consecutive reviews on calendar dates',()=>{
 const rows=[1,2,3].map(id=>({...item(id,''),reviewHistory:[1,3,6,13,21,29].map(i=>event(i,'C'))}));
 const m=run(rows).topics[0].metrics;
 assert.equal(m.short.n,3);assert.equal(m.medium.n,6);assert.equal(m.long.n,6);
 assert.equal(m.long.rate,0);
});
test('same-day order uses timestamps; missing or tied times break transitions',()=>{
 const a=item(1,'CCC'),h=a.reviewHistory;
 h[1].at=at(2,12);h.push({...event(2,'W','legacy'),at:at(2,10)});
 assert.equal(run([a]).topics[0].metrics.persistent.n,1);
 h[3].at=at(2,12);
 assert.equal(run([a]).topics[0].metrics.unstable.n,0);
 delete h[3].at;assert.equal(run([a]).skipped.ambiguous,1);
});
test('today included, prior day outside window and future records cannot affect history',()=>{
 const a=item('id','C');
 a.reviewHistory.push(event(30,'U'));a.createdAt='2026-11-29';
 const base=run([a]);
 a.reviewHistory.push({...event(1,'W'),date:'2026-11-30'},event(31,'W'));
 const later={...a,camoRegisteredAt:at(31,9)};
 assert.deepEqual(run([a,later,{...a,createdAt:day(31)}]),base);
 assert.equal(base.topics[0].metrics.forgot.n,1);
});
test('exclude duplicates, invalid or absent registration, samples and unconfirmed schedules without writes',()=>{
 const a=item('a','CC');
 a.reviewHistory.push(event(3,'W','practice-v80'),event(4,'W','closing'),event(5,'W','supplement'),event(6,'W',null));
 a.camoReviewClosingV1={};
 const input=[a,item(1,'C'),item('1','C'),{...a,id:'b',createdAt:null},
  {...a,id:'c',createdAt:'2026-11-31'},{...a,sample:true},{...a,id:''}];
 const before=JSON.stringify(input),r=run(input);
 assert.equal(r.topics[0].responses,2);assert.equal(r.skipped.duplicate,2);
 assert.equal(r.skipped.registration,2);assert.equal(r.skipped.id,1);assert.equal(r.skipped.unknown,3);
 assert.equal(JSON.stringify(input),before);
});
