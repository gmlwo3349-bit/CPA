/* Shared by the live review queue and its read-only workload estimate. No persistence. */
(function(){
 'use strict';
 const start='2026-12-23',target=300,limit=350,firstGoal=80,ms=86400000;
 const enabled=day=>day>=start;
 const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const history=m=>Array.isArray(m.reviewHistory)?m.reviewHistory:[];
 const ok=r=>r?.result==='정답'&&r.camoConfidenceV1?.correct!==false&&r.camoConfidenceV1?.level!=='low'&&
  Number(r.wrongAttempts??0)===0&&Number(r.unsureAttempts??0)===0;
 // Derived on read. Never move or clone a record, change its date or clear FINAL NOTE.
 function mastered(m,day){
  if(!enabled(day)||!m||m.sample===true||m.sample==='예'||
     m.memoryPlan?.kind!=='spaced5-v72'||m.memoryPlan.active===false||m.memoryPlan.phase!=='maintenance'||
     m.memoryPlan.recovery||m.lastResult!=='정답'||!(m.reviewCount>=5)||!valid(m.lastReview)||m.lastReview>day)return false;
  const dates=new Set();
  let regular=0,last='';
  for(const r of history(m)){
   if(!ok(r)||!valid(r.date)||r.date>day)return false;
   if(r.schedule==='practice-v80'){
    if(!Number.isSafeInteger(r.attempts)||r.attempts<1||r.correctAttempts!==r.attempts)return false;
    continue;
   }
   if(r.schedule==='v72'){
    if(dates.has(r.date))return false;
    dates.add(r.date);
   }else if(r.schedule!=null&&r.schedule!=='legacy')return false;
   regular++;
   if(r.date>last)last=r.date;
  }
  if(dates.size<5||regular!==Number(m.reviewCount)||last!==m.lastReview)return false;
  const check=c=>c&&ok(c.first)&&(!c.retry||ok(c.retry));
  if(m.camoClosing&&!check(m.camoClosing))return false;
  return !m.camoReviewClosingV1||Object.values(m.camoReviewClosingV1).every(check);
 }
 function archived(m,day){return m?.keepInReview!==true&&mastered(m,day)}
 function first(m){
  return !Number(m.reviewCount)&&!m.lastReview&&!history(m).some(r=>r&&r.schedule!=='practice-v80');
 }
 // For older load-balanced registrations, cap only the displayed eligibility date.
 function dueDate(m,day){
  if(!enabled(day))return m.nextReview;
  if(archived(m,day))return '';
  if(!m.nextReview||!first(m)||m.memoryPlan?.kind!=='spaced5-v72'||m.memoryPlan.active===false)return m.nextReview;
  const since=m.memoryPlan.anchorDate||m.createdAt;
  if(!valid(since)||!valid(m.nextReview))return m.nextReview;
  const deadline=new Date(Date.parse(since)+3*ms).toISOString().slice(0,10);
  return m.nextReview>deadline?deadline:m.nextReview;
 }
 function firstDone(items,day){
  let count=0;
  for(const m of items){
   if(!m||m.sample===true||m.sample==='예'||Number(m.reviewCount)!==1)continue;
   const reg=history(m).filter(r=>r&&r.schedule!=='practice-v80');
   if(reg.length===1&&reg[0].date===day)count++;
  }
  return count;
 }
 // Charge the actual first reviews already saved, even after refresh or switching devices.
 // Date order remains an explicit override. The default gives recovery first claim,
 // then the unfilled first-review reserve, then long waits and remaining due items.
 function rank(ready,items,day,byDate=false){
  const recovery=[],fresh=[],rest=[];
  const cutoff=new Date(Date.parse(day)-7*ms).toISOString().slice(0,10);
  const entries=ready.map((m,i)=>{
   const isNew=first(m),since=(isNew?m.memoryPlan?.anchorDate:m.lastReview)||m.createdAt||day;
   return {m,i,isNew,since,old:since<=cutoff,due:dueDate(m,day)};
  });
  const date=(a,b)=>a.due.localeCompare(b.due)||a.i-b.i;
  if(byDate)return entries.sort(date).map(e=>e.m);
  for(const e of entries){
   if(e.m.lastResult==='오답'||e.m.lastResult==='헷갈림'||e.m.memoryPlan?.recovery)recovery.push(e);
   else if(e.isNew)fresh.push(e);
   else rest.push(e);
  }
  fresh.sort((a,b)=>a.since.localeCompare(b.since)||date(a,b));
  const reserved=fresh.splice(0,Math.max(0,firstGoal-firstDone(items,day)));
  rest.push(...fresh);
  rest.sort((a,b)=>Number(b.old)-Number(a.old)||(a.old?date(a,b):a.i-b.i));
  return recovery.sort(date).concat(reserved,rest).map(e=>e.m);
 }
 const api=Object.freeze({start,target,limit,firstGoal,enabled,mastered,archived,dueDate,firstDone,rank});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else globalThis.CPA_COVERAGE=api;
})();
