'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const api=require('../assets/camo-v1.js');
const day='2026-12-09',time=(d,h,m=0)=>new Date(2026,11,d,h,m);
const q=(id,at=time(9,17),more={})=>({id,createdAt:api.localDay(at),camoRegisteredAt:at.toISOString(),subject:'세법',actualJudgment:'O',reviewHistory:[],reviewCount:0,nextReview:'2026-12-10',memoryPlan:{kind:'spaced5-v72',active:true},...more});
const plan=(items,now)=>api.plan(items,now,x=>x.actualJudgment);
const attempt=(m,now,choice,kind='first')=>api.makeAttempt(m,now,choice,m.actualJudgment,kind);
test('closing requires 21:00 local and at least one hour since registration',()=>{
 const m=q('a'),late=q('b',time(9,20,45));
 assert.equal(plan([m],time(9,20,59)).queue.length,0);
 assert.deepEqual(plan([m,late],time(9,21)).queue.map(x=>x.id),['a']);
 assert.equal(plan([late],time(9,21,45)).queue.length,1);
});
test('late and date-only records carry to next day without inventing registration time',()=>{
 const late=q('late',time(9,23,45)),unknown=q('unknown',time(9,10),{camoRegisteredAt:undefined});
 assert.equal(plan([late,unknown],time(9,23,59)).waiting,2);
 assert.deepEqual(plan([late,unknown],time(10,6)).queue.map(x=>x.id).sort(),['late','unknown']);
 assert.equal(plan([late,unknown],time(11,21)).queue.length,0);
});
test('old, future, sample, duplicate and unverified questions do not enter closing queue',()=>{
 const a=q('a'),items=[a,a,q('old',time(8,17)),q('future',time(10,17)),q('sample',time(9,17),{sample:true}),q('no-answer',time(9,17),{actualJudgment:''})];
 const p=plan(items,time(9,21));assert.equal(p.queue.length,1);assert.equal(p.blocked,1);
});
test('first attempt grades the selected answer, unsure is distinct, and the original record is not modified',()=>{
 const m=q('a'),before=JSON.stringify(m);
 assert.equal(attempt(m,time(9,21),'O').first.result,'정답');
 assert.equal(attempt(m,time(9,21),'X').first.result,'오답');
 assert.equal(attempt(m,time(9,21),'?').first.result,'헷갈림');
 assert.equal(attempt(m,time(9,20),'O'),null);
 assert.equal(JSON.stringify(m),before);
});
test('first result cannot be overwritten; failed/uncertain retrieval can retry once after ten minutes',()=>{
 const m=q('a');m.camoClosing=attempt(m,time(9,21),'X');
 assert.equal(attempt(m,time(9,21,1),'O'),null);
 assert.equal(attempt(m,time(9,21,9),'O','retry'),null);
 const next=attempt(m,time(9,21,10),'O','retry');assert.equal(next.first.result,'오답');assert.equal(next.retry.result,'정답');
 m.camoClosing=next;assert.equal(attempt(m,time(9,21,20),'O','retry'),null);
 assert.equal(plan([m],time(9,21,20)).wrong,1);assert.equal(plan([m],time(9,21,20)).completed,1);
});
test('correct first attempt does not enter optional retry',()=>{
 const m=q('a');m.camoClosing=attempt(m,time(9,21),'O');
 assert.equal(plan([m],time(9,21,20)).retry.length,0);
 assert.equal(plan([m],time(10,21)).carry,0);
});
test('same-day deterministic subject interleaving never duplicates IDs or mutates source',()=>{
 const items=[q('a'),q('b'),q('c',time(9,17),{subject:'기업법'}),q('d',time(9,17),{subject:'기업법'})];
 const before=JSON.stringify(items),a=plan(items,time(9,21)).queue,b=plan(items.slice().reverse(),time(9,21)).queue;
 assert.deepEqual(a.map(x=>x.id),b.map(x=>x.id));
 assert.notEqual(a[0].subject,a[1].subject);assert.equal(new Set(a.map(x=>x.id)).size,4);
 assert.equal(JSON.stringify(items),before);
});
test('FSRS reference forgetting curve is monotonic and 90% at stability',()=>{
 assert.equal(api.curve(0,10),1);assert.ok(Math.abs(api.curve(10,10)-.9)<1e-12);assert.ok(api.curve(30,10)<api.curve(10,10));assert.ok(api.curve(10,20)>api.curve(10,10));
});
test('distinct-day regular observations exclude practice, invalid dates, future, and ambiguous days',()=>{
 const m=q('a',time(9,17),{reviewHistory:[
 {date:'2026-12-01',result:'정답',schedule:'v72'},
 {date:'2026-12-02',result:'정답',schedule:'practice-v80'},
 {date:'2026-12-03',result:'정답',schedule:'v72'},{date:'2026-12-03',result:'오답',schedule:'v72'},
 {date:'2026-12-04',result:'헷갈림',schedule:'v72'},
 {date:'2026-12-10',result:'정답',schedule:'v72'},{date:'2026-02-30',result:'오답',schedule:'v72'}]});
 assert.deepEqual(api.events(m,day),[{day:'2026-12-01',g:3,y:1},{day:'2026-12-04',g:1,y:0}]);
});
test('memory comparison evaluates only subsequent outcomes, without mutation or empty-sample probability',()=>{
 const m=q('a',time(9,17),{reviewHistory:[{date:'2026-12-01',result:'정답'},{date:'2026-12-03',result:'오답'},{date:'2026-12-05',result:'정답'},{date:'2026-12-10',result:'정답'}]});
 const before=JSON.stringify(m),x=api.evaluate([m],day);assert.equal(x.n,2);assert.equal(x.success,1);assert.ok(x.brier>=0&&x.brier<=1&&Number.isFinite(x.logLoss));assert.equal(JSON.stringify(m),before);assert.equal(api.evaluate([],day).brier,null);
});
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=html.indexOf("const CPA_V125_START="),end=html.indexOf('function v125LastSeen',start);
const quotaSource=html.slice(start,end);
function quota(items,today=day){
 const state={mistakes:items,reviewDailyTarget:175};
 return vm.runInNewContext(quotaSource+'\n({stats:v125DailyStats,target:v82Target})',{state,isoToday:()=>today});
}
test('250 target applies from Dec 9 only; previous policy remains 200',()=>{
 const a=quota([]);assert.equal(a.target(),250);assert.equal(a.target('2026-12-08'),200);
 assert.equal(a.stats('2026-12-08').mandatoryRemaining,200);assert.equal(a.stats().mandatoryRemaining,250);
});
test('closing records are not counted in mandatory unique work or regular review count',()=>{
 const items=Array.from({length:249},(_,i)=>q('q'+i,time(9,17),{reviewHistory:[{date:day,schedule:'practice-v80'}]}));
 const m=q('new');m.camoClosing=attempt(m,time(9,21),'O');items.push(m);
 const x=quota(items).stats();assert.equal(x.uniqueDone,249);assert.equal(x.mandatoryRemaining,1);assert.equal(x.regularDone,0);assert.equal(x.extraUniqueDone,0);
 m.reviewHistory.push({date:day,schedule:'v72',result:'정답'});const y=quota(items).stats();
 assert.equal(y.uniqueDone,250);assert.equal(y.mandatoryRemaining,0);assert.equal(y.regularDone,1);
});
test('250 quota counts unique regular and supplemental IDs only; repeated attempts excluded',()=>{
 const items=Array.from({length:251},(_,i)=>q('q'+i,time(9,17),{reviewHistory:[{date:day,schedule:'practice-v80',attempts:3}]}));
 const x=quota(items).stats();assert.equal(x.target,250);assert.equal(x.uniqueDone,251);assert.equal(x.mandatoryDone,250);assert.equal(x.extraUniqueDone,1);assert.equal(x.repeatAttempts,502);
});

test('exam projection compares equal future no-review assumptions, excludes same-day observations and leaves inputs unchanged',()=>{
 const m=q('model',time(9,17),{reviewHistory:[{date:'2026-12-01',result:'정답'},{date:'2026-12-05',result:'정답'}]});
 const today=q('today',time(9,17),{reviewHistory:[{date:day,result:'정답'}]});
 const before=JSON.stringify([m,today]),x=api.examProjection([m,today],day,'2027-02-28');assert.equal(x.length,1);assert.equal(x[0].id,'model');assert.ok(x[0].without>=0&&x[0].withReview<=1);assert.equal(x[0].delta,x[0].withReview-x[0].without);assert.deepEqual(api.examProjection([m],day,'2026-12-08'),[]);assert.equal(JSON.stringify([m,today]),before);
});
