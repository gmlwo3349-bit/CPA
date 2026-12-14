'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const allocator=require('../assets/v2013-allocator.js');
const reviewCost=require('../assets/camo-review-cost.js');

const ctx=vm.createContext({window:{CPA_CAMO:require('../assets/camo-v1.js')},document:{getElementById:()=>null}});
vm.runInContext(read('assets/v1289-evidence-core.js'),ctx);
vm.runInContext(read('index.html').match(/const v35TopicParts=[\s\S]*?window.cpaV35TopicParts=v35TopicParts;/)[0],ctx);
vm.runInContext(read('assets/v2012-topics.js'),ctx);

const deps={
 evidence:ctx.window.CPA_D_EVIDENCE,
 topics:ctx.window.CPA_TOPIC_ANALYSIS,
 reviewCost
};

const addDays=(base,delta)=>new Date(Date.parse(base+'T00:00:00Z')+delta*86400000).toISOString().slice(0,10);
const AS_OF='2026-12-14';

function makeTiming(decisionMs,reviewMs){
 return {version:1,decisionMs,reviewMs,totalMs:decisionMs+reviewMs};
}

function makeFullSyntheticState({
 scoreBase={'회계학':110,'세법개론':70,'기업법':75,'경제원론':50,'경영학':60},
 kind='기출',
 actual7Scale=1,
 includeTodayDone=248,
 topicCountPerSubject=3,
 extraInvalidTopics=0
}={}){
 const plan={'경영학':4,'재무관리':4,'경제학':10,'재무회계':12,'정부회계':2,'원가관리회계':6,'상법':10,'세법':12};
 const examTargets={'경영학':75,'경제원론':60,'기업법':90,'세법개론':80,'회계학':135};

 const logs=[];
 const yptDaily=[];
 for(let k=16;k>=1;k--){
  const d=addDays(AS_OF,-k);
  const scale=k<=7?actual7Scale:1;
  let daySec=0;
  for(const [sub,wkH] of Object.entries(plan)){
   const mins=Math.round((wkH/7)*60*scale);
   logs.push({date:d,subject:sub,minutes:mins});
   daySec+=mins*60;
  }
  yptDaily.push({date:d,seconds:daySec});
 }
 yptDaily.push({date:AS_OF,seconds:7200});
 logs.push({date:AS_OF,subject:'세법',minutes:90});

 const scores=[];
 const caps=allocator.CAPS;
 for(const sub of allocator.SUBJECTS){
  for(let i=0;i<9;i++){
   const d=addDays(AS_OF,-(50-i*5));
   const sc=Math.min(caps[sub],Math.max(0,scoreBase[sub]+(i%2===0?2:-2)));
   scores.push({date:d,subject:sub,kind,examRound:'R'+(i+1),score:sc,max:caps[sub]});
  }
 }

 const mistakes=[];
 const studySubForExam={'회계학':'재무회계','세법개론':'세법','기업법':'상법','경제원론':'경제학','경영학':'경영학'};
 const seq=['정답','오답','정답','정답','오답','정답','정답','오답','헷갈림','정답','정답'];
 let seqId=1;

 for(const examSub of allocator.SUBJECTS){
  const sSub=studySubForExam[examSub];
  for(let t=1;t<=topicCountPerSubject;t++){
   for(let j=1;j<=3;j++){
    const id='T-'+examSub+'-'+t+'-'+j;
    const hist=seq.map((res,idx)=>({
     date:addDays(AS_OF,-(20-idx)),
     schedule:'v72',result:res,oxChoice:'O',
     camoTimingV1:makeTiming(30000,30000)
    }));
    mistakes.push({
     id,subject:sSub,subsubject:'단원'+t,chapter:'세부'+t,
     createdAt:addDays(AS_OF,-25),lastReview:addDays(AS_OF,-10),nextReview:addDays(AS_OF,5),
     reviewHistory:hist
    });
   }
  }
  for(let u=1;u<=extraInvalidTopics;u++){
   mistakes.push({
    id:'INV-'+examSub+'-'+u,subject:sSub,subsubject:'부족단원'+u,chapter:'세부'+u,
    createdAt:addDays(AS_OF,-25),lastReview:addDays(AS_OF,-5),nextReview:addDays(AS_OF,5),
    reviewHistory:[{date:addDays(AS_OF,-5),schedule:'v72',result:'오답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)}]
   });
  }
 }

 for(let i=0;i<includeTodayDone;i++){
  mistakes.push({
   id:'DONE-'+(seqId++),subject:'세법',subsubject:'',chapter:'',
   createdAt:addDays(AS_OF,-25),lastReview:AS_OF,nextReview:addDays(AS_OF,3),
   reviewHistory:[{date:AS_OF,schedule:'v72',result:'정답',oxChoice:'O'}]
  });
 }

 for(let i=0;i<2;i++){
  mistakes.push({
   id:'DUE-'+i,subject:'회계학',subsubject:'',chapter:'',status:'복습 필요',
   createdAt:addDays(AS_OF,-25),lastReview:addDays(AS_OF,-3),nextReview:AS_OF,
   reviewHistory:[
    {date:addDays(AS_OF,-10),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
    {date:addDays(AS_OF,-8),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
    {date:addDays(AS_OF,-6),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,210000)}
   ]
  });
 }
 for(let i=0;i<3;i++){
  mistakes.push({
   id:'SUP-'+i,subject:'상법',subsubject:'',chapter:'',status:'복습 필요',
   createdAt:addDays(AS_OF,-25),lastReview:addDays(AS_OF,-5),nextReview:addDays(AS_OF,10),
   reviewHistory:[
    {date:addDays(AS_OF,-12),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
    {date:addDays(AS_OF,-9),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
    {date:addDays(AS_OF,-5),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,210000)}
   ]
  });
 }

 return {dailyStudyBudgetHours:10,reviewDailyTarget:200,plan,examTargets,logs,yptDaily,scores,mistakes};
}

test('pure module contract: no DOM/storage access, SW caches assets, V36 preserved',()=>{
 const src=read('assets/v2013-allocator.js');
 assert.ok(!/\bdocument\b|\blocalStorage\b|\bsessionStorage\b/.test(src));
 const sw=read('sw.js');
 assert.ok(sw.includes("'assets/v2013-allocator.js'"));
 assert.ok(sw.includes("'assets/v2013-allocator-ui.js'"));
 const html=read('index.html');
 assert.ok(html.includes('id="cpaV36PlanPanel"'));
 assert.ok(html.includes('id="cpaV2013Allocator"'));
});

test('A0/A1/A2 formulas, default constraints, full sensitivity sweeps, and state immutability',()=>{
 const state=makeFullSyntheticState({actual7Scale:0.5,includeTodayDone:246});
 const snapshot=JSON.stringify(state);
 const res=allocator.allocate({state,asOf:AS_OF,kind:'기출',deps});
 assert.equal(JSON.stringify(state),snapshot,'original state must remain untouched');

 assert.equal(res.models.A0.status,'ready');
 assert.equal(res.models.A1.status,'ready');
 assert.equal(res.models.A2.status,'ready');
 assert.equal(res.models.constraints.source,'default');
 assert.match(res.models.constraints.ruleText,/50~150%/);

 // Every subject respects default min/max constraints and exact block sum
 const c=res.models.constraints;
 for(const m of [res.models.A0,res.models.A1,res.models.A2]){
  let sum=0;
  for(const s of allocator.SUBJECTS){
   assert.ok(m.blocks[s]>=c.minBlocks[s]&&m.blocks[s]<=c.maxBlocks[s]);
   assert.equal(m.minutes[s],m.blocks[s]*30);
   sum+=m.blocks[s];
  }
  assert.equal(sum,res.models.K);
 }

 // Full sensitivity sweeps: budget ±60m, MAE 0.5/1/1.5, D 0/0.25/0.5, V 0.25/0.5/0.75, LOO same sample
 const sens=res.sensitivity;
 assert.equal(sens.status,'ready');
 assert.equal(sens.budget.length,3);
 assert.equal(sens.mae.length,3);
 assert.equal(sens.planDeficit.length,3);
 assert.equal(sens.vulnerability.length,3);
 assert.equal(sens.loo.length,6);
 assert.equal(sens.budget[1].maxDeltaMin,0);
 assert.equal(sens.mae[1].maxDeltaMin,0);
 assert.equal(sens.planDeficit[1].maxDeltaMin,0);
 assert.equal(sens.vulnerability[1].maxDeltaMin,0);
 for(const row of sens.loo){
  assert.deepEqual(row.sampleCounts,sens.sampleCounts,'LOO must preserve identical valid-topic sample');
 }
});

test('today unrecorded holds allocation; explicit 0h is accepted',()=>{
 const unrec=makeFullSyntheticState();
 unrec.yptDaily=unrec.yptDaily.filter(r=>r.date!==AS_OF);
 unrec.logs=unrec.logs.filter(r=>r.date!==AS_OF);
 const rHold=allocator.allocate({state:unrec,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rHold.budget.todayConfirmed,false);
 assert.equal(rHold.models.A0.status,'hold');
 assert.ok(rHold.models.A0.reasons.includes('UNCONFIRMED_TODAY_STUDY'));

 // Explicit 0h via yptDaily entry
 const zeroYpt=JSON.parse(JSON.stringify(unrec));
 zeroYpt.yptDaily.push({date:AS_OF,seconds:0});
 const rZero=allocator.allocate({state:zeroYpt,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rZero.budget.todayConfirmed,true);
 assert.equal(rZero.budget.todayMinutes,0);
 assert.equal(rZero.models.A0.status,'ready');

 // Explicit 0h via caller confirmation flag
 const rFlag=allocator.allocate({state:unrec,asOf:AS_OF,kind:'기출',todayStudyConfirmed:true,deps});
 assert.equal(rFlag.budget.todayConfirmed,true);
 assert.equal(rFlag.budget.todaySource,'explicit-zero');
 assert.equal(rFlag.models.A0.status,'ready');
});

test('queue status separation: target-met vs shortfall vs blocked-ox vs practiced-today due item',()=>{
 // 1. Target met (250 done) with no remaining due items -> 0 min cost legitimately
 const met=makeFullSyntheticState({includeTodayDone:250});
 met.mistakes=met.mistakes.filter(m=>!String(m.id).startsWith('DUE-'));
 const rMet=allocator.allocate({state:met,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rMet.inputs.queue.status,'target-met');
 assert.equal(rMet.budget.reviewMedianMinutes,0);
 assert.equal(rMet.models.A0.status,'ready');

 // 2. Target met (250 done) BUT a due item was only practiced today (practice-v80) -> still needs regular review!
 const pracDue=makeFullSyntheticState({includeTodayDone:250});
 pracDue.mistakes=pracDue.mistakes.filter(m=>!String(m.id).startsWith('DUE-'));
 pracDue.mistakes.push({
  id:'PRAC-DUE-1',subject:'회계학',status:'복습 필요',createdAt:addDays(AS_OF,-25),
  nextReview:AS_OF,lastReview:AS_OF,
  reviewHistory:[
   {date:addDays(AS_OF,-8),schedule:'v72',result:'오답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
   {date:addDays(AS_OF,-5),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
   {date:addDays(AS_OF,-3),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
   {date:AS_OF,schedule:'practice-v80',result:'정답',attempts:1}
  ]
 });
 const rPrac=allocator.allocate({state:pracDue,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rPrac.inputs.queue.countedRegularAdded,1);
 assert.equal(rPrac.inputs.queue.queue.length,1);
 assert.ok(rPrac.budget.reviewMedianMinutes>0,'due item practiced today must still incur regular review cost');

 // 3. Blocked OX due item (oxMode:true without answer) -> hold, never 0 min
 const oxBlocked=makeFullSyntheticState({includeTodayDone:248});
 oxBlocked.mistakes.push({
  id:'OX-BLK',subject:'세법',status:'복습 필요',oxMode:true,oxAnswer:'',
  createdAt:addDays(AS_OF,-25),nextReview:AS_OF,reviewHistory:[]
 });
 const rOx=allocator.allocate({state:oxBlocked,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rOx.inputs.queue.status,'blocked-ox');
 assert.equal(rOx.models.A0.status,'hold');
 assert.ok(rOx.models.A0.reasons.includes('BLOCKED_OX_ITEMS'));

 // 4. Queue shortfall (mandatory remaining > available pool) -> hold, never 0 min
 const short=makeFullSyntheticState({includeTodayDone:100});
 const rShort=allocator.allocate({state:short,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rShort.inputs.queue.status,'queue-shortfall');
 assert.equal(rShort.models.A0.status,'hold');
 assert.ok(rShort.models.A0.reasons.includes('MANDATORY_QUEUE_SHORTFALL'));
});

test('future-registered items excluded before CAMO fit and duplicate IDs rejected',()=>{
 const base=makeFullSyntheticState({includeTodayDone:246});
 const rBase=allocator.allocate({state:base,asOf:AS_OF,kind:'기출',deps});

 // Adding a future-registered item with same ID as DUE-0 must NOT trigger duplicate or alter CAMO cost
 const withFuture=JSON.parse(JSON.stringify(base));
 withFuture.mistakes.push({
  id:'DUE-0',subject:'회계학',createdAt:addDays(AS_OF,2),nextReview:AS_OF,
  reviewHistory:[{date:addDays(AS_OF,-5),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(500000,50000)}]
 });
 const rFuture=allocator.allocate({state:withFuture,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rFuture.inputs.queue.futureExcluded,1);
 assert.equal(rFuture.budget.reviewMedianMinutes,rBase.budget.reviewMedianMinutes);

 // Duplicate non-future ID -> hold DUPLICATE_ITEM_ID
 const withDup=JSON.parse(JSON.stringify(base));
 withDup.mistakes.push({...withDup.mistakes.find(m=>m.id==='DUE-0')});
 const rDup=allocator.allocate({state:withDup,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rDup.models.A0.status,'hold');
 assert.ok(rDup.models.A0.reasons.includes('DUPLICATE_ITEM_ID'));
});

test('last 7 days distinguishes explicit 0h from unrecorded and checks subject attribution',()=>{
 // Explicit 0h rest day inside last 7 days is valid (not missing)
 const restDay=addDays(AS_OF,-2);
 const sZero=makeFullSyntheticState();
 sZero.yptDaily=sZero.yptDaily.filter(r=>r.date!==restDay);
 sZero.logs=sZero.logs.filter(r=>r.date!==restDay);
 sZero.yptDaily.push({date:restDay,seconds:0});
 const rZero=allocator.allocate({state:sZero,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rZero.inputs.study.last7Complete,true);
 assert.deepEqual(rZero.inputs.study.last7ExplicitZeroDays,[restDay]);
 assert.equal(rZero.models.A1.status,'ready');

 // Unmapped subject log on a day in last 7 days fails completeness
 const sBad=makeFullSyntheticState();
 sBad.logs.push({date:addDays(AS_OF,-1),subject:'미분류과목',minutes:30});
 const rBad=allocator.allocate({state:sBad,asOf:AS_OF,kind:'기출',deps});
 assert.equal(rBad.inputs.study.last7Complete,false);
 assert.ok(rBad.models.A1.reasons.includes('INCOMPLETE_LAST_7_DAYS'));
});

test('water-filling, constraints, zero remaining weight, and A0 score-free tie-breaking',()=>{
 const wEqual={'회계학':10,'세법개론':10,'기업법':10,'경제원론':10,'경영학':10};
 const a0Res=allocator.allocateBlocks({
  weights:wEqual,K:7,useScoreTieBreak:false,
  scoreTieValues:{'회계학':0,'세법개론':0,'기업법':0,'경제원론':0,'경영학':1}
 });
 assert.equal(a0Res.status,'ready');
 assert.deepEqual(a0Res.blocks,{'회계학':2,'세법개론':2,'기업법':1,'경제원론':1,'경영학':1});

 const a1Res=allocator.allocateBlocks({
  weights:wEqual,K:7,useScoreTieBreak:true,
  scoreTieValues:{'회계학':0,'세법개론':0,'기업법':0,'경제원론':0,'경영학':1}
 });
 assert.equal(a1Res.blocks['경영학'],2);

 const inf=allocator.allocateBlocks({
  weights:wEqual,K:5,
  constraints:{'회계학':{minBlocks:4,maxBlocks:5},'세법개론':{minBlocks:3,maxBlocks:5}}
 });
 assert.equal(inf.status,'hold');
 assert.ok(inf.reasons.includes('INFEASIBLE_CONSTRAINTS'));

 const zeroRem=allocator.allocateBlocks({
  weights:{'회계학':10,'세법개론':0,'기업법':0,'경제원론':0,'경영학':0},
  K:5,
  constraints:{'회계학':{minBlocks:0,maxBlocks:2}}
 });
 assert.equal(zeroRem.status,'hold');
 assert.ok(zeroRem.reasons.includes('ZERO_REMAINING_WEIGHT'));

 // Default A0 50~150% constraints become infeasible after 30-min quantization for tiny K=1 -> hold
 const tinyDefault=allocator.allocateBlocks({weights:wEqual,K:1,planHours:wEqual});
 assert.equal(tinyDefault.status,'hold');
 assert.ok(tinyDefault.reasons.includes('INFEASIBLE_CONSTRAINTS'));
 assert.match(tinyDefault.constraints.ruleText,/실현 불가/);
});
test('mandatory IDs, order and CAMO time match production v82DueQueue',()=>{
 const html=read('index.html');
 const names='v72Active v72DayDiff v72History v72Due v73AnswerOf v73IsOX cpaV80PracticeToday v125Enabled v82Target v125Seen v125Done v125LastSeen v125StableKey v125SupplementQueue v82Rollover v82CountCompleted v82NeedsOX cpaV122FailStats cpaV122Score v82Priority cpaV1222FairQueue v82DueQueue';
 const source=names.split(' ').map(name=>{
  const start=html.indexOf('function '+name+'(');
  assert.ok(start>=0,name);
  const lineEnd=html.indexOf('\n',start);
  return html.slice(start,html.slice(start,lineEnd).trimEnd().endsWith('}')?lineEnd:html.indexOf('\n}',lineEnd)+2);
 }).join('\n');
 const items=[
  {lastResult:'오답',oxMode:true,actualJudgment:'X'},
  {wrongAttempts:1,attemptAge:8},
  {wrongAttempts:6,unsureAttempts:6},
  {age:14,importance:'중'},
  {age:9,importance:'상',memoryPlan:{recovery:true}},
  {age:1,lastResult:'헷갈림',unsureAttempts:2},
  {reviewCount:0,oxMode:true,correctAnswer:'O'},
  {status:'확실',memoryPlan:{kind:'spaced5-v72'}},
  {practiced:true},{age:-3},{age:-3}
 ].map(({age=0,practiced,attemptAge=7,wrongAttempts,unsureAttempts,...fields},i)=>({
  id:String(100+i),subject:'세법',reviewCount:3,nextReview:addDays(AS_OF,-age),...fields,
  reviewHistory:[
   ...[12,10,8].map(d=>({date:addDays(AS_OF,-d),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(10000,10000+i*5000+(d===8?60000:0))})),
   ...(wrongAttempts||unsureAttempts||practiced?[{date:addDays(AS_OF,practiced?0:-attemptAge),schedule:'practice-v80',wrongAttempts,unsureAttempts}]:[])
  ]
 }));
 for(const priorityMode of ['smart','date']){
  for(const [slots,activeReviewId] of [[10,null],[3,null],[3,110],[3,100],[0,110]]){
   const state={mistakes:items.concat(Array.from({length:249-slots},(_,i)=>({
    id:'done'+i,nextReview:AS_OF,reviewHistory:[{date:AS_OF,schedule:'v72'}]
   })))};
   const live=vm.runInNewContext(source+'\nv82DueQueue()',{
    state,activeReviewId,isoToday:()=>AS_OF,CPA_V125_START:'2026-12-04',
    v82AllowanceDay:AS_OF,v82ExtraAllowance:0,v125ExtraMode:false,v125AllowRepeat:false,
    document:{getElementById:()=>({value:priorityMode})}
   });
   const q=allocator.buildMandatoryQueue(state,AS_OF,{priorityMode,activeReviewId});
   const ids=Array.from(live.queue,m=>m.id);
   assert.deepEqual(q.queue.map(e=>e.id),ids,priorityMode+' '+slots+' '+activeReviewId);
   const cost=allocator.estimateReviewCost(AS_OF,q,reviewCost);
   const fit=reviewCost.fit(state.mistakes,AS_OF);
   const estimates=ids.map(id=>fit.estimate(id));
   assert.ok(cost.ready&&estimates.every(e=>e?.level==='item'));
   for(const [key,total] of [['seconds','medianSeconds'],['p75Seconds','p75Seconds']]){
    const seconds=estimates.reduce((sum,e)=>sum+e[key],0);
    assert.equal(cost[total],seconds);
    assert.equal(cost[total.replace("Seconds","Minutes")],Math.ceil(seconds/60));
   }
  }
 }
});
