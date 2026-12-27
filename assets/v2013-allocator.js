/* V201.3.0: read-only study-time allocator (A0 baseline; A1/A2 comparison only). Pure calculation module; no DOM or storage access. */
(function(){
 'use strict';
 const SUBJECTS=Object.freeze(['회계학','세법개론','기업법','경제원론','경영학']);
 const CAPS=Object.freeze({'경영학':80,'경제원론':80,'기업법':100,'세법개론':100,'회계학':150});
 const KINDS=Object.freeze(['기출','모의고사','실전 세트']);
 const SUBJECT_EXAM_MAP=Object.freeze({
  '경영학':'경영학','재무관리':'경영학','경제학':'경제원론',
  '재무회계':'회계학','정부회계':'회계학','원가관리회계':'회계학',
  '상법':'기업법','세법':'세법개론',
  '경제원론':'경제원론','기업법':'기업법','세법개론':'세법개론','회계학':'회계학'
 });
 const YPT_DAILY_AUTO_FROM='2026-11-07';
 const CPA_V125_START='2026-12-04';
 const coverage=typeof module!=='undefined'&&module.exports&&typeof require==='function'?require('./review-coverage.js'):globalThis.CPA_COVERAGE;
 const CPA_V250_START='2026-12-09';
 const VULN_KEYS=Object.freeze(['persistent','forgot','unstable','recovered']);
 const EPS=1e-9;

 const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const num=x=>typeof x==='number'?x:typeof x==='string'&&x.trim()!==''?Number(x):NaN;
 const str=x=>typeof x==='string'?x.trim():'';
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const addDays=(d,delta)=>new Date(Date.parse(d+'T00:00:00Z')+delta*86400000).toISOString().slice(0,10);
 const dayDiff=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
 const mapSubject=s=>SUBJECT_EXAM_MAP[str(s)]||null;
 const isSample=m=>!m||m.sample===true||m.sample==='예';

 function registrationDay(s){
  if(validDay(s))return s;
  if(typeof s==='string'&&/^.{10}T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s)&&validDay(s.slice(0,10))){
   const t=Date.parse(s);
   if(Number.isFinite(t))return new Date(t+9*3600000).toISOString().slice(0,10);
  }
  return null;
 }

 function itemRegisteredAfter(m,asOf){
  const dates=[m?.createdAt,m?.camoRegisteredAt].filter(Boolean).map(registrationDay);
  return dates.some(d=>d&&d>asOf);
 }

 function dailyTargetFor(state,asOf){
  if(coverage?.enabled(asOf))return coverage.target;
  if(asOf>=CPA_V250_START)return 250;
  if(asOf>=CPA_V125_START)return 200;
  const n=Number(state?.reviewDailyTarget);
  return Number.isInteger(n)&&n>=50&&n<=500?n:200;
 }

 function stableHash(asOf,id){
  const value=asOf+':'+String(id||'');
  let hash=2166136261;
  for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
  return hash>>>0;
 }

 /* Exact read-only mirror of v73IsOX / v73AnswerOf / v82NeedsOX. */
 function isOX(m){return !!m&&m.oxMode===true}
 function oxAnswerOf(m){
  const raw=str(m.actualJudgment||'').toUpperCase();
  if(raw==='O'||raw==='X')return raw;
  const answer=str(m.correctAnswer||'').toUpperCase();
  return answer==='O'||answer==='X'?answer:'';
 }
 function needsOX(m){return isOX(m)&&!oxAnswerOf(m)}

 function historyUpTo(m,asOf){
  return (Array.isArray(m?.reviewHistory)?m.reviewHistory:[]).filter(h=>h&&validDay(h.date)&&h.date<=asOf);
 }

 function v72Active(m){
  return !!m?.memoryPlan&&m.memoryPlan.kind==='spaced5-v72'&&m.memoryPlan.active!==false;
 }

 /* Exact read-only mirror of v72Due(m, date) using only history up to asOf. */
 function isV72Due(m,asOf,hist){
  const due=coverage?.dueDate(m,asOf)??m.nextReview;
  if(isSample(m)||!validDay(due)||due>asOf)return false;
  if(v72Active(m))return !hist.some(h=>h.schedule==='v72'&&h.date===asOf);
  return m.status!=='확실';
 }

 /* Exact read-only mirror of cpaV80PracticeToday (true iff a non-practice regular review happened today). */
 function hasRegularReviewToday(hist,asOf){
  return hist.some(h=>h.date===asOf&&h.schedule!=='practice-v80');
 }

 function lastSeenUpTo(m,asOf,hist){
  let last=validDay(m?.lastReview)&&m.lastReview<=asOf?m.lastReview:'';
  for(const h of hist)if(h.date>last)last=h.date;
  return last;
 }

 /* Read-only mirror of cpaV122FailStats + cpaV122Score + cpaV1222FairQueue. */
 function failStatsUpTo(hist,asOf){
  let wrong30=0,unsure30=0,recentWrong=false,recentUnsure=false;
  for(const r of hist){
   const age=dayDiff(r.date,asOf);
   if(!Number.isFinite(age)||age<0||age>30)continue;
   const isPrac=r.schedule==='practice-v80';
   const w=isPrac?Math.min(6,Math.max(0,Number(r.wrongAttempts)||0)):(r.result==='오답'?1:0);
   const u=isPrac?Math.min(6,Math.max(0,Number(r.unsureAttempts)||0)):(r.result==='헷갈림'?1:0);
   wrong30+=w;unsure30+=u;
   if(age<=7){if(w)recentWrong=true;if(u)recentUnsure=true;}
  }
  return {wrong30,unsure30,recentWrong,recentUnsure};
 }

 function priorityScore(m,hist,asOf){
  const h=failStatsUpTo(hist,asOf);
  const age=validDay(m.nextReview)?Math.max(0,dayDiff(m.nextReview,asOf)):0;
  return Math.min(30,age*3)+Math.min(30,h.wrong30*9)+Math.min(16,h.unsure30*4)
   +(h.recentWrong?18:0)+(h.recentUnsure?8:0)
   +(m.lastResult==='오답'?16:m.lastResult==='헷갈림'?8:0)
   +(m.memoryPlan?.recovery?8:0);
 }

 function fairQueue(entries,asOf){
  const buckets=[[],[],[],[]];
  for(const e of entries){
   const h=failStatsUpTo(e.hist,asOf);
   const group=(h.wrong30>0||e.m.lastResult==='오답')?0:
    (validDay(e.m.nextReview)&&e.m.nextReview<asOf)?1:
    (!Number(e.m.reviewCount||0))?2:3;
   buckets[group].push(e);
  }
  const slots=[0,1,2,0,3],out=[];
  while(out.length<entries.length){
   let taken=0;
   for(const k of slots){if(buckets[k].length){out.push(buckets[k].shift());taken++}}
   if(!taken)break;
  }
  return out;
 }

 /* Read-only mirror of v82DueQueue + v125SupplementQueue (no rollover, no extra practice, no state writes).
    Distinguishes target-met vs shortfall vs blocked-ox, and preserves due items practiced today that still need regular review. */
 function buildMandatoryQueue(state,asOf,{priorityMode='balanced',activeReviewId=null}={}){
  const rawMistakes=Array.isArray(state?.mistakes)?state.mistakes:[];
  const target=dailyTargetFor(state,asOf);
  const v125=asOf>=CPA_V125_START;

  const idCounts=new Map();
  const nonFuture=[];
  let futureExcluded=0;
  for(const m of rawMistakes){
   if(isSample(m))continue;
   if(itemRegisteredAfter(m,asOf)){futureExcluded++;continue}
   const id=str(m.id==null?'':String(m.id));
   if(!id)continue;
   idCounts.set(id,(idCounts.get(id)||0)+1);
   nonFuture.push({m,id,hist:historyUpTo(m,asOf)});
  }

  const duplicateIds=[...idCounts.entries()].filter(([,c])=>c>1).map(([k])=>k);
  const uniqueEntries=nonFuture.filter(e=>idCounts.get(e.id)===1);

  let uniqueDone=0;
  for(const e of uniqueEntries){
   e.seenToday=e.hist.some(h=>h.date===asOf);
   e.regularToday=hasRegularReviewToday(e.hist,asOf);
   if(v125?e.seenToday:e.regularToday)uniqueDone++;
  }
  const mandatoryDone=Math.min(uniqueDone,target);
  const mandatoryRemaining=Math.max(0,target-uniqueDone);

  const allDue=uniqueEntries.filter(e=>isV72Due(e.m,asOf,e.hist));
  const blockedOxDue=allDue.filter(e=>needsOX(e.m));
  const readyDue=allDue.filter(e=>!needsOX(e.m)&&(!v125||!e.regularToday));
  const byDate=priorityMode==='date';
  for(const e of readyDue)e.score=priorityScore(e.m,e.hist,asOf);
  readyDue.sort((a,b)=>{
   const date=a.m.nextReview.localeCompare(b.m.nextReview),score=b.score-a.score;
   return (byDate?date||score:score||date)||a.id.localeCompare(b.id);
  });
  let rankedDue;
  if(coverage?.enabled(asOf)){
   const byItem=new Map(readyDue.map(e=>[e.m,e]));
   rankedDue=coverage.rank([...byItem.keys()],uniqueEntries.map(e=>e.m),asOf,byDate,priorityMode==='balanced').map(m=>byItem.get(m));
  }else rankedDue=byDate?readyDue:fairQueue(readyDue,asOf);
  const readyDueIds=new Set(readyDue.map(e=>e.id));

  /* Due items already practiced today (practice-v80) still need regular review and consume 0 new unique slots. */
  const countedDueIds=new Set(v125?readyDue.filter(e=>e.seenToday).map(e=>e.id):[]);

  const supplement=[];
  let blockedOxSupplementCount=0;
  if(v125){
   for(const e of uniqueEntries){
    if(readyDueIds.has(e.id)||coverage?.archived(e.m,asOf))continue;
    if(needsOX(e.m)){blockedOxSupplementCount++;continue}
    if(e.seenToday)continue;
    const last=lastSeenUpTo(e.m,asOf,e.hist);
    if(last&&dayDiff(last,asOf)<2)continue;
    supplement.push({e,last});
   }
   supplement.sort((a,b)=>a.last.localeCompare(b.last)||(a.e.m.nextReview||'9999').localeCompare(b.e.m.nextReview||'9999')||stableHash(asOf,a.e.id)-stableHash(asOf,b.e.id)||a.e.id.localeCompare(b.e.id));
  }

  const available=rankedDue.concat(supplement.map(x=>x.e));
  const selected=[];
  let slots=mandatoryRemaining;
  let countedRegularAdded=0;
  for(const e of available){
   if(countedDueIds.has(e.id)){
    selected.push(e);
    countedRegularAdded++;
   }else if(slots>0){
    selected.push(e);
    slots--;
   }
  }

  if(mandatoryRemaining>0&&activeReviewId!==null&&!selected.some(e=>e.id===String(activeReviewId))){
   const pinned=available.find(e=>e.id===String(activeReviewId));
   const lastSlot=selected.map(e=>countedDueIds.has(e.id)).lastIndexOf(false);
   if(pinned&&lastSlot>=0){selected.splice(lastSlot,1);selected.push(pinned)}
  }
  const dueCount=selected.filter(e=>readyDueIds.has(e.id)).length;
  const supplementCount=selected.length-dueCount;
  const shortfallCount=slots;
  const blockedOxDueCount=blockedOxDue.length;

  let queueStatus='ready';
  if(duplicateIds.length>0)queueStatus='duplicate-ids';
  else if(blockedOxDueCount>0)queueStatus='blocked-ox';
  else if(shortfallCount>0)queueStatus='queue-shortfall';
  else if(selected.length===0&&mandatoryRemaining===0)queueStatus='target-met';

  return {
   status:queueStatus,
   target,uniqueDone,mandatoryDone,mandatoryRemaining,
   dueCount,supplementCount,countedRegularAdded,shortfallCount,
   blockedOxDueCount,blockedOxSupplementCount,
   futureExcluded,duplicateIds,
   sanitizedMistakes:uniqueEntries.map(e=>({...e.m,reviewHistory:e.hist})),
   queue:selected.map(e=>({id:e.id,subject:mapSubject(e.m.subject)||str(e.m.subject),countedPracticeToday:countedDueIds.has(e.id)}))
  };
 }

 /* Aggregate YPT daily totals (priority) and subject logs.
    Explicitly separates unrecorded days from explicit 0-hour days, and prevents future leakage / double-counting. */
 function analyzeStudyHistory(state,asOf,todayStudyConfirmed=false){
  const yptByDay=new Map();
  const logsByDay=new Map();
  const logsByDaySubject=new Map();
  const invalidLogDays=new Set();
  const invalidYptDays=new Set();
  let invalidLogs=0,invalidYpt=0,futureIgnored=0;

  for(const r of Array.isArray(state?.yptDaily)?state.yptDaily:[]){
   if(!r||!validDay(r.date)){invalidYpt++;continue}
   if(r.date>asOf){futureIgnored++;continue}
   const sec=num(r.seconds);
   if(!Number.isFinite(sec)||sec<0||sec>86400){invalidYpt++;invalidYptDays.add(r.date);continue}
   yptByDay.set(r.date,(yptByDay.get(r.date)||0)+sec);
  }

  for(const r of Array.isArray(state?.logs)?state.logs:[]){
   if(!r||!validDay(r.date)){invalidLogs++;continue}
   if(r.date>asOf){futureIgnored++;continue}
   const mins=num(r.minutes);
   const examSub=mapSubject(r.subject);
   if(!Number.isFinite(mins)||mins<0||mins>1440||!examSub){invalidLogs++;invalidLogDays.add(r.date);continue}
   const sec=mins*60;
   logsByDay.set(r.date,(logsByDay.get(r.date)||0)+sec);
   if(!logsByDaySubject.has(r.date))logsByDaySubject.set(r.date,Object.fromEntries(SUBJECTS.map(s=>[s,0])));
   logsByDaySubject.get(r.date)[examSub]+=sec;
  }

  function dayRecord(d){
   const hasYpt=yptByDay.has(d);
   const hasLogs=d>=YPT_DAILY_AUTO_FROM&&logsByDay.has(d);
   if(hasYpt)return {recorded:true,seconds:yptByDay.get(d),source:'yptDaily'};
   if(hasLogs)return {recorded:true,seconds:logsByDay.get(d),source:'logs'};
   return {recorded:false,seconds:null,source:'unrecorded'};
  }

  /* Today's study time: distinguish explicit 0h from unrecorded! */
  const todayRec=dayRecord(asOf);
  let todayConfirmed=false,todayMinutes=null,todaySource=todayRec.source;
  if(invalidYptDays.has(asOf)||invalidLogDays.has(asOf)){
   todayConfirmed=false;todayMinutes=null;todaySource='invalid';
  }else if(todayRec.recorded){
   todayConfirmed=true;todayMinutes=todayRec.seconds/60;
  }else if(todayStudyConfirmed===true){
   todayConfirmed=true;todayMinutes=0;todaySource='explicit-zero';
  }

  /* Completed last 7 days: [asOf-7 .. asOf-1].
     Explicit 0h (recorded with 0s and no positive subject log) is valid; unrecorded day is incomplete. */
  const actual7Hours=Object.fromEntries(SUBJECTS.map(s=>[s,0]));
  const last7MissingDays=[];
  const last7IncompleteSubjectDays=[];
  const last7MismatchedDays=[];
  const last7InvalidDays=[];
  const last7ExplicitZeroDays=[];
  for(let k=7;k>=1;k--){
   const d=addDays(asOf,-k);
   if(invalidYptDays.has(d)||invalidLogDays.has(d)){
    last7InvalidDays.push(d);
    continue;
   }
   const tot=dayRecord(d);
   const hasSubLog=logsByDay.has(d);
   const subSec=logsByDay.get(d)||0;
   if(!tot.recorded){
    last7MissingDays.push(d);
    continue;
   }
   if(tot.seconds===0){
    if(subSec>0){
     last7MismatchedDays.push({date:d,yptSeconds:0,logSeconds:subSec});
     continue;
    }
    last7ExplicitZeroDays.push(d);
    continue;
   }
   if(!hasSubLog||subSec<=0){
    last7IncompleteSubjectDays.push(d);
    continue;
   }
   if(tot.source==='yptDaily'){
    const tol=Math.max(600,tot.seconds*0.15);
    if(Math.abs(subSec-tot.seconds)>tol){
     last7MismatchedDays.push({date:d,yptSeconds:tot.seconds,logSeconds:subSec});
     continue;
    }
   }
   const bySub=logsByDaySubject.get(d);
   if(bySub)for(const s of SUBJECTS)actual7Hours[s]+=bySub[s]/3600;
  }
  const last7Complete=last7MissingDays.length===0&&last7IncompleteSubjectDays.length===0&&last7MismatchedDays.length===0&&last7InvalidDays.length===0;

  /* Completed last 28 days: [asOf-28 .. asOf-1]. Require >= 14 days with valid recorded entry. */
  let recordedDays28=0;
  for(let k=28;k>=1;k--){
   const d=addDays(asOf,-k);
   if(!invalidYptDays.has(d)&&!invalidLogDays.has(d)&&dayRecord(d).recorded)recordedDays28++;
  }
  const last28Ready=recordedDays28>=14;

  return {
   todayConfirmed,todayMinutes,todaySource,
   actual7Hours,
   last7Complete,last7MissingDays,last7IncompleteSubjectDays,last7MismatchedDays,last7InvalidDays,last7ExplicitZeroDays,
   recordedDays28,last28Ready,
   invalidLogs,invalidYpt,futureIgnored
  };
 }

 function aggregatePlan(state){
  const planHours=Object.fromEntries(SUBJECTS.map(s=>[s,0]));
  let invalid=false;
  const raw=isObj(state?.plan)?state.plan:null;
  if(!raw)return {planHours,totalPlanHours:0,valid:false,allPositive:false};
  for(const [k,v] of Object.entries(raw)){
   const examSub=mapSubject(k);
   if(!examSub)continue;
   const h=num(v);
   if(!Number.isFinite(h)||h<0){invalid=true;continue}
   planHours[examSub]+=h;
  }
  const totalPlanHours=SUBJECTS.reduce((s,k)=>s+planHours[k],0);
  const allPositive=SUBJECTS.every(s=>planHours[s]>0);
  return {planHours,totalPlanHours,valid:!invalid&&totalPlanHours>0,allPositive};
 }

 /* Uses future-excluded, duplicate-checked mistakes snapshot from queueInfo.
    Never returns 0 minutes when queue has shortfall, blocked OX items, or duplicate IDs. */
 function estimateReviewCost(asOf,queueInfo,costApi){
  if(queueInfo.status==='duplicate-ids'){
   return {ready:false,reason:'DUPLICATE_ITEM_ID',medianMinutes:null,p75Minutes:null,medianSeconds:null,p75Seconds:null,missingCount:queueInfo.duplicateIds.length,levels:{item:0,subject:0,global:0}};
  }
  if(queueInfo.status==='blocked-ox'){
   return {ready:false,reason:'BLOCKED_OX_ITEMS',medianMinutes:null,p75Minutes:null,medianSeconds:null,p75Seconds:null,missingCount:queueInfo.blockedOxDueCount,levels:{item:0,subject:0,global:0}};
  }
  if(queueInfo.status==='queue-shortfall'){
   return {ready:false,reason:'MANDATORY_QUEUE_SHORTFALL',medianMinutes:null,p75Minutes:null,medianSeconds:null,p75Seconds:null,missingCount:queueInfo.shortfallCount,levels:{item:0,subject:0,global:0}};
  }
  if(queueInfo.status==='target-met'&&queueInfo.queue.length===0){
   return {ready:true,reason:null,medianMinutes:0,p75Minutes:0,medianSeconds:0,p75Seconds:0,missingCount:0,levels:{item:0,subject:0,global:0}};
  }
  if(!costApi||typeof costApi.fit!=='function'){
   return {ready:false,reason:'MISSING_CAMO_COST',medianMinutes:null,p75Minutes:null,medianSeconds:null,p75Seconds:null,missingCount:queueInfo.queue.length,levels:{item:0,subject:0,global:0}};
  }
  const fitted=costApi.fit(queueInfo.sanitizedMistakes,asOf);
  let medianSeconds=0,p75Seconds=0,missingCount=0;
  const levels={item:0,subject:0,global:0};
  for(const item of queueInfo.queue){
   const est=fitted.estimate(item.id);
   if(!est||!Number.isFinite(est.seconds)||!Number.isFinite(est.p75Seconds)){
    missingCount++;
    continue;
   }
   medianSeconds+=est.seconds;
   p75Seconds+=est.p75Seconds;
   if(levels[est.level]!=null)levels[est.level]++;
  }
  if(missingCount>0){
   return {ready:false,reason:'MISSING_CAMO_COST',medianMinutes:null,p75Minutes:null,medianSeconds:null,p75Seconds:null,missingCount,levels};
  }
  return {
   ready:true,reason:null,
   medianSeconds,p75Seconds,
   medianMinutes:Math.ceil(medianSeconds/60),
   p75Minutes:Math.ceil(p75Seconds/60),
   missingCount:0,levels
  };
 }

 /* Score gap G_s = max(0, Target - M1 - maeMult*MAE) / Max, single exam kind only, score units unified. */
 function extractScoreGaps(state,asOf,kind,evidenceApi,maeMult=1){
  const bySubject={};
  const missingSubjects=[];
  if(!KINDS.includes(kind)||!evidenceApi||typeof evidenceApi.analyze!=='function'){
   return {ready:false,kind,maeMult,bySubject,missingSubjects:[...SUBJECTS]};
  }
  const report=evidenceApi.analyze(state,asOf);
  for(const s of SUBJECTS){
   const row=(report.series||[]).find(x=>x.kind===kind&&x.subject===s);
   const m1=row?.models?.M1?.score;
   const mae=row?.models?.M1?.points?.mae;
   const target=row?.targetScore;
   const max=CAPS[s];
   if(!row||!row.eligible||!Number.isFinite(m1)||!Number.isFinite(mae)||!Number.isFinite(target)){
    bySubject[s]={eligible:false,m1:null,mae:null,target:null,max,rawGap:null,G:null};
    missingSubjects.push(s);
    continue;
   }
   const rawGap=target-m1-maeMult*mae;
   const G=Math.max(0,rawGap)/max;
   bySubject[s]={eligible:true,m1,mae,target,max,rawGap,G,n:row.n,folds:row.folds,latestDate:row.latestDate};
  }
  return {ready:missingSubjects.length===0,kind,maeMult,bySubject,missingSubjects};
 }

 /* Aggregate V201.2 topics to official 5 subjects with equal topic weighting.
    LOO keeps the exact same valid-topic sample (all 4 metrics valid, >=3 valid topics, >=50% observed coverage). */
 function aggregateTopics(state,asOf,topicApi,excludeMetric=null){
  const bySubject={};
  const missingSubjects=[];
  if(!topicApi||typeof topicApi.analyze!=='function'){
   return {ready:false,bySubject,missingSubjects:[...SUBJECTS]};
  }
  const report=topicApi.analyze(state?.mistakes||[],asOf);
  const buckets=Object.fromEntries(SUBJECTS.map(s=>[s,[]]));
  for(const t of Array.isArray(report?.topics)?report.topics:[]){
   const examSub=mapSubject(t.subject);
   if(examSub)buckets[examSub].push(t);
  }
  const activeMetrics=excludeMetric?VULN_KEYS.filter(k=>k!==excludeMetric):VULN_KEYS;
  for(const s of SUBJECTS){
   const observed=buckets[s];
   const validValues=[];
   for(const t of observed){
    if(!t.ready)continue;
    const allFour=VULN_KEYS.every(k=>t.metrics?.[k]&&Number.isFinite(t.metrics[k].rate));
    if(!allFour)continue;
    let sum=0;
    for(const k of activeMetrics){
     const rate=t.metrics[k].rate/100;
     sum+=k==='recovered'?(1-rate):rate;
    }
    validValues.push(sum/activeMetrics.length);
   }
   const observedCount=observed.length;
   const validCount=validValues.length;
   const coverage=observedCount>0?validCount/observedCount:0;
   const ready=validCount>=3&&coverage>=0.5;
   const V=ready?validValues.reduce((a,b)=>a+b,0)/validCount:null;
   bySubject[s]={observedCount,validCount,coverage,ready,V};
   if(!ready)missingSubjects.push(s);
  }
  return {ready:missingSubjects.length===0,bySubject,missingSubjects};
 }

 /* Default additional-time min/max constraints: 50%~150% of A0 plan-proportional blocks,
    quantized to 30-min integers (ceil for 50% lower bound, floor for 150% upper bound).
    If infeasible after 30-min quantization (min>max or sumMin>K or sumMax<K), hold with INFEASIBLE_CONSTRAINTS. */
 function resolveConstraints(constraints,K,planHours){
  if(constraints&&isObj(constraints)){
   const minBlocks={},maxBlocks={};
   for(const s of SUBJECTS){
    const c=isObj(constraints[s])?constraints[s]:{};
    const lo=c.minBlocks===undefined?0:c.minBlocks;
    const hi=c.maxBlocks===undefined?K:c.maxBlocks;
    if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<0||hi<0||lo>hi){
     return {valid:false,source:'custom',ruleText:'사용자 지정 최소·최대 제약 형식 오류',reasons:['INFEASIBLE_CONSTRAINTS'],minBlocks,maxBlocks,sumMin:0,sumMax:0};
    }
    minBlocks[s]=lo;maxBlocks[s]=hi;
   }
   const sumMin=SUBJECTS.reduce((a,s)=>a+minBlocks[s],0);
   const sumMax=SUBJECTS.reduce((a,s)=>a+maxBlocks[s],0);
   const valid=sumMin<=K&&sumMax>=K;
   return {
    valid,source:'custom',
    ruleText:`사용자 지정 제약 (과목별 최소 합 ${sumMin*30}분, 최대 합 ${sumMax*30}분)`,
    reasons:valid?[]:['INFEASIBLE_CONSTRAINTS'],
    minBlocks,maxBlocks,sumMin,sumMax
   };
  }
  const pSum=SUBJECTS.reduce((a,s)=>a+Math.max(0,planHours?.[s]||0),0);
  if(pSum<=EPS||K<=0){
   return {valid:false,source:'default',ruleText:'기본 제약 산출 불가 (계획 합계 또는 추가 배분시간 부족)',reasons:['INFEASIBLE_CONSTRAINTS'],minBlocks:{},maxBlocks:{},sumMin:0,sumMax:0};
  }
  const minBlocks={},maxBlocks={};
  let pairConflict=false;
  for(const s of SUBJECTS){
   const base=K*(Math.max(0,planHours?.[s]||0)/pSum);
   const lo=base>0?Math.ceil(base*0.5-1e-12):0;
   const hi=base>0?Math.min(K,Math.floor(base*1.5+1e-12)):0;
   minBlocks[s]=lo;maxBlocks[s]=hi;
   if(lo>hi)pairConflict=true;
  }
  const sumMin=SUBJECTS.reduce((a,s)=>a+minBlocks[s],0);
  const sumMax=SUBJECTS.reduce((a,s)=>a+maxBlocks[s],0);
  const valid=!pairConflict&&sumMin<=K&&sumMax>=K;
  const ruleText=valid
   ?`기본 제약: A0 계획 비례 배분량의 50~150% (30분 정수화 · 최소 합 ${sumMin*30}분, 최대 합 ${sumMax*30}분)`
   :`기본 제약 실현 불가: A0 계획 비례 50~150%의 30분 정수화 충돌 (최소 합 ${sumMin*30}분, 최대 합 ${sumMax*30}분, 가용 ${K*30}분)`;
  return {
   valid,source:'default',ruleText,
   reasons:valid?[]:['INFEASIBLE_CONSTRAINTS'],
   minBlocks,maxBlocks,sumMin,sumMax
  };
 }

 /* Water-filling + Largest Remainder with explicit zero-weight guard, deterministic tie-breaking, and post-allocation invariant assertions.
    Note: useScoreTieBreak MUST be false for A0 (never use exam score info in A0 tie-breaking). */
 function allocateBlocks({weights,K,constraints=null,planHours=null,useScoreTieBreak=false,scoreTieValues=null}){
  if(!Number.isInteger(K)||K<=0){
   return {status:'hold',reasons:['INSUFFICIENT_BUDGET'],blocks:null,minutes:null,constraints:null};
  }
  const c=resolveConstraints(constraints,K,planHours||weights);
  if(!c.valid){
   return {status:'hold',reasons:c.reasons,blocks:null,minutes:null,constraints:c};
  }
  const x=Object.fromEntries(SUBJECTS.map(s=>[s,c.minBlocks[s]]));
  let remaining=K-c.sumMin;
  let active=SUBJECTS.filter(s=>x[s]<c.maxBlocks[s]);

  while(remaining>EPS&&active.length){
   const wSum=active.reduce((a,s)=>a+Math.max(0,weights[s]||0),0);
   if(wSum<=EPS){
    return {status:'hold',reasons:['ZERO_REMAINING_WEIGHT'],blocks:null,minutes:null,constraints:c};
   }
   let clamped=false;
   const nextActive=[];
   for(const s of active){
    const add=remaining*(Math.max(0,weights[s]||0)/wSum);
    if(x[s]+add>=c.maxBlocks[s]-1e-12){
     x[s]=c.maxBlocks[s];
     clamped=true;
    }else{
     nextActive.push(s);
    }
   }
   if(clamped){
    remaining=K-SUBJECTS.reduce((a,s)=>a+x[s],0);
    active=nextActive;
   }else{
    for(const s of active)x[s]+=remaining*(Math.max(0,weights[s]||0)/wSum);
    remaining=0;
   }
  }
  if(remaining>1e-6){
   return {status:'hold',reasons:['INFEASIBLE_CONSTRAINTS'],blocks:null,minutes:null,constraints:c};
  }

  const blocks={};
  const frac={};
  for(const s of SUBJECTS){
   blocks[s]=Math.min(c.maxBlocks[s],Math.max(c.minBlocks[s],Math.floor(x[s]+1e-12)));
   frac[s]=Math.max(0,x[s]-blocks[s]);
  }
  let remInt=K-SUBJECTS.reduce((a,s)=>a+blocks[s],0);
  if(remInt>0){
   const order=SUBJECTS.filter(s=>blocks[s]<c.maxBlocks[s]).sort((a,b)=>{
    if(Math.abs(frac[b]-frac[a])>EPS)return frac[b]-frac[a];
    if(Math.abs((weights[b]||0)-(weights[a]||0))>EPS)return (weights[b]||0)-(weights[a]||0);
    if(useScoreTieBreak&&scoreTieValues){
     const ga=scoreTieValues[a],gb=scoreTieValues[b];
     const fa=Number.isFinite(ga),fb=Number.isFinite(gb);
     if(fa!==fb)return fb?1:-1;
     if(fa&&fb&&Math.abs(gb-ga)>EPS)return gb-ga;
    }
    if(CAPS[b]!==CAPS[a])return CAPS[b]-CAPS[a];
    return SUBJECTS.indexOf(a)-SUBJECTS.indexOf(b);
   });
   for(let i=0;i<remInt&&i<order.length;i++)blocks[order[i]]++;
  }

  /* Post-allocation invariant assertions: integer sum == K and every subject within [minBlocks, maxBlocks]. */
  let checkSum=0;
  for(const s of SUBJECTS){
   const b=blocks[s];
   if(!Number.isInteger(b)||b<c.minBlocks[s]||b>c.maxBlocks[s]){
    throw new Error('Allocation constraint invariant violated for '+s);
   }
   checkSum+=b;
  }
  if(checkSum!==K){
   throw new Error('Allocation block sum invariant violated: '+checkSum+' !== '+K);
  }

  const minutes=Object.fromEntries(SUBJECTS.map(s=>[s,blocks[s]*30]));
  return {status:'ready',reasons:[],blocks,minutes,totalBlocks:K,totalMinutes:K*30,constraints:c};
 }

 function topSubjectOf(minutes){
  if(!minutes)return null;
  let best=SUBJECTS[0];
  for(const s of SUBJECTS)if(minutes[s]>minutes[best])best=s;
  return best;
 }

 function diffAlloc(baseMin,altMin){
  let maxDeltaMin=0,sumAbs=0;
  for(const s of SUBJECTS){
   const d=Math.abs((altMin[s]||0)-(baseMin[s]||0));
   if(d>maxDeltaMin)maxDeltaMin=d;
   sumAbs+=d;
  }
  return {
   maxDeltaMin,
   totalShiftMin:sumAbs/2,
   topSubjectStable:topSubjectOf(baseMin)===topSubjectOf(altMin)
  };
 }

 function runSensitivity({state,asOf,kind,K,availMin,constraints,plan,study,scores,topics,evidenceApi,topicApi,baseA2}){
  if(baseA2.status!=='ready'){
   return {status:'hold',reasons:baseA2.reasons,budget:[],mae:[],planDeficit:[],vulnerability:[],loo:[]};
  }
  const G=Object.fromEntries(SUBJECTS.map(s=>[s,scores.bySubject[s].G]));
  const D=Object.fromEntries(SUBJECTS.map(s=>[s,Math.max(0,1-study.actual7Hours[s]/plan.planHours[s])]));
  const V=Object.fromEntries(SUBJECTS.map(s=>[s,topics.bySubject[s].V]));
  const sampleCounts=Object.fromEntries(SUBJECTS.map(s=>[s,topics.bySubject[s].validCount]));

  const runCase=(id,label,gMap,dCoef,vCoef,kOverride=K)=>{
   const w=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]*(1+gMap[s])*(1+dCoef*D[s])*(1+vCoef*V[s])]));
   const res=allocateBlocks({weights:w,K:kOverride,constraints,planHours:plan.planHours,useScoreTieBreak:true,scoreTieValues:gMap});
   return {
    id,label,K:kOverride,status:res.status,reasons:res.reasons,minutes:res.minutes,
    ...(res.status==='ready'?diffAlloc(baseA2.minutes,res.minutes):{maxDeltaMin:null,totalShiftMin:null,topSubjectStable:null})
   };
  };

  /* 1. Available budget ±60m */
  const budgetRuns=[-60,0,60].map(delta=>{
   const altMin=Math.max(0,(availMin??K*30)+delta);
   const altK=Math.floor(altMin/30);
   return runCase('budget_'+(delta>=0?'plus':'minus')+Math.abs(delta),`가용시간 ${delta>=0?'+':''}${delta}분 (${altK*30}분)`,G,0.25,0.50,altK);
  });

  /* 2. MAE multiplier 0.5 / 1 / 1.5 */
  const maeRuns=[0.5,1,1.5].map(mult=>{
   const sc=extractScoreGaps(state,asOf,kind,evidenceApi,mult);
   const gAlt=Object.fromEntries(SUBJECTS.map(s=>[s,sc.bySubject[s].G]));
   return runCase('mae_'+mult,`MAE ×${mult}`,gAlt,0.25,0.50);
  });

  /* 3. Plan deficit coefficient 0 / 0.25 / 0.5 */
  const planDeficitRuns=[0,0.25,0.5].map(dc=>runCase('d_'+dc,`계획 미달 ×${dc}`,G,dc,0.50));

  /* 4. Vulnerability coefficient 0.25 / 0.5 / 0.75 */
  const vulnerabilityRuns=[0.25,0.5,0.75].map(vc=>runCase('v_'+vc,`취약도 ×${vc}`,G,0.25,vc));

  /* 5. Leave-One-Out (LOO) preserving the exact same valid-topic sample */
  const looDefs=[
   {id:'drop_G',label:'성적 격차(G) 제외',type:'G'},
   {id:'drop_D',label:'계획 미달(D) 제외',type:'D'},
   {id:'drop_persistent',label:'지속 취약 제외',type:'metric',metric:'persistent'},
   {id:'drop_forgot',label:'망각 주의 제외',type:'metric',metric:'forgot'},
   {id:'drop_unstable',label:'불안정 제외',type:'metric',metric:'unstable'},
   {id:'drop_recovered',label:'비회복(1-회복) 제외',type:'metric',metric:'recovered'}
  ];
  const looRuns=looDefs.map(def=>{
   let gMap=G,dMap=D,vMap=V,looSamples=sampleCounts;
   if(def.type==='G')gMap=Object.fromEntries(SUBJECTS.map(s=>[s,0]));
   else if(def.type==='D')dMap=Object.fromEntries(SUBJECTS.map(s=>[s,0]));
   else{
    const subTopics=aggregateTopics(state,asOf,topicApi,def.metric);
    if(!subTopics.ready)return {id:def.id,label:def.label,status:'hold',minutes:null,maxDeltaMin:null,totalShiftMin:null,topSubjectStable:null,sampleCounts:null};
    vMap=Object.fromEntries(SUBJECTS.map(s=>[s,subTopics.bySubject[s].V]));
    looSamples=Object.fromEntries(SUBJECTS.map(s=>[s,subTopics.bySubject[s].validCount]));
   }
   const w=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]*(1+gMap[s])*(1+0.25*dMap[s])*(1+0.50*vMap[s])]));
   const res=allocateBlocks({weights:w,K,constraints,planHours:plan.planHours,useScoreTieBreak:true,scoreTieValues:gMap});
   return {
    id:def.id,label:def.label,status:res.status,minutes:res.minutes,sampleCounts:looSamples,
    ...(res.status==='ready'?diffAlloc(baseA2.minutes,res.minutes):{maxDeltaMin:null,totalShiftMin:null,topSubjectStable:null})
   };
  });

  return {status:'ready',sampleCounts,budget:budgetRuns,mae:maeRuns,planDeficit:planDeficitRuns,vulnerability:vulnerabilityRuns,loo:looRuns};
 }

 function allocate({state,asOf,kind='기출',constraints=null,dailyBudgetHours=null,todayStudyConfirmed=false,deps={},priorityMode,activeReviewId}={}){
  if(!isObj(state)||!validDay(asOf)){
   return {mode:'read-only',status:'hold',reasons:['INVALID_INPUT'],asOf:asOf||null};
  }
  const budgetH=dailyBudgetHours!==null&&dailyBudgetHours!==undefined?num(dailyBudgetHours):num(state.dailyStudyBudgetHours);
  if(!Number.isFinite(budgetH)||budgetH<6||budgetH>16){
   return {mode:'read-only',status:'hold',reasons:['INVALID_INPUT'],asOf};
  }
  const budgetMinutes=Math.round(budgetH*60);
  const evidenceApi=deps.evidence||(typeof globalThis!=='undefined'?globalThis.CPA_D_EVIDENCE:null);
  const topicApi=deps.topics||(typeof globalThis!=='undefined'?globalThis.CPA_TOPIC_ANALYSIS:null);
  const costApi=deps.reviewCost||(typeof globalThis!=='undefined'?globalThis.CPA_CAMO_ReviewCost:null);

  const plan=aggregatePlan(state);
  const study=analyzeStudyHistory(state,asOf,todayStudyConfirmed);
  const queue=buildMandatoryQueue(state,asOf,{priorityMode,activeReviewId});
  const reviewCost=estimateReviewCost(asOf,queue,costApi);
  const scores=extractScoreGaps(state,asOf,kind,evidenceApi,1);
  const topics=aggregateTopics(state,asOf,topicApi,null);

  const budgetReady=study.todayConfirmed&&reviewCost.ready;
  const availMedianMin=budgetReady?Math.max(0,budgetMinutes-study.todayMinutes-reviewCost.medianMinutes):null;
  const availP75Min=budgetReady?Math.max(0,budgetMinutes-study.todayMinutes-reviewCost.p75Minutes):null;
  const K_median=availMedianMin!==null?Math.floor(availMedianMin/30):0;
  const K_p75=availP75Min!==null?Math.floor(availP75Min/30):0;

  const baseReasons=[];
  if(!plan.valid)baseReasons.push('MISSING_PLAN');
  if(!study.todayConfirmed)baseReasons.push('UNCONFIRMED_TODAY_STUDY');
  if(!reviewCost.ready)baseReasons.push(reviewCost.reason||'MISSING_CAMO_COST');

  function runSuite(K){
   const appliedConstraints=K>0?resolveConstraints(constraints,K,plan.planHours):null;
   const a0Reasons=[...baseReasons];
   let A0;
   if(a0Reasons.length){
    A0={role:'default',status:'hold',reasons:a0Reasons,weights:null,blocks:null,minutes:null,constraints:appliedConstraints};
   }else{
    const w0=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]]));
    const res=allocateBlocks({weights:w0,K,constraints,planHours:plan.planHours,useScoreTieBreak:false});
    A0={role:'default',...res,weights:w0};
   }

   const a1Reasons=[...baseReasons];
   if(!plan.allPositive)a1Reasons.push('MISSING_SUBJECT_PLAN');
   if(!study.last7Complete)a1Reasons.push('INCOMPLETE_LAST_7_DAYS');
   if(!study.last28Ready)a1Reasons.push('INSUFFICIENT_28D_HISTORY');
   if(!scores.ready)a1Reasons.push('MISSING_SCORE_SERIES');

   let A1,w1=null,G=null,D=null;
   if(a1Reasons.length){
    A1={role:'comparison-only',status:'hold',reasons:a1Reasons,weights:null,blocks:null,minutes:null,constraints:appliedConstraints};
   }else{
    G=Object.fromEntries(SUBJECTS.map(s=>[s,scores.bySubject[s].G]));
    D=Object.fromEntries(SUBJECTS.map(s=>[s,Math.max(0,1-study.actual7Hours[s]/plan.planHours[s])]));
    w1=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]*(1+G[s])*(1+0.25*D[s])]));
    const res=allocateBlocks({weights:w1,K,constraints,planHours:plan.planHours,useScoreTieBreak:true,scoreTieValues:G});
    A1={role:'comparison-only',...res,weights:w1,factors:{G,D}};
   }

   const a2Reasons=[...a1Reasons];
   if(!topics.ready)a2Reasons.push('MISSING_TOPIC_METRICS');
   let A2;
   if(a2Reasons.length){
    A2={role:'comparison-only',status:'hold',reasons:a2Reasons,weights:null,blocks:null,minutes:null,constraints:appliedConstraints};
   }else{
    const V=Object.fromEntries(SUBJECTS.map(s=>[s,topics.bySubject[s].V]));
    const w2=Object.fromEntries(SUBJECTS.map(s=>[s,w1[s]*(1+0.50*V[s])]));
    const res=allocateBlocks({weights:w2,K,constraints,planHours:plan.planHours,useScoreTieBreak:true,scoreTieValues:G});
    A2={role:'comparison-only',...res,weights:w2,factors:{G,D,V}};
   }

   return {K,allocatableMinutes:K*30,constraints:appliedConstraints,A0,A1,A2};
  }

  const median=runSuite(K_median);
  const p75=runSuite(K_p75);
  const sensitivity=runSensitivity({
   state,asOf,kind,K:K_median,availMin:availMedianMin,constraints,
   plan,study,scores,topics,evidenceApi,topicApi,baseA2:median.A2
  });

  return {
   mode:'read-only',
   asOf,kind,
   planBasisNote:'현재 주간 계획(state.plan) 기준 비교입니다. 과거 시점 계획 변경 이력은 반영하지 않습니다.',
   subjects:SUBJECTS,
   budget:{
    dailyBudgetHours:budgetH,
    dailyBudgetMinutes:budgetMinutes,
    todayConfirmed:study.todayConfirmed,
    todayMinutes:study.todayConfirmed?Math.round(study.todayMinutes):null,
    todaySource:study.todaySource,
    reviewMedianMinutes:reviewCost.medianMinutes,
    reviewP75Minutes:reviewCost.p75Minutes,
    availableMedianMinutes:availMedianMin!==null?Math.floor(availMedianMin):null,
    availableP75Minutes:availP75Min!==null?Math.floor(availP75Min):null,
    unallocatedMedianBuffer:availMedianMin!==null?Math.floor(availMedianMin)-K_median*30:null,
    unallocatedP75Buffer:availP75Min!==null?Math.floor(availP75Min)-K_p75*30:null
   },
   inputs:{plan,study,queue:{...queue,sanitizedMistakes:undefined},reviewCost,scores,topics},
   models:median,
   p75Comparison:p75,
   sensitivity
  };
 }

 const api=Object.freeze({
  SUBJECTS,CAPS,KINDS,SUBJECT_EXAM_MAP,VULN_KEYS,
  buildMandatoryQueue,analyzeStudyHistory,aggregatePlan,
  estimateReviewCost,extractScoreGaps,aggregateTopics,
  resolveConstraints,allocateBlocks,allocate
 });
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else if(typeof window!=='undefined')window.CPA_STUDY_ALLOCATOR=api;
})();
