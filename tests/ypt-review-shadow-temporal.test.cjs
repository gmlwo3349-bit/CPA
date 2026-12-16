'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/v127-shadow.js'),'utf8');
const window={};vm.runInNewContext(source,{window,document:{getElementById:()=>null},isoToday:()=> '2026-12-06'});
const api=window.CPA_V127_SHADOW;
const row=(date,result='정답',schedule='regular')=>({date,result,schedule});
const count=x=>x.high+x.low+x.medium;
test('Future records cannot alter present risk',()=>{
 const a=[row('2026-11-01','오답')],b=[...a,row('2026-12-07','정답')];
 assert.deepEqual(api.risk({},a,'2026-12-06'),api.risk({},b,'2026-12-06'));
});
test('Additional practice does not alter shadow regular history',()=>{
 const a=[row('2026-11-01','오답')];
 assert.deepEqual(api.risk({},a,'2026-12-06'),api.risk({},[...a,row('2026-12-04','정답','practice-v80')],'2026-12-06'));
});
test('Ambiguous same-day outcomes are excluded from historical evaluation',()=>{
 const h=[row('2026-11-01'),row('2026-11-02'),row('2026-11-03','오답'),row('2026-11-03'),row('2026-11-04')];
 const x=api.walkForward([{reviewHistory:h}]);assert.equal(x.ambiguousDays,1);assert.equal(count(x),1);
});
test('Retrospective evaluation does not use present importance',()=>{
 const h=[row('2026-11-01'),row('2026-11-02'),row('2026-11-20','오답')];
 assert.deepEqual(api.walkForward([{importance:'상',reviewHistory:h}]),api.walkForward([{importance:'하',reviewHistory:h}]));
});
test('Future, sample and additional-practice outcomes excluded from historical denominator',()=>{
 const h=[row('2026-11-01'),row('2026-11-02'),row('2026-11-03'),row('2026-12-07','오답'),row('2026-11-04','오답','practice-v80')];
 assert.equal(count(api.walkForward([{reviewHistory:h},{sample:true,reviewHistory:h}])),1);
});
test('Read-only evaluation preserves input records even when dates are out of order',()=>{
 const h=[row('2026-11-03'),row('2026-11-01'),row('2026-11-02')],m={id:'fixture',importance:'상',reviewHistory:h,nextReview:'2026-12-10',memoryPlan:{recovery:false}};
 const before=JSON.stringify(m);api.risk(m,h,'2026-12-06');api.walkForward([m]);assert.equal(JSON.stringify(m),before);
});


test('AUC gives full credit for correct ordering and half credit for ties',()=>{
 const obs=[{score:3,fail:true},{score:2,fail:true},{score:2,fail:false},{score:1,fail:false}];
 assert.equal(api.rankAuc(obs,'score'),.875);
 assert.equal(api.rankAuc([{score:1,fail:true},{score:1,fail:false}],'score'),.5);
 assert.equal(api.rankAuc([{score:1,fail:true},{score:2,fail:false}],'score'),0);
 assert.equal(api.rankAuc([{score:1,fail:true}],'score'),null);
});
test('Historical proxy uses only prior regular-review features',()=>{
 const h=[row('2026-11-01','오답'),row('2026-12-04','오답'),row('2026-12-05','헷갈림')];
 const score=api.baselineProxy(h,'2026-12-06');
 assert.equal(score,47);
 assert.equal(api.baselineProxy([...h,row('2026-12-07','오답'),row('2026-12-06','오답','practice-v80')],'2026-12-06'),score);
});
function cohort(n){
 return Array.from({length:n},(_,i)=>({id:'q'+i,importance:'상',nextReview:'2026-12-01',memoryPlan:{recovery:true},reviewHistory:[
  row('2026-11-01',i%2?'오답':'정답'),row('2026-11-02',i%2?'오답':'정답'),row('2026-11-20',i%2?'오답':'정답'),row('2026-11-21',i%2?'오답':'정답')
 ]}));
}
test('Small cohorts do not display a model performance metric',()=>{
 const x=api.compareHistory(cohort(10));
 assert.equal(x.n,20);assert.equal(x.questions,10);assert.equal(x.ready,false);assert.equal(x.proxyAuc,null);assert.equal(x.shadowAuc,null);
});
test('Paired comparison uses identical observations and displays metrics only at the reporting threshold',()=>{
 const s=cohort(50),before=JSON.stringify(s),x=api.compareHistory(s);
 assert.equal(x.n,100);assert.equal(x.questions,50);assert.equal(x.positive,50);assert.equal(x.negative,50);assert.equal(x.ready,true);
 assert.equal(x.proxyAuc,1);assert.equal(x.shadowAuc,1);
 assert.equal(JSON.stringify(s),before);
});
test('Missing IDs, duplicate IDs, future rows, and sample questions cannot inflate comparison count',()=>{
 const s=cohort(50);
 s.push({...s[0]},{reviewHistory:s[1].reviewHistory},{id:'sample',sample:true,reviewHistory:s[1].reviewHistory});
 s[1].reviewHistory.push(row('2026-12-07','오답'));
 const x=api.compareHistory(s);
 assert.equal(x.questions,49);assert.equal(x.n,98);assert.equal(x.ready,false);
});
test('One-class cohorts with many observations still suppress AUC',()=>{
 const s=cohort(50).map(x=>({...x,reviewHistory:x.reviewHistory.map(h=>({...h,result:'정답'}))}));
 const x=api.compareHistory(s);assert.equal(x.n,100);assert.equal(x.positive,0);assert.equal(x.ready,false);
});
test('Historical comparison ignores present importance, due date and recovery fields',()=>{
 const s=cohort(50),x=api.compareHistory(s);
 const other=s.map(m=>({...m,importance:'하',nextReview:'2027-01-10',memoryPlan:{recovery:false}}));
 assert.deepEqual(api.compareHistory(other),x);
});


