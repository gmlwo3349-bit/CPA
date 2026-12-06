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
