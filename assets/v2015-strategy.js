/* V201.5. Descriptive statistics only. No score forecasts or storage access. */
(()=>{
 'use strict';
 const list=x=>Array.isArray(x)?x:[];
 const real=x=>x&&x.sample!==true&&x.sample!=='예'&&!x.synthetic&&!x.isSynthetic&&x.source!=='synthetic';
 const numeric=x=>typeof x==='number'||(typeof x==='string'&&x.trim())?Number(x):NaN;
 const sum=a=>a.reduce((s,n)=>s+n,0);
 const idOf=r=>String(r.id??'').trim();
 function duplicates(rows){
  const seen=new Set(),bad=new Set();
  for(const r of rows){
   const id=idOf(r);
   if(!id)continue;
   if(seen.has(id))bad.add(id);
   seen.add(id);
  }
  return bad;
 }
 function quantile(sorted,p){
  const pos=(sorted.length-1)*p,i=Math.floor(pos);
  return sorted[i]+(sorted[Math.ceil(pos)]-sorted[i])*(pos-i);
 }
 function checkRules({subjects,caps,cuts,periods},evidence){
  const names=periods.flatMap(p=>p.names);
  return subjects.length===Object.keys(evidence.CAPS).length&&names.length===subjects.length&&
   new Set(names).size===names.length&&new Set(subjects).size===subjects.length&&
   subjects.every(s=>names.includes(s)&&caps[s]===evidence.CAPS[s]&&cuts[s]>0&&cuts[s]<=caps[s])&&
   periods.every(p=>Number.isInteger(p.limit)&&p.limit>0);
 }
 function scores(data,kind,asOf,rules,evidence){
  const {subjects,caps,cuts}=rules;
  const input=list(data.scores).filter(r=>real(r)&&r.kind===kind&&subjects.includes(r.subject)&&
   evidence.validDay(r.date)&&r.date<=asOf);
  const bad=duplicates(input);
  // Reserve each first date even when its score is missing or its ID conflicts.
  const dates=new Map(),blocked=new Set();
  const key=(s,round)=>JSON.stringify([s,round]);
  for(const r of input){
   const round=typeof r.examRound==='string'?r.examRound.trim().replace(/\s+/g,' ').toLowerCase():'';
   if(!round)continue;
   const k=key(r.subject,round);
   if(!dates.has(k)||dates.get(k)>r.date)dates.set(k,r.date);
   if(bad.has(idOf(r)))blocked.add(JSON.stringify([k,r.date]));
  }
  const result=evidence.scoreRows({scores:input},asOf);
  const first=result.first.filter(r=>{
   const k=key(r.subject,r.round);
   return dates.get(k)===r.date&&!blocked.has(JSON.stringify([k,r.date]));
  });
  const byPaper=new Map();
  for(const r of first){
   const k=JSON.stringify([r.date,r.round]);
   if(!byPaper.has(k))byPaper.set(k,{date:r.date,round:r.round,points:{}});
   byPaper.get(k).points[r.subject]=r.score;
  }
  const papers=[...byPaper.values()].filter(p=>subjects.every(s=>Number.isFinite(p.points[s])));
  for(const p of papers){
   p.total=sum(subjects.map(s=>p.points[s]));
   p.below=subjects.filter(s=>p.points[s]<cuts[s]);
  }
  papers.sort((a,b)=>b.date.localeCompare(a.date)||a.round.localeCompare(b.round));
  const latest=papers[0]??null;
  const stats=subjects.map(subject=>{
   const values=first.filter(r=>r.subject===subject).map(r=>r.score).sort((a,b)=>a-b);
   const cap=caps[subject],cut=cuts[subject],n=values.length;
   const goal=numeric(data.examTargets?.[subject]);
   const target=goal>=0&&goal<=cap?goal:null;
   const median=n?quantile(values,.5):null,p25=n>=2?quantile(values,.25):null;
   const {ordered}=evidence.independent(first.filter(r=>r.subject===subject));
   const forecast=evidence.forecast(ordered,asOf,subject).models.M1.score;
   return {subject,cap,cut,n,target,median,p25,forecast,iqr:n>=2?quantile(values,.75)-p25:null,
    gap:n&&target!==null?target-median:null,margin:p25===null?null:p25-cut,
    below:values.filter(v=>v<cut).length};
  });
  const target=stats.every(s=>s.target!==null)?sum(stats.map(s=>s.target)):null;
  // One change at a time, keeping the other observed subjects on the same paper fixed.
  const combinations=latest&&target!==null?stats.map(({subject,cut,cap,target:goal})=>{
   const observed=latest.points[subject],rest=latest.total-observed;
   const required=Math.max(cut,target-rest);
   const otherBelow=latest.below.filter(s=>s!==subject);
   return {subject,observed,total:rest+goal,required,possible:required<=cap,otherBelow,
    cutsMet:goal>=cut&&otherBelow.length===0};
  }):[];
  // Nearest ranks preserve the observed joint score vector, including ties.
  const ranked=papers.slice().sort((a,b)=>a.total-b.total);
  const scenarios=ranked.length>=5?[.25,.5,.75].map(p=>ranked[Math.ceil(ranked.length*p)-1]):[];
  return {stats,target,cap:sum(stats.map(s=>s.cap)),latest,combinations,scenarios,
   complete:papers.length,partial:byPaper.size-papers.length,excluded:input.length-first.length};
 }

 function timers(records,deleted,asOf,periods,camo){
  if(!Array.isArray(records)||!deleted||typeof deleted!=='object'||Array.isArray(deleted))return null;
  const eligible=records.filter(r=>real(r)&&typeof r.id==='string'&&idOf(r)&&!deleted[r.id]&&
   typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt))&&camo.localDay(new Date(r.createdAt))<=asOf);
  const bad=duplicates(eligible),groups=new Map();
  for(const r of eligible){
   const {kind}=r,subject=typeof r.subject==='string'?r.subject.trim():'';
   const q=numeric(r.solved),c=numeric(r.correct),sec=numeric(r.elapsedSeconds),plan=numeric(r.plannedSeconds);
   if(bad.has(idOf(r))||!['exam','subject'].includes(kind)||!subject||
    !Number.isInteger(q)||q<1||q>1000||!Number.isInteger(c)||c<0||c>q||
    !Number.isInteger(sec)||sec<=0||sec>=172800)continue;
   const key=JSON.stringify([kind,subject]);
   const period=kind==='exam'?periods.find(p=>subject===p.label+' ('+p.names.join(' / ')+')'):null;
   const g=groups.get(key)||{kind,subject,limit:period?.limit??null,n:0,solved:0,correct:0,seconds:0,
    planned:0,reached:0,overPlan:0,overLimit:0,excessSeconds:0};
   g.n++;g.solved+=q;g.correct+=c;g.seconds+=sec;
   if(Number.isInteger(plan)&&plan>0){
    g.planned++;
    if(sec===plan)g.reached++;
    if(sec>plan)g.overPlan++;
   }
   if(period&&sec>period.limit*60){g.overLimit++;g.excessSeconds+=sec-period.limit*60}
   groups.set(key,g);
  }
  return [...groups.values()].map(g=>({...g,perQuestion:g.seconds/g.solved,accuracy:100*g.correct/g.solved}));
 }

 function analyze({data,kind,asOf,rules,records,deleted},evidence=window.CPA_D_EVIDENCE,camo=window.CPA_CAMO){
  if(!checkRules(rules,evidence))throw Error('RULES');
  if(!evidence.validDay(asOf)||!window.CPA_STUDY_ALLOCATOR.KINDS.includes(kind))throw Error('INPUT');
  return {...scores(data,kind,asOf,rules,evidence),timers:timers(records,deleted,asOf,rules.periods,camo)};
 }
 function links(data,asOf,kind,options){
  const allocator=window.CPA_STUDY_ALLOCATOR;
  const mistakes=list(data.mistakes).filter(real).map(m=>({...m,reviewHistory:list(m.reviewHistory).filter(real)}));
  const state={...data,mistakes};
  for(const k of ['scores','logs','yptDaily'])state[k]=list(data[k]).filter(real);
  const report=window.CPA_TOPIC_ANALYSIS.analyze(mistakes,asOf);
  const allocation=allocator.allocate({state,asOf,kind,priorityMode:options.priorityMode,
   activeReviewId:options.activeReviewId,deps:{topics:{analyze:()=>report}}});
  const a0=allocation.models?.A0;
  return allocator.SUBJECTS.map(subject=>{
   const topics=report.topics.filter(t=>allocator.SUBJECT_EXAM_MAP[t.subject]===subject&&t.ready);
   const observed=topics.filter(t=>['persistent','forgot','unstable'].some(k=>t.metrics[k].flags));
   const weak=observed.filter(t=>['persistent','forgot','unstable'].some(k=>t.metrics[k].flags?.[1]));
   return {subject,observed:observed.length,weak:weak.map(t=>t.topic),
    minutes:a0?.status==='ready'?a0.minutes[subject]:null};
  });
 }
 window.CPA_EXAM_STRATEGY=Object.freeze({analyze,links});
})();
