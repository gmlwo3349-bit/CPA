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
 const CPA_V250_START='2026-12-09';
 const VULN_KEYS=Object.freeze(['persistent','forgot','unstable','recovered']);
 const EPS=1e-9;

 const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const num=x=>typeof x==='number'?x:typeof x==='string'&&x.trim()!==''?Number(x):NaN;
 const str=x=>typeof x==='string'?x.trim():'';
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const dayNum=d=>Date.parse(d+'T00:00:00Z')/86400000;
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

 function needsOX(m){
  if(!m||typeof m!=='object')return false;
  const isOx=m.type==='OX'||m.format==='OX'||m.isOX===true||m.questionType==='OX'||(typeof m.oxAnswer==='string'&&m.oxAnswer.trim()!=='');
  if(!isOx)return false;
  const ans=str(m.oxAnswer||m.answer||'').toUpperCase();
  return ans!=='O'&&ans!=='X';
 }

 function historyUpTo(m,asOf){
  return (Array.isArray(m?.reviewHistory)?m.reviewHistory:[]).filter(h=>h&&validDay(h.date)&&h.date<=asOf);
 }

 function lastSeenUpTo(m,asOf){
  let last=validDay(m?.lastReview)&&m.lastReview<=asOf?m.lastReview:'';
  for(const h of historyUpTo(m,asOf))if(h.date>last)last=h.date;
  return last;
 }

 /* Read-only mirror of mandatory daily review queue (regular due + v125 mandatory supplement; excludes opt-in extra practice). */
 function buildMandatoryQueue(state,asOf){
  const mistakes=Array.isArray(state?.mistakes)?state.mistakes:[];
  const target=dailyTargetFor(state,asOf);
  const v125=asOf>=CPA_V125_START;
  let uniqueDone=0;
  const eligible=[];
  for(const m of mistakes){
   if(isSample(m)||itemRegisteredAfter(m,asOf))continue;
   const id=str(m.id==null?'':String(m.id));
   if(!id)continue;
   const hist=historyUpTo(m,asOf);
   const seenToday=hist.some(h=>h.date===asOf);
   if(seenToday)uniqueDone++;
   eligible.push({m,id,hist,seenToday});
  }
  const mandatoryDone=Math.min(uniqueDone,target);
  const mandatoryRemaining=Math.max(0,target-uniqueDone);
  if(mandatoryRemaining===0){
   return {target,uniqueDone,mandatoryDone,mandatoryRemaining:0,dueCount:0,supplementCount:0,shortfallCount:0,queue:[]};
  }
  const due=[];
  const dueIds=new Set();
  for(const e of eligible){
   const nextRev=validDay(e.m.nextReview)?e.m.nextReview:'';
   const isDue=!!nextRev&&nextRev<=asOf;
   if(!isDue||needsOX(e.m)||e.seenToday)continue;
   due.push(e);
   dueIds.add(e.id);
  }
  due.sort((a,b)=>(a.m.nextReview||'9999').localeCompare(b.m.nextReview||'9999')||a.id.localeCompare(b.id));
  const supplement=[];
  if(v125){
   for(const e of eligible){
    if(dueIds.has(e.id)||e.seenToday||needsOX(e.m))continue;
    const last=lastSeenUpTo(e.m,asOf);
    if(last&&dayDiff(last,asOf)<2)continue;
    supplement.push({e,last});
   }
   supplement.sort((a,b)=>a.last.localeCompare(b.last)||(a.e.m.nextReview||'9999').localeCompare(b.e.m.nextReview||'9999')||stableHash(asOf,a.e.id)-stableHash(asOf,b.e.id)||a.e.id.localeCompare(b.e.id));
  }
  const combined=due.concat(supplement.map(x=>x.e));
  const selected=combined.slice(0,mandatoryRemaining);
  const dueCount=Math.min(due.length,selected.length);
  const supplementCount=Math.max(0,selected.length-dueCount);
  const shortfallCount=Math.max(0,mandatoryRemaining-selected.length);
  return {
   target,uniqueDone,mandatoryDone,mandatoryRemaining,
   dueCount,supplementCount,shortfallCount,
   queue:selected.map(x=>({id:x.id,subject:mapSubject(x.m.subject)||str(x.m.subject)}))
  };
 }

 /* Aggregate YPT daily totals (priority) and subject logs without future leakage or double-counting. */
 function analyzeStudyHistory(state,asOf){
  const yptByDay=new Map();
  const logsByDay=new Map();
  const logsByDaySubject=new Map();
  let invalidLogs=0,invalidYpt=0,futureIgnored=0;

  for(const r of Array.isArray(state?.yptDaily)?state.yptDaily:[]){
   if(!r||!validDay(r.date)){invalidYpt++;continue}
   if(r.date>asOf){futureIgnored++;continue}
   const sec=num(r.seconds);
   if(!Number.isFinite(sec)||sec<0||sec>86400){invalidYpt++;continue}
   yptByDay.set(r.date,(yptByDay.get(r.date)||0)+sec);
  }

  for(const r of Array.isArray(state?.logs)?state.logs:[]){
   if(!r||!validDay(r.date)){invalidLogs++;continue}
   if(r.date>asOf){futureIgnored++;continue}
   const mins=num(r.minutes);
   const examSub=mapSubject(r.subject);
   if(!Number.isFinite(mins)||mins<0||mins>1440||!examSub){invalidLogs++;continue}
   const sec=mins*60;
   logsByDay.set(r.date,(logsByDay.get(r.date)||0)+sec);
   if(!logsByDaySubject.has(r.date))logsByDaySubject.set(r.date,Object.fromEntries(SUBJECTS.map(s=>[s,0])));
   logsByDaySubject.get(r.date)[examSub]+=sec;
  }

  function dayTotalSeconds(d){
   if(yptByDay.has(d))return {seconds:yptByDay.get(d),source:'yptDaily'};
   if(d>=YPT_DAILY_AUTO_FROM&&logsByDay.has(d))return {seconds:logsByDay.get(d),source:'logs'};
   return {seconds:0,source:'none'};
  }

  /* Today's already logged study time (YPT daily priority, never double-counted with logs). */
  const todayTotal=dayTotalSeconds(asOf);
  const todayMinutes=todayTotal.seconds/60;

  /* Completed last 7 days: [asOf-7 .. asOf-1]. Check completeness of daily total & subject logs. */
  const actual7Hours=Object.fromEntries(SUBJECTS.map(s=>[s,0]));
  const last7MissingDays=[];
  const last7IncompleteSubjectDays=[];
  const last7MismatchedDays=[];
  for(let k=7;k>=1;k--){
   const d=addDays(asOf,-k);
   const tot=dayTotalSeconds(d);
   const subSec=logsByDay.get(d)||0;
   if(tot.seconds<=0){
    last7MissingDays.push(d);
    continue;
   }
   if(subSec<=0){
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
  const last7Complete=last7MissingDays.length===0&&last7IncompleteSubjectDays.length===0&&last7MismatchedDays.length===0;

  /* Completed last 28 days: [asOf-28 .. asOf-1]. Require >= 14 days with positive recorded time. */
  let recordedDays28=0;
  for(let k=28;k>=1;k--){
   const d=addDays(asOf,-k);
   if(dayTotalSeconds(d).seconds>0)recordedDays28++;
  }
  const last28Ready=recordedDays28>=14;

  return {
   todayMinutes,todaySource:todayTotal.source,
   actual7Hours,
   last7Complete,last7MissingDays,last7IncompleteSubjectDays,last7MismatchedDays,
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

 function estimateReviewCost(state,asOf,queueInfo,costApi){
  if(queueInfo.queue.length===0){
   return {ready:true,medianMinutes:0,p75Minutes:0,medianSeconds:0,p75Seconds:0,missingCount:0,levels:{item:0,subject:0,global:0}};
  }
  if(!costApi||typeof costApi.fit!=='function'){
   return {ready:false,medianMinutes:null,p75Minutes:null,medianSeconds:null,p75Seconds:null,missingCount:queueInfo.queue.length,levels:{item:0,subject:0,global:0}};
  }
  const fitted=costApi.fit(state?.mistakes||[],asOf);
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
   return {ready:false,medianMinutes:null,p75Minutes:null,medianSeconds:null,p75Seconds:null,missingCount,levels};
  }
  return {
   ready:true,
   medianSeconds,p75Seconds,
   medianMinutes:Math.ceil(medianSeconds/60),
   p75Minutes:Math.ceil(p75Seconds/60),
   missingCount:0,levels
  };
 }

 /* Score gap G_s = max(0, Target - M1 - MAE) / Max, single exam kind only, score units unified. */
 function extractScoreGaps(state,asOf,kind,evidenceApi){
  const bySubject={};
  const missingSubjects=[];
  if(!KINDS.includes(kind)||!evidenceApi||typeof evidenceApi.analyze!=='function'){
   return {ready:false,kind,bySubject,missingSubjects:[...SUBJECTS]};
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
   const rawGap=target-m1-mae;
   const G=Math.max(0,rawGap)/max;
   bySubject[s]={eligible:true,m1,mae,target,max,rawGap,G,n:row.n,folds:row.folds,latestDate:row.latestDate};
  }
  return {ready:missingSubjects.length===0,kind,bySubject,missingSubjects};
 }

 /* Aggregate V201.2 topics to official 5 subjects with equal topic weighting.
    Requires: all 4 metrics valid per topic, >= 3 valid topics per subject, and >= 50% of observed topics valid. */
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

 function normalizeConstraints(constraints,K){
  const minBlocks={},maxBlocks={};
  const reasons=[];
  for(const s of SUBJECTS){
   const c=isObj(constraints?.[s])?constraints[s]:{};
   const lo=c.minBlocks===undefined?0:c.minBlocks;
   const hi=c.maxBlocks===undefined?K:c.maxBlocks;
   if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<0||hi<0||lo>hi){
    reasons.push('INFEASIBLE_CONSTRAINTS');
    return {valid:false,reasons:['INFEASIBLE_CONSTRAINTS'],minBlocks,maxBlocks};
   }
   minBlocks[s]=lo;
   maxBlocks[s]=hi;
  }
  const sumMin=SUBJECTS.reduce((a,s)=>a+minBlocks[s],0);
  const sumMax=SUBJECTS.reduce((a,s)=>a+maxBlocks[s],0);
  if(sumMin>K||sumMax<K)reasons.push('INFEASIBLE_CONSTRAINTS');
  return {valid:reasons.length===0,reasons,minBlocks,maxBlocks,sumMin,sumMax};
 }

 /* Water-filling + Largest Remainder with explicit zero-weight guard and deterministic tie-breaking.
    Note: useScoreTieBreak MUST be false for A0 (never use exam score info in A0 tie-breaking). */
 function allocateBlocks({weights,K,constraints,useScoreTieBreak=false,scoreTieValues=null}){
  if(!Number.isInteger(K)||K<=0){
   return {status:'hold',reasons:['INSUFFICIENT_BUDGET'],blocks:null,minutes:null};
  }
  const c=normalizeConstraints(constraints,K);
  if(!c.valid){
   return {status:'hold',reasons:c.reasons,blocks:null,minutes:null};
  }
  const x=Object.fromEntries(SUBJECTS.map(s=>[s,c.minBlocks[s]]));
  let remaining=K-c.sumMin;
  let active=SUBJECTS.filter(s=>x[s]<c.maxBlocks[s]);

  while(remaining>EPS&&active.length){
   const wSum=active.reduce((a,s)=>a+Math.max(0,weights[s]||0),0);
   if(wSum<=EPS){
    return {status:'hold',reasons:['ZERO_REMAINING_WEIGHT'],blocks:null,minutes:null};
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
   return {status:'hold',reasons:['INFEASIBLE_CONSTRAINTS'],blocks:null,minutes:null};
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
  const minutes=Object.fromEntries(SUBJECTS.map(s=>[s,blocks[s]*30]));
  return {status:'ready',reasons:[],blocks,minutes,totalBlocks:K,totalMinutes:K*30};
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

 function runSensitivity({state,asOf,K,constraints,plan,study,scores,topics,topicApi,baseA2}){
  if(baseA2.status!=='ready')return {status:'hold',reasons:baseA2.reasons,weights:[],loo:[]};
  const G=Object.fromEntries(SUBJECTS.map(s=>[s,scores.bySubject[s].G]));
  const D=Object.fromEntries(SUBJECTS.map(s=>[s,Math.max(0,1-study.actual7Hours[s]/plan.planHours[s])]));
  const V=Object.fromEntries(SUBJECTS.map(s=>[s,topics.bySubject[s].V]));

  const profiles=[
   {id:'base',label:'기본 (D×0.25, V×0.50)',dCoef:0.25,vCoef:0.50},
   {id:'vLow',label:'취약 약화 (D×0.25, V×0.25)',dCoef:0.25,vCoef:0.25},
   {id:'vHigh',label:'취약 강조 (D×0.25, V×0.75)',dCoef:0.25,vCoef:0.75},
   {id:'dHigh',label:'계획이행 강조 (D×0.50, V×0.50)',dCoef:0.50,vCoef:0.50}
  ];
  const weightRuns=profiles.map(p=>{
   const w=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]*(1+G[s])*(1+p.dCoef*D[s])*(1+p.vCoef*V[s])]));
   const res=allocateBlocks({weights:w,K,constraints,useScoreTieBreak:true,scoreTieValues:G});
   return {
    ...p,status:res.status,minutes:res.minutes,
    ...(res.status==='ready'?diffAlloc(baseA2.minutes,res.minutes):{maxDeltaMin:null,totalShiftMin:null,topSubjectStable:null})
   };
  });

  const looDefs=[
   {id:'drop_G',label:'성적 격차(G) 제외',type:'G'},
   {id:'drop_D',label:'계획 부족(D) 제외',type:'D'},
   {id:'drop_persistent',label:'지속 취약 제외',type:'metric',metric:'persistent'},
   {id:'drop_forgot',label:'망각 주의 제외',type:'metric',metric:'forgot'},
   {id:'drop_unstable',label:'불안정 제외',type:'metric',metric:'unstable'},
   {id:'drop_recovered',label:'비회복(1-회복) 제외',type:'metric',metric:'recovered'}
  ];
  const looRuns=looDefs.map(def=>{
   let gMap=G,dMap=D,vMap=V;
   if(def.type==='G')gMap=Object.fromEntries(SUBJECTS.map(s=>[s,0]));
   else if(def.type==='D')dMap=Object.fromEntries(SUBJECTS.map(s=>[s,0]));
   else{
    const subTopics=aggregateTopics(state,asOf,topicApi,def.metric);
    if(!subTopics.ready)return {id:def.id,label:def.label,status:'hold',minutes:null,maxDeltaMin:null,totalShiftMin:null,topSubjectStable:null};
    vMap=Object.fromEntries(SUBJECTS.map(s=>[s,subTopics.bySubject[s].V]));
   }
   const w=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]*(1+gMap[s])*(1+0.25*dMap[s])*(1+0.50*vMap[s])]));
   const res=allocateBlocks({weights:w,K,constraints,useScoreTieBreak:true,scoreTieValues:gMap});
   return {
    id:def.id,label:def.label,status:res.status,minutes:res.minutes,
    ...(res.status==='ready'?diffAlloc(baseA2.minutes,res.minutes):{maxDeltaMin:null,totalShiftMin:null,topSubjectStable:null})
   };
  });
  return {status:'ready',weights:weightRuns,loo:looRuns};
 }

 function allocate({state,asOf,kind='기출',constraints=null,dailyBudgetHours=null,deps={}}={}){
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
  const study=analyzeStudyHistory(state,asOf);
  const queue=buildMandatoryQueue(state,asOf);
  const reviewCost=estimateReviewCost(state,asOf,queue,costApi);
  const scores=extractScoreGaps(state,asOf,kind,evidenceApi);
  const topics=aggregateTopics(state,asOf,topicApi,null);

  const availMedianMin=reviewCost.ready?Math.max(0,budgetMinutes-study.todayMinutes-reviewCost.medianMinutes):null;
  const availP75Min=reviewCost.ready?Math.max(0,budgetMinutes-study.todayMinutes-reviewCost.p75Minutes):null;
  const K_median=availMedianMin!==null?Math.floor(availMedianMin/30):0;
  const K_p75=availP75Min!==null?Math.floor(availP75Min/30):0;

  const baseReasons=[];
  if(!plan.valid)baseReasons.push('MISSING_PLAN');
  if(!reviewCost.ready)baseReasons.push('MISSING_CAMO_COST');

  function runSuite(K){
   const a0Reasons=[...baseReasons];
   let A0;
   if(a0Reasons.length){
    A0={role:'default',status:'hold',reasons:a0Reasons,weights:null,blocks:null,minutes:null};
   }else{
    const w0=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]]));
    const res=allocateBlocks({weights:w0,K,constraints,useScoreTieBreak:false});
    A0={role:'default',...res,weights:w0};
   }

   const a1Reasons=[...baseReasons];
   if(!plan.allPositive)a1Reasons.push('MISSING_SUBJECT_PLAN');
   if(!study.last7Complete)a1Reasons.push('INCOMPLETE_LAST_7_DAYS');
   if(!study.last28Ready)a1Reasons.push('INSUFFICIENT_28D_HISTORY');
   if(!scores.ready)a1Reasons.push('MISSING_SCORE_SERIES');

   let A1,w1=null,G=null,D=null;
   if(a1Reasons.length){
    A1={role:'comparison-only',status:'hold',reasons:a1Reasons,weights:null,blocks:null,minutes:null};
   }else{
    G=Object.fromEntries(SUBJECTS.map(s=>[s,scores.bySubject[s].G]));
    D=Object.fromEntries(SUBJECTS.map(s=>[s,Math.max(0,1-study.actual7Hours[s]/plan.planHours[s])]));
    w1=Object.fromEntries(SUBJECTS.map(s=>[s,plan.planHours[s]*(1+G[s])*(1+0.25*D[s])]));
    const res=allocateBlocks({weights:w1,K,constraints,useScoreTieBreak:true,scoreTieValues:G});
    A1={role:'comparison-only',...res,weights:w1,factors:{G,D}};
   }

   const a2Reasons=[...a1Reasons];
   if(!topics.ready)a2Reasons.push('MISSING_TOPIC_METRICS');
   let A2;
   if(a2Reasons.length){
    A2={role:'comparison-only',status:'hold',reasons:a2Reasons,weights:null,blocks:null,minutes:null};
   }else{
    const V=Object.fromEntries(SUBJECTS.map(s=>[s,topics.bySubject[s].V]));
    const w2=Object.fromEntries(SUBJECTS.map(s=>[s,w1[s]*(1+0.50*V[s])]));
    const res=allocateBlocks({weights:w2,K,constraints,useScoreTieBreak:true,scoreTieValues:G});
    A2={role:'comparison-only',...res,weights:w2,factors:{G,D,V}};
   }

   return {K,allocatableMinutes:K*30,A0,A1,A2};
  }

  const median=runSuite(K_median);
  const p75=runSuite(K_p75);
  const sensitivity=runSensitivity({state,asOf,K:K_median,constraints,plan,study,scores,topics,topicApi,baseA2:median.A2});

  return {
   mode:'read-only',
   asOf,kind,
   planBasisNote:'현재 주간 계획(state.plan) 기준 비교입니다. 과거 시점 계획 변경 이력은 반영하지 않습니다.',
   subjects:SUBJECTS,
   budget:{
    dailyBudgetHours:budgetH,
    dailyBudgetMinutes:budgetMinutes,
    todayMinutes:Math.round(study.todayMinutes),
    todaySource:study.todaySource,
    reviewMedianMinutes:reviewCost.medianMinutes,
    reviewP75Minutes:reviewCost.p75Minutes,
    availableMedianMinutes:availMedianMin!==null?Math.floor(availMedianMin):null,
    availableP75Minutes:availP75Min!==null?Math.floor(availP75Min):null,
    unallocatedMedianBuffer:availMedianMin!==null?Math.floor(availMedianMin)-K_median*30:null,
    unallocatedP75Buffer:availP75Min!==null?Math.floor(availP75Min)-K_p75*30:null
   },
   inputs:{plan,study,queue,reviewCost,scores,topics},
   models:median,
   p75Comparison:p75,
   sensitivity
  };
 }

 const api=Object.freeze({
  SUBJECTS,CAPS,KINDS,SUBJECT_EXAM_MAP,VULN_KEYS,
  buildMandatoryQueue,analyzeStudyHistory,aggregatePlan,
  estimateReviewCost,extractScoreGaps,aggregateTopics,
  allocateBlocks,allocate
 });
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else if(typeof window!=='undefined')window.CPA_STUDY_ALLOCATOR=api;
})();
