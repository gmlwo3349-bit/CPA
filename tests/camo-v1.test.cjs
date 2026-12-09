'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const api=require('../assets/camo-v1.js');
const day='2026-12-10',time=(d,h,m=0)=>new Date(2026,11,d,h,m);
const q=(id,at=time(10,7),more={})=>({id,createdAt:api.localDay(at),camoRegisteredAt:at.toISOString(),subject:'세법',actualJudgment:'O',reviewHistory:[],reviewCount:0,nextReview:'2026-12-11',memoryPlan:{kind:'spaced5-v72',active:true},...more});
const wrong=(id,more={})=>q(id,time(1,7),{reviewHistory:[{date:day,result:'오답',schedule:'v72'}],...more});
const plan=(items,now)=>api.plan(items,now,x=>x.actualJudgment);
const attempt=(m,now,choice,kind='first')=>api.makeAttempt(m,now,choice,m.actualJudgment,kind);
const store=(m,a,d=day)=>{m.camoReviewClosingV1={...(m.camoReviewClosingV1||{}),[d]:a}};
test('today actual wrongs enter closing immediately regardless of registration date or hour',()=>{
 const m=wrong('a'),newOnly=q('new'),correct=q('correct',time(10,7),{reviewHistory:[{date:day,result:'정답',schedule:'v72'}]}),unsure=q('unsure',time(10,7),{reviewHistory:[{date:day,result:'헷갈림',schedule:'v72'}]});
 assert.deepEqual(plan([m,newOnly,correct,unsure],time(10,8)).queue.map(x=>x.id).sort(),['a','unsure']);
 assert.equal(plan([m],time(11,8)).queue.length,0);
});
test('wrong practice attempts survive a later correct compact row; legacy wrongs included, duplicate IDs deduped',()=>{
 const p=q('p',time(1,7),{reviewHistory:[{date:day,result:'정답',schedule:'practice-v80',wrongAttempts:1}]}),l=q('l',time(1,7),{reviewHistory:[{date:day,result:'오답',schedule:'legacy'}]}),old=wrong('old',{reviewHistory:[{date:'2026-12-09',result:'오답',schedule:'v72'}]});
 assert.deepEqual(plan([p,p,l,old],time(10,9)).queue.map(x=>x.id).sort(),['l','p']);
});
test('uncertain practice count survives later correct and weak outcomes dedupe across schedules',()=>{
 const p=q('p',time(1,7),{reviewHistory:[{date:day,result:'정답',schedule:'practice-v80',unsureAttempts:1}]}),both=wrong('both',{reviewHistory:[{date:day,result:'오답',schedule:'v72'},{date:day,result:'헷갈림',schedule:'practice-v80',unsureAttempts:1}]}),old=wrong('old',{reviewHistory:[{date:'2026-12-09',result:'헷갈림',schedule:'v72'}]});
 const r=plan([p,both,old],time(10,8));assert.equal(r.weakToday,2);assert.deepEqual(r.queue.map(x=>x.id).sort(),['both','p']);
});
test('sample and unverified questions excluded; old registration closing never blocks new daily round',()=>{
 const a=wrong('a',{camoClosing:{first:{day:'2026-12-10',at:time(10,7).toISOString(),result:'정답',choice:'O'}}}),sample=wrong('sample',{sample:true}),blocked=wrong('no-answer',{actualJudgment:''});
 const p=plan([a,sample,blocked],time(10,8));assert.equal(p.queue.length,1);assert.equal(p.blocked,1);assert.equal(p.weakToday,2);
});
test('first grades OX, unsure distinct, no mutation and no attempt for correct-only item',()=>{
 const m=wrong('a'),before=JSON.stringify(m);
 assert.equal(attempt(m,time(10,8),'O').first.result,'정답');assert.equal(attempt(m,time(10,8),'X').first.result,'오답');assert.equal(attempt(m,time(10,8),'?').first.result,'헷갈림');assert.equal(attempt(q('new'),time(10,8),'O'),null);assert.equal(JSON.stringify(m),before);
});
test('once per day, retry after ten minutes, later day wrong gets independent first',()=>{
 const m=wrong('a');store(m,attempt(m,time(10,8),'X'));
 assert.equal(attempt(m,time(10,8,1),'O'),null);assert.equal(attempt(m,time(10,8,9),'O','retry'),null);
 const next=attempt(m,time(10,8,10),'O','retry');assert.equal(next.first.result,'오답');assert.equal(next.retry.result,'정답');store(m,next);
 assert.equal(attempt(m,time(10,8,20),'O','retry'),null);assert.equal(plan([m],time(10,8,20)).wrong,1);
 m.reviewHistory.push({date:'2026-12-11',result:'오답',schedule:'v72'});const later=attempt(m,time(11,8),'O');assert.equal(later.first.day,'2026-12-11');store(m,later,'2026-12-11');assert.equal(m.camoReviewClosingV1[day].first.result,'오답');
});
test('correct first excludes optional retry; same-day deterministic subject interleaving',()=>{
 const m=wrong('a');store(m,attempt(m,time(10,8),'O'));assert.equal(plan([m],time(10,8,20)).retry.length,0);
 const items=[wrong('a'),wrong('b'),wrong('c',{subject:'기업법'}),wrong('d',{subject:'기업법'})],before=JSON.stringify(items);
 const a=plan(items,time(10,8)).queue,b=plan(items.slice().reverse(),time(10,8)).queue;assert.deepEqual(a.map(x=>x.id),b.map(x=>x.id));assert.notEqual(a[0].subject,a[1].subject);assert.equal(new Set(a.map(x=>x.id)).size,4);assert.equal(JSON.stringify(items),before);
});
test('closing stage requires completed daily target and empty actual queue, not a filtered/extra list',()=>{
 const x={enabled:true,filter:'due',subject:'',focus:false,extra:false,remaining:0,queued:0};assert.equal(api.closingStage(x),true);
 for(const patch of [{remaining:1},{queued:1},{subject:'세법'},{filter:'all'},{extra:true},{focus:true}])assert.equal(api.closingStage({...x,...patch}),false);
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
 assert.deepEqual(api.events(m,'2026-12-09'),[{day:'2026-12-01',g:3,y:1},{day:'2026-12-04',g:1,y:0}]);
});
test('memory comparison evaluates only subsequent outcomes, without mutation or empty-sample probability',()=>{
 const m=q('a',time(9,17),{reviewHistory:[{date:'2026-12-01',result:'정답'},{date:'2026-12-03',result:'오답'},{date:'2026-12-05',result:'정답'},{date:'2026-12-10',result:'정답'}]});
 const before=JSON.stringify(m),x=api.evaluate([m],'2026-12-09');assert.equal(x.n,2);assert.equal(x.success,1);assert.ok(x.brier>=0&&x.brier<=1&&Number.isFinite(x.logLoss));assert.equal(JSON.stringify(m),before);assert.equal(api.evaluate([],day).brier,null);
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
 const m=q('new');m.camoReviewClosingV1={[day]:{first:{day,at:time(10,8).toISOString(),choice:'O',result:'정답'}}};items.push(m);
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