test('Explanation components sum exactly to importance-neutral risk score',()=>{
 const h=[row('2026-11-01','오답'),row('2026-11-02','헷갈림'),row('2026-11-03','오답')];
 const x=api.risk({importance:'상'},h,'2026-12-01');
 assert.equal(x.points,76);
 assert.equal(Object.values(x.components).reduce((a,b)=>a+b,0),x.points);
 assert.match(api.riskExplanation(x),/최근 오답 \+16점/);
 assert.equal(x.components.importance,0);
 assert.doesNotMatch(api.riskExplanation(x),/중요도/);
 for(const importance of ['상','중','하','',undefined])assert.deepEqual(api.risk({importance},h,'2026-12-01'),x);
});
test('Zero score has no invented reason and unseen question has explicit novelty',()=>{
 const x=api.risk({},[row('2026-12-05')],'2026-12-06');
 assert.equal(x.points,0);assert.equal(api.riskExplanation(x),'가산점 없음');
 const fresh=api.risk({},[],'2026-12-06');assert.match(api.riskExplanation(fresh),/정규 이력 없음 \+14점/);
});
test('Subject balance compares equal top-K on the same candidate pool, preserving aliases',()=>{
 const a={id:'a',subject:'일반경영'},b={id:'b',subject:'경영학'},c={id:'c',subject:'상법'},d={id:'d',subject:'세법'};
 const x=api.subjectBalance([a,b,c,d],[c,d,a,b],2);
 assert.equal(x.k,2);assert.equal(x.eligible,4);
 const m=x.subjects.find(v=>v.subject==='경영학');
 assert.equal(m.eligible,2);assert.equal(m.baselinePct,100);assert.equal(m.shadowPct,0);assert.equal(m.delta,-100);
 assert.equal(x.subjects.find(v=>v.subject==='기업법').shadowPct,50);
 assert.equal(x.subjects.reduce((n,v)=>n+v.shadow,0),2);
 assert.equal(x.subjects.reduce((n,v)=>n+v.baseline,0),2);
});
test('Unknown and duplicate IDs cannot inflate the alternative ranking',()=>{
 const a={id:'a',subject:'세법'},b={id:'b',subject:'경제원론'};
 const x=api.subjectBalance([a,a,b,{id:'s',sample:true}],[a,a,{id:'external'},b],20);
 assert.equal(x.k,2);assert.equal(x.eligible,2);assert.equal(x.subjects.length,2);
 assert.equal(x.subjects.find(v=>v.subject==='경제학').shadow,1);
});
test('Empty or shorter ranking does not fabricate assignments',()=>{
 const a={id:'a',subject:'세법'},b={id:'b',subject:'감사'};
 assert.equal(api.subjectBalance([a,b],[],20).k,0);
 const x=api.subjectBalance([a,b],[b],20);assert.equal(x.k,1);assert.equal(x.subjects.find(v=>v.subject==='감사').shadow,1);
});
test('Distribution and explanation are read-only',()=>{
 const s=cohort(50),before=JSON.stringify(s);
 api.subjectBalance(s,s.slice().reverse(),20);
 api.riskExplanation(api.risk(s[0],s[0].reviewHistory,'2026-12-06'));
 assert.equal(JSON.stringify(s),before);
});


