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
