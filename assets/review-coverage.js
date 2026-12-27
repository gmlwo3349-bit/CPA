/* Shared by the live review queue and its read-only workload estimate. No persistence. */
(function(){
 'use strict';
 const balancedStart='2026-12-27';
 const start='2026-12-22',target=300,limit=350,firstGoal=80,ms=86400000;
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
  const deadline=new Date(Date.parse(since)+(day>=balancedStart?1:3)*ms).toISOString().slice(0,10);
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
  // Reconstruct the category at answer time from regular rows, never today's new result.
 function completedGroups(items,day,yesterday){
  const done=[0,0,0,0];
  for(const m of items){
   if(!m||m.sample===true||m.sample==='예'||m.lastReview!==day)continue;
   const rows=history(m).filter(h=>h&&h.schedule!=='practice-v80'&&h.date<=day);
   if(!rows.some(h=>h.date===day))continue;
   const prior=rows.filter(h=>h.date<day).sort((a,b)=>b.date.localeCompare(a.date));
   if(!prior.length&&Number(m.reviewCount)===1){
    done[(m.memoryPlan?.anchorDate||m.createdAt)===yesterday?1:2]++;
    continue;
   }
   const regular=prior.filter(h=>h.schedule==='v72');
   const stabilizing=regular.length>=5&&regular[1]?.result!=='정답';
   done[stabilizing||['오답','헷갈림'].includes(prior[0]?.result)?0:3]++;
  }
  return done;
 }
 function balancedRank(entries,items,day){
  const yesterday=new Date(Date.parse(day)-ms).toISOString().slice(0,10);
  const groups=[[],[],[],[]]; // recovery, yesterday, backlog of first reviews, ordinary
  const done=completedGroups(items,day,yesterday);
  for(const e of entries){
   const retry=['오답','헷갈림'].includes(e.m.lastResult);
   const g=e.isNew?(e.since===yesterday?1:2):retry||e.m.memoryPlan?.recovery?0:3;
   e.urgency=e.due<yesterday?0:retry?1:2;
   groups[g].push(e);
  }
  const oldest=(a,b)=>a.since.localeCompare(b.since)||a.i-b.i;
  const due=(a,b)=>a.due.localeCompare(b.due)||oldest(a,b);
  groups[0].sort((a,b)=>a.urgency-b.urgency||due(a,b));
  groups[1].sort(oldest);
  groups[2].sort(oldest);
  groups[3].sort(due);
  const [r,y,b,o]=groups.map((g,i)=>g.length+done[i]);
  const retry=Math.min(r,target-Math.min(y+b,60)-Math.min(o,40));
  const fresh=Math.min(y+b,100,target-retry-Math.min(o,40));
  const recent=Math.min(y,Math.max(Math.min(40,fresh),fresh-b));
  const quota=[retry,recent,fresh-recent,Math.min(o,target-retry-fresh)];
  // Use cumulative deficits so re-ranking after each answer does not restart a block.
  const total=quota.reduce((a,b)=>a+b,0),pos=[0,0,0,0],out=[];
  let seen=done.reduce((a,b)=>a+b,0);
  while(seen<total){
   let best=-1,score=-Infinity;
   for(let i=0;i<4;i++){
    const used=done[i]+pos[i];
    if(used>=quota[i]||pos[i]>=groups[i].length)continue;
    const deficit=(seen+1)*quota[i]-used*total;
    if(deficit>score){score=deficit;best=i}
   }
   if(best<0)break;
   out.push(groups[best][pos[best]++].m);
   seen++;
  }
  // Keep every remaining due item available to extra sessions.
  for(const i of [0,2,1,3])for(let j=pos[i];j<groups[i].length;j++)out.push(groups[i][j].m);
  return out;
 }
 function rank(ready,items,day,byDate=false,balanced=false){
  const recovery=[],fresh=[],rest=[];
  const cutoff=new Date(Date.parse(day)-7*ms).toISOString().slice(0,10);
  const entries=ready.map((m,i)=>{
   const isNew=first(m),since=(isNew?m.memoryPlan?.anchorDate:m.lastReview)||m.createdAt||day;
   return {m,i,isNew,since,old:since<=cutoff,due:dueDate(m,day)};
  });
  const date=(a,b)=>a.due.localeCompare(b.due)||a.i-b.i;
  if(balanced&&!byDate&&day>=balancedStart)return balancedRank(entries,items,day);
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
 const api=Object.freeze({balancedStart,start,target,limit,firstGoal,enabled,mastered,archived,dueDate,firstDone,rank});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else globalThis.CPA_COVERAGE=api;
})();