const today='2026-12-06';
const question=(id,attrs={})=>({id,subject:'세법',nextReview:'2026-12-05',reviewHistory:[],...attrs});
const qids=x=>Array.from(x.selected,m=>m.id);
test('Mandatory preview prioritizes all due candidates before supplement',()=>{
 const due=[question('a'),question('b',{lastResult:'오답'})],extra=[question('c',{importance:'상'})];
 const x=api.previewQueue(due,extra,3,today);
 assert.deepEqual(qids(x),['b','a','c']);assert.equal(x.regular,2);assert.equal(x.supplement,1);assert.equal(x.shortage,0);
});
test('Due candidates fill limited slots without displacing them with high-risk supplements',()=>{
 const x=api.previewQueue([question('a'),question('b')],[question('c',{importance:'상'})],1,today);
 assert.equal(x.regular,1);assert.equal(x.supplement,0);assert.equal(x.newUnique,1);
});
test('Already-counted eligible regular review consumes no new unique slot',()=>{
 const due=[question('a',{reviewHistory:[row(today)]}),question('b')];
 const x=api.previewQueue(due,[question('c')],1,today);
 assert.equal(x.regular,2);assert.equal(x.alreadyCounted,1);assert.equal(x.newUnique,1);assert.equal(x.supplement,0);
 const zero=api.previewQueue(due,[],0,today);assert.deepEqual(qids(zero),['a']);assert.equal(zero.newUnique,0);
});
test('Supplements preserve longest-unseen priority before risk ties',()=>{
 const old=question('old',{reviewHistory:[row('2026-11-01','정답')]}),recent=question('recent',{importance:'상',reviewHistory:[row('2026-12-01','오답')]});
 assert.deepEqual(qids(api.previewQueue([], [recent,old],1,today)),['old']);
});
test('Duplicate IDs, sample rows and same-day supplements cannot enter the preview',()=>{
 const a=question('a'),b=question('b',{reviewHistory:[row(today,'정답','practice-v80')]});
 const x=api.previewQueue([a,a,question('sample',{sample:true})],[a,b,question('c'),question('')],5,today);
 assert.deepEqual(qids(x),['a','c']);assert.equal(x.shortage,3);assert.equal(x.eligibleSupplement,1);
});
test('Preview has a maximum of 200 new unique questions',()=>{
 const due=Array.from({length:205},(_,i)=>question('q'+i));
 const x=api.previewQueue(due,[],999,today);
 assert.equal(x.budget,200);assert.equal(x.selected.length,200);assert.equal(x.newUnique,200);
});
test('Preview order is deterministic and input records are unchanged',()=>{
 const due=[question('z'),question('a')],extra=[question('c'),question('b')],before=JSON.stringify({due,extra});
 const x=api.previewQueue(due,extra,4,today);
 assert.deepEqual(qids(x),qids(api.previewQueue(due.slice().reverse(),extra.slice().reverse(),4,today)));
 assert.equal(JSON.stringify({due,extra}),before);
});
test('Empty preview reports shortfall and never manufactures candidates',()=>{
 const x=api.previewQueue([],[],200,today);
 assert.equal(x.selected.length,0);assert.equal(x.shortage,200);assert.equal(x.newUnique,0);
});

test('CAMO preview caps new unique budget at 250 from Dec 9',()=>{
 const due=Array.from({length:260},(_,i)=>question('camo-'+i));const x=api.previewQueue(due,[],999,'2026-12-09');assert.equal(x.budget,250);assert.equal(x.selected.length,250);assert.equal(x.newUnique,250);
});

// Keep the research-only calibration tests within the existing review CI entry point.
require('./camo-calibration.test.cjs');

require('./camo-uncertainty.test.cjs');

// Research-only contrast preview regression.
require('./camo-contrast.test.cjs');

// Research-only explanation preview regression.
require('./camo-explanation.test.cjs');

// Research-only exam optimization preview regression.
require('./camo-exam-optimization.test.cjs');

require('./camo-subject-balance.test.cjs');
