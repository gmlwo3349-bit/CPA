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
 // 28 completed days [AS_OF-28 .. AS_OF-1]: 16 days recorded including all last 7 days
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
 // Today's YPT daily total = 2 hours (120m) — also add logs to verify YPT priority & no double count
 yptDaily.push({date:AS_OF,seconds:7200});
 logs.push({date:AS_OF,subject:'세법',minutes:90});

 // 9 independent exam dates per official subject for selected kind
 const scores=[];
 const caps=allocator.CAPS;
 for(const sub of allocator.SUBJECTS){
  for(let i=0;i<9;i++){
   const d=addDays(AS_OF,-(50-i*5));
   const sc=Math.min(caps[sub],Math.max(0,scoreBase[sub]+(i%2===0?2:-2)));
   scores.push({date:d,subject:sub,kind,examRound:'R'+(i+1),score:sc,max:caps[sub]});
  }
 }

 // Build mistakes with valid CAMO timings (global >=60 obs, >=30 unique, >=5 days) and valid V201.2 topics
 const mistakes=[];
 const studySubForExam={'회계학':'재무회계','세법개론':'세법','기업법':'상법','경제원론':'경제학','경영학':'경영학'};
 const seq=['정답','오답','정답','정답','오답','정답','정답','오답','헷갈림','정답','정답'];
 let seqId=1;

 // Create topic items: per exam subject, topicCountPerSubject valid topics (each 3 items)
 for(const examSub of allocator.SUBJECTS){
  const sSub=studySubForExam[examSub];
  for(let t=1;t<=topicCountPerSubject;t++){
   for(let j=1;j<=3;j++){
    const id='T-'+examSub+'-'+t+'-'+j;
    const hist=seq.map((res,idx)=>({
     date:addDays(AS_OF,-(20-idx)),
     schedule:'v72',
     result:res,
     oxChoice:'O',
     camoTimingV1:makeTiming(30000,30000) // 60s
    }));
    mistakes.push({
     id,subject:sSub,subsubject:'단원'+t,chapter:'세부'+t,
     createdAt:addDays(AS_OF,-25),
     lastReview:addDays(AS_OF,-10),
     nextReview:addDays(AS_OF,5),
     reviewHistory:hist
    });
   }
  }
  for(let u=1;u<=extraInvalidTopics;u++){
   mistakes.push({
    id:'INV-'+examSub+'-'+u,subject:sSub,subsubject:'부족단원'+u,chapter:'세부'+u,
    createdAt:addDays(AS_OF,-25),
    lastReview:addDays(AS_OF,-5),
    nextReview:addDays(AS_OF,5),
    reviewHistory:[{date:addDays(AS_OF,-5),schedule:'v72',result:'오답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)}]
   });
  }
 }

 // Add items seen today to control mandatoryDone = includeTodayDone (out of 250 target on 2026-12-14)
 for(let i=0;i<includeTodayDone;i++){
  mistakes.push({
   id:'DONE-'+(seqId++),subject:'세법',subsubject:'',chapter:'',
   createdAt:addDays(AS_OF,-25),
   lastReview:AS_OF,
   nextReview:addDays(AS_OF,3),
   reviewHistory:[{date:AS_OF,schedule:'v72',result:'정답',oxChoice:'O'}]
  });
 }

 // Add 2 due items + 3 supplement items for remaining mandatory slots (each with median 60s, p75 180s via item timings)
 for(let i=0;i<2;i++){
  mistakes.push({
   id:'DUE-'+i,subject:'회계학',subsubject:'',chapter:'',
   createdAt:addDays(AS_OF,-25),
   lastReview:addDays(AS_OF,-3),
   nextReview:AS_OF,
   reviewHistory:[
    {date:addDays(AS_OF,-10),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
    {date:addDays(AS_OF,-8),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,30000)},
    {date:addDays(AS_OF,-6),schedule:'v72',result:'정답',oxChoice:'O',camoTimingV1:makeTiming(30000,210000)}
   ]
  });
 }
 for(let i=0;i<3;i++){
  mistakes.push({
   id:'SUP-'+i,subject:'상법',subsubject:'',chapter:'',
   createdAt:addDays(AS_OF,-25),
   lastReview:addDays(AS_OF,-5),
   nextReview:addDays(AS_OF,10),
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

test('A0/A1/A2 formulas, median vs P75, sensitivity, and full state immutability',()=>{
 const state=makeFullSyntheticState({actual7Scale:0.5,includeTodayDone:246});
 const snapshot=JSON.stringify(state);
 const res=allocator.allocate({state,asOf:AS_OF,kind:'기출',deps});
 assert.equal(JSON.stringify(state),snapshot,'original state must remain untouched');

 assert.equal(res.mode,'read-only');
 assert.equal(res.models.A0.role,'default');
 assert.equal(res.models.A1.role,'comparison-only');
 assert.equal(res.models.A2.role,'comparison-only');
 assert.equal(res.models.A0.status,'ready');
 assert.equal(res.models.A1.status,'ready');
 assert.equal(res.models.A2.status,'ready');

 // Mandatory remaining = 250 - 246 = 4 (2 due + 2 supplement; no opt-in extra)
 assert.equal(res.inputs.queue.mandatoryRemaining,4);
 assert.equal(res.inputs.queue.dueCount,2);
 assert.equal(res.inputs.queue.supplementCount,2);
 // Today = 120m from yptDaily (NOT 120+90=210m); review median < P75
 assert.equal(res.budget.todayMinutes,120);
 assert.equal(res.budget.todaySource,'yptDaily');
 assert.ok(res.budget.reviewP75Minutes>res.budget.reviewMedianMinutes);
 assert.ok(res.p75Comparison.allocatableMinutes<=res.models.allocatableMinutes);

 // Verify exact A1 & A2 formula relationships
 for(const s of allocator.SUBJECTS){
  const P=res.inputs.plan.planHours[s];
  const G=res.models.A1.factors.G[s];
  const D=res.models.A1.factors.D[s];
  const V=res.models.A2.factors.V[s];
  assert.ok(Math.abs(res.models.A0.weights[s]-P)<1e-9);
  assert.ok(Math.abs(res.models.A1.weights[s]-P*(1+G)*(1+0.25*D))<1e-9);
  assert.ok(Math.abs(res.models.A2.weights[s]-res.models.A1.weights[s]*(1+0.5*V))<1e-9);
  assert.equal(res.models.A0.minutes[s]%30,0);
  assert.equal(res.models.A1.minutes[s]%30,0);
  assert.equal(res.models.A2.minutes[s]%30,0);
 }
 // Sensitivity runs present and deterministic
 assert.equal(res.sensitivity.status,'ready');
 assert.equal(res.sensitivity.weights.length,4);
 assert.equal(res.sensitivity.loo.length,6);
 assert.equal(res.sensitivity.weights[0].maxDeltaMin,0);
});

test('exam kind isolation and future information exclusion',()=>{
 const state=makeFullSyntheticState({kind:'기출'});
 // Add future logs, yptDaily, and scores after AS_OF
 const base=allocator.allocate({state,asOf:AS_OF,kind:'기출',deps});
 const polluted=JSON.parse(JSON.stringify(state));
 polluted.yptDaily.push({date:addDays(AS_OF,1),seconds:36000});
 polluted.logs.push({date:addDays(AS_OF,1),subject:'세법',minutes:600});
 polluted.scores.push({date:addDays(AS_OF,1),subject:'회계학',kind:'기출',examRound:'R99',score:150,max:150});
 const after=allocator.allocate({state:polluted,asOf:AS_OF,kind:'기출',deps});
 assert.deepEqual(after.models,base.models);

 // Selecting 모의고사 must NOT borrow 기출 scores -> A1/A2 hold, A0 remains ready
 const mock=allocator.allocate({state,asOf:AS_OF,kind:'모의고사',deps});
 assert.equal(mock.models.A0.status,'ready');
 assert.equal(mock.models.A1.status,'hold');
 assert.ok(mock.models.A1.reasons.includes('MISSING_SCORE_SERIES'));
 assert.equal(mock.models.A2.status,'hold');
});

test('last-7-day completeness and 28-day >=14-day gates hold A1/A2 only',()=>{
 const state=makeFullSyntheticState();
 // Remove 1 day inside last 7 days
 state.yptDaily=state.yptDaily.filter(r=>r.date!==addDays(AS_OF,-3));
 state.logs=state.logs.filter(r=>r.date!==addDays(AS_OF,-3));
 const r1=allocator.allocate({state,asOf:AS_OF,kind:'기출',deps});
 assert.equal(r1.models.A0.status,'ready');
 assert.equal(r1.models.A1.status,'hold');
 assert.ok(r1.models.A1.reasons.includes('INCOMPLETE_LAST_7_DAYS'));

 // Less than 14 recorded days in last 28 days
 const s2=makeFullSyntheticState();
 s2.yptDaily=s2.yptDaily.filter(r=>r.date>=addDays(AS_OF,-7));
 s2.logs=s2.logs.filter(r=>r.date>=addDays(AS_OF,-7));
 const r2=allocator.allocate({state:s2,asOf:AS_OF,kind:'기출',deps});
 assert.equal(r2.models.A0.status,'ready');
 assert.equal(r2.models.A1.status,'hold');
 assert.ok(r2.models.A1.reasons.includes('INSUFFICIENT_28D_HISTORY'));
});

test('A2 topic gates: >=3 valid topics and >=50% observed coverage; never substitute 0',()=>{
 // Only 2 valid topics per subject -> A2 hold, A1 ready
 const s1=makeFullSyntheticState({topicCountPerSubject:2});
 const r1=allocator.allocate({state:s1,asOf:AS_OF,kind:'기출',deps});
 assert.equal(r1.models.A1.status,'ready');
 assert.equal(r1.models.A2.status,'hold');
 assert.ok(r1.models.A2.reasons.includes('MISSING_TOPIC_METRICS'));

 // 3 valid topics + 4 invalid observed topics = 3/7 (42.9% < 50%) -> A2 hold
 const s2=makeFullSyntheticState({topicCountPerSubject:3,extraInvalidTopics:4});
 const r2=allocator.allocate({state:s2,asOf:AS_OF,kind:'기출',deps});
 assert.equal(r2.models.A1.status,'ready');
 assert.equal(r2.models.A2.status,'hold');
 assert.ok(r2.models.A2.reasons.includes('MISSING_TOPIC_METRICS'));
});

test('CAMO cost insufficient sample holds allocation instead of substituting constant',()=>{
 const state=makeFullSyntheticState({includeTodayDone:248});
 // Strip all camoTimingV1 so costApi returns null
 for(const m of state.mistakes)for(const h of m.reviewHistory||[])delete h.camoTimingV1;
 const res=allocator.allocate({state,asOf:AS_OF,kind:'기출',deps});
 assert.equal(res.models.A0.status,'hold');
 assert.ok(res.models.A0.reasons.includes('MISSING_CAMO_COST'));
});

test('water-filling, constraints, zero remaining weight, and A0 score-free tie-breaking',()=>{
 // Equal weights across all 5 subjects, K=7 -> 1 block each + 2 remainder blocks
 const wEqual={'회계학':10,'세법개론':10,'기업법':10,'경제원론':10,'경영학':10};
 // Even if extreme scoreTieValues favor 경영학, A0 (useScoreTieBreak=false) MUST ignore scores
 const a0Res=allocator.allocateBlocks({
  weights:wEqual,K:7,useScoreTieBreak:false,
  scoreTieValues:{'회계학':0,'세법개론':0,'기업법':0,'경제원론':0,'경영학':1}
 });
 assert.equal(a0Res.status,'ready');
 // CAPS order: 회계학(150), 세법개론(100), 기업법(100) -> 회계학 and 세법개론 get +1
 assert.deepEqual(a0Res.blocks,{'회계학':2,'세법개론':2,'기업법':1,'경제원론':1,'경영학':1});

 // With useScoreTieBreak=true (A1/A2), 경영학 with higher G wins tie-break
 const a1Res=allocator.allocateBlocks({
  weights:wEqual,K:7,useScoreTieBreak:true,
  scoreTieValues:{'회계학':0,'세법개론':0,'기업법':0,'경제원론':0,'경영학':1}
 });
 assert.equal(a1Res.blocks['경영학'],2);

 // Water-filling cap redistributes excess to uncapped subjects
 const wf=allocator.allocateBlocks({
  weights:{'회계학':100,'세법개론':10,'기업법':10,'경제원론':10,'경영학':10},
  K:10,
  constraints:{'회계학':{minBlocks:0,maxBlocks:2}}
 });
 assert.equal(wf.status,'ready');
 assert.equal(wf.blocks['회계학'],2);
 assert.equal(wf.blocks['세법개론'],2);
 assert.equal(wf.blocks['기업법'],2);
 assert.equal(wf.blocks['경제원론'],2);
 assert.equal(wf.blocks['경영학'],2);

 // Infeasible constraints -> hold
 const inf=allocator.allocateBlocks({
  weights:wEqual,K:5,
  constraints:{'회계학':{minBlocks:4,maxBlocks:5},'세법개론':{minBlocks:3,maxBlocks:5}}
 });
 assert.equal(inf.status,'hold');
 assert.ok(inf.reasons.includes('INFEASIBLE_CONSTRAINTS'));

 // Zero remaining weight after clamping positive-weight subjects -> hold
 const zeroRem=allocator.allocateBlocks({
  weights:{'회계학':10,'세법개론':0,'기업법':0,'경제원론':0,'경영학':0},
  K:5,
  constraints:{'회계학':{minBlocks:0,maxBlocks:2}}
 });
 assert.equal(zeroRem.status,'hold');
 assert.ok(zeroRem.reasons.includes('ZERO_REMAINING_WEIGHT'));
});
