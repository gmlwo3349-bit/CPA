/* D: read-only official score evidence, chronological benchmark, and goal gap. */
(()=>{
 'use strict';
 const CAPS=Object.freeze({'경영학':80,'경제원론':80,'기업법':100,'세법개론':100,'회계학':150});
 const subjects=Object.keys(CAPS),kinds=['기출','모의고사','실전 세트'];
 const arr=x=>Array.isArray(x)?x:[];
 const num=x=>typeof x==='number'?x:typeof x==='string'&&x.trim()!==''?Number(x):NaN;
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
 const age=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
 const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 const median=a=>{const s=[...a].sort((a,b)=>a-b);return s.length?(s[s.length>>1]+s[(s.length-1)>>1])/2:null};
 const group=(rows,key)=>{const m=new Map();for(const x of rows){const k=JSON.stringify(key(x));if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return [...m.values()]};
 function scoreRows(data,asOf){
  if(!date(asOf))throw new TypeError('invalid as-of date');
  let invalid=0,future=0,missingRound=0,duplicates=0,ambiguous=0;
  const input=arr(data?.scores),valid=[];
  for(const x of input){
   if(!x||!Object.hasOwn(CAPS,x.subject)||!kinds.includes(x.kind)||!date(x.date)||num(x.max)!==CAPS[x.subject]||!Number.isFinite(num(x.score))||num(x.score)<0||num(x.score)>CAPS[x.subject]){invalid++;continue}
   if(x.date>asOf){future++;continue}
   const round=typeof x.examRound==='string'?x.examRound.trim().replace(/\s+/g,' ').toLowerCase():'';
   if(!round)missingRound++;
   valid.push({subject:x.subject,kind:x.kind,date:x.date,round,score:num(x.score),pct:100*num(x.score)/CAPS[x.subject]});
  }
  // Earliest declared paper only; discard contradictory first observations.
  const first=[];
  for(const rows of group(valid.filter(x=>x.round),x=>[x.subject,x.kind,x.round])){
   const sorted=[...rows].sort((a,b)=>a.date.localeCompare(b.date));
   const earliest=sorted.filter(x=>x.date===sorted[0].date);
   duplicates+=sorted.length-earliest.length;
   if(new Set(earliest.map(x=>x.score)).size!==1){ambiguous+=earliest.length;continue}
   duplicates+=earliest.length-1;first.push(earliest[0]);
  }
  return {input,valid,first,invalid,future,missingRound,duplicates,ambiguous};
 }
 // Use only dates with a unique first paper within a subject and kind.
 function independent(rows){
  const ordered=[];let tiedDays=0;
  for(const same of group(rows,x=>[x.date])){
   if(same.length!==1){tiedDays++;continue}ordered.push(same[0]);
  }
  ordered.sort((a,b)=>a.date.localeCompare(b.date));
  return {ordered,tiedDays};
 }
 // All three models see exactly the previous four independent dates.
 // Fixed oldest-to-newest weights. No fitting or model selection.
 function predict([a,b,c,d]){
  return {M0:d,M1:median([a,b,c,d]),M2:(a+2*b+3*c+4*d)/10};
 }
 function forecast(ordered,asOf,subject,targets){
  const values=ordered.map(x=>x.pct),n=values.length,last=ordered.at(-1);
  const errors={M0:[],M1:[],M2:[]};
  for(let i=4;i<n;i++){
   const prior=predict(values.slice(i-4,i));
   for(const key of Object.keys(errors))errors[key].push(prior[key]-values[i]);
  }
  const folds=errors.M1.length,eligible=n>=9&&folds>=5&&age(last.date,asOf)<=90;
  const cap=CAPS[subject],points=p=>p*cap/100;
  const next=eligible?predict(values.slice(-4)):null,models={};
  for(const [key,e] of Object.entries(errors)){
   const pct=folds?{
    mae:avg(e.map(Math.abs)),rmse:Math.sqrt(avg(e.map(v=>v*v))),
    over:avg(e.map(v=>Math.max(0,v))),bias:avg(e)
   }:null;
   models[key]={pct,points:pct?Object.fromEntries(Object.entries(pct).map(([k,v])=>[k,points(v)])):null,
    score:eligible?points(next[key]):null};
  }
  const goal=num(targets?.[subject]),targetScore=goal>=0&&goal<=cap?goal:null;
  const gap=eligible&&targetScore!==null?targetScore-models.M1.score:null;
  const sorted=errors.M1.map(Math.abs).sort((a,b)=>a-b);
  const tolerance=eligible?Math.max(8,sorted[Math.ceil(folds*0.8)-1]):null;
  return {n,folds,eligible,latestDate:last?.date??null,latestPct:last?.pct??null,
   cap,models,targetScore,gap,tolerance,referencePct:next?.M1??null,
   lastMae:models.M0.pct?.mae??null,medianMae:models.M1.pct?.mae??null};
 }
 function analyze(data,asOf){
  const {input,valid,first,invalid,future,missingRound,duplicates,ambiguous}=scoreRows(data,asOf);
  const series=[];
  for(const kind of kinds)for(const subject of subjects){
   const rows=first.filter(x=>x.kind===kind&&x.subject===subject);
   if(!rows.length)continue;
   const {ordered,tiedDays}=independent(rows);
   series.push({subject,kind,tiedDays,...forecast(ordered,asOf,subject,data?.examTargets)});
  }
  // A complete observed paper, never a sum of unrelated latest subject scores.
  const sessions=[];
  for(const rows of group(first,x=>[x.date,x.kind,x.round])){
   if(rows.length!==subjects.length||new Set(rows.map(x=>x.subject)).size!==subjects.length)continue;
   sessions.push({date:rows[0].date,kind:rows[0].kind,round:rows[0].round,total:rows.reduce((n,x)=>n+x.score,0)});
  }
  sessions.sort((a,b)=>b.date.localeCompare(a.date)||a.kind.localeCompare(b.kind)||a.round.localeCompare(b.round));
  const targets=subjects.map(s=>num(data?.examTargets?.[s]));
  const target=targets.every((x,i)=>Number.isFinite(x)&&x>=0&&x<=CAPS[subjects[i]])?targets.reduce((a,b)=>a+b,0):null;
  // Partial same-day first-attempt papers show which official subjects are missing.
  const coverage=group(first,x=>[x.date,x.kind,x.round]).map(rows=>{
   const present=new Set(rows.map(x=>x.subject));
   return {date:rows[0].date,kind:rows[0].kind,round:rows[0].round,count:present.size,missing:subjects.filter(s=>!present.has(s))};
  }).filter(x=>x.missing.length).sort((a,b)=>b.date.localeCompare(a.date)||a.kind.localeCompare(b.kind)||a.round.localeCompare(b.round));
  return {asOf,input:input.length,valid:valid.length,invalid,future,missingRound,duplicates,ambiguous,series,sessions,target,coverage};
 }
 window.CPA_D_EVIDENCE=Object.freeze({CAPS,analyze,scoreRows,independent,forecast,validDay:date});
})();
