(function(){
/* CAMO v2.0-D2: robust prior-day review cost estimates; research only. */
'use strict';
const core=function core(){
 const cfg=Object.freeze({windowDays:30,itemN:3,subjectN:20,subjectItems:10,subjectDays:3,globalN:60,globalItems:30,globalDays:5});
 const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const diff=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
 const id=x=>x==null?'':String(x).trim();
 const subject=x=>typeof x==='string'?x.trim():'';
 const validTiming=t=>t?.version===1&&Number.isInteger(t.decisionMs)&&Number.isInteger(t.reviewMs)&&Number.isInteger(t.totalMs)&&t.decisionMs>=250&&t.reviewMs>=0&&t.totalMs===t.decisionMs+t.reviewMs&&t.totalMs>=500&&t.totalMs<=600000;
 function collect(items,asOf){
  if(!day(asOf))return [];
  const arr=Array.isArray(items)?items:[],counts=new Map();
  for(const m of arr){const k=id(m?.id);counts.set(k,(counts.get(k)||0)+1)}
  const rows=[];
  for(const m of arr){
   const k=id(m?.id),sub=subject(m?.subject);
   if(!k||!sub||counts.get(k)!==1||m.sample===true||m.sample==='예')continue;
   const groups=new Map();
   for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
    if(!h||!day(h.date)||h.date>=asOf||diff(h.date,asOf)>cfg.windowDays||h.schedule==='practice-v80')continue;
    const a=groups.get(h.date)||[];a.push(h);groups.set(h.date,a);
   }
   for(const [d,a] of groups){
    if(a.length!==1)continue;const h=a[0];
    if(!['v72','legacy'].includes(h.schedule)||!['정답','오답','헷갈림'].includes(h.result)||!['O','X'].includes(h.oxChoice)||!validTiming(h.camoTimingV1))continue;
    rows.push({id:k,subject:sub,day:d,...h.camoTimingV1});
   }
  }
  return rows.sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id));
 }
 function quantile(values,p){
  if(!values.length)return null;
  const v=values.slice().sort((a,b)=>a-b),i=(v.length-1)*p,k=Math.floor(i);
  return v[k]+(v[Math.min(k+1,v.length-1)]-v[k])*(i-k);
 }
 function stats(rows){
  const n=rows.length,unique=new Set(rows.map(r=>r.id)).size,days=new Set(rows.map(r=>r.day)).size;
  const ms=rows.map(r=>r.totalMs);
  return {n,unique,days,medianMs:quantile(ms,.5),p25Ms:quantile(ms,.25),p75Ms:quantile(ms,.75),decisionMedianMs:quantile(rows.map(r=>r.decisionMs),.5),reviewMedianMs:quantile(rows.map(r=>r.reviewMs),.5)};
 }
 function fit(items,asOf){
  const rows=collect(items,asOf),byItem=new Map(),bySubject=new Map();
  for(const r of rows){for(const [map,k] of [[byItem,r.id],[bySubject,r.subject]]){const a=map.get(k)||[];a.push(r);map.set(k,a)}}
  const global=stats(rows),subjects=new Map([...bySubject].map(([s,a])=>[s,stats(a)]));
  const itemStats=new Map([...byItem].map(([k,a])=>[k,stats(a)]));
  const enough=(s,n,u,d)=>s&&s.n>=n&&s.unique>=u&&s.days>=d;
  const counts=new Map(),originals=new Map();
  for(const m of Array.isArray(items)?items:[]){const k=id(m?.id);counts.set(k,(counts.get(k)||0)+1);originals.set(k,m)}
  function estimate(itemId){
   const k=id(itemId),m=originals.get(k),sub=subject(m?.subject);
   if(!day(asOf)||!k||counts.get(k)!==1||!sub||m?.sample===true||m?.sample==='예')return null;
   const i=itemStats.get(k),s=subjects.get(sub);
   const chosen=enough(i,cfg.itemN,1,cfg.itemN)?['item',i]:enough(s,cfg.subjectN,cfg.subjectItems,cfg.subjectDays)?['subject',s]:enough(global,cfg.globalN,cfg.globalItems,cfg.globalDays)?['global',global]:null;
   if(!chosen)return null;
   const [level,v]=chosen;
   return {level,seconds:Math.max(1,Math.ceil(v.medianMs/1000)),p75Seconds:Math.max(1,Math.ceil(v.p75Ms/1000)),n:v.n,unique:v.unique,days:v.days};
  }
  const summary={mode:'research-only',asOf,windowDays:cfg.windowDays,global,subjects:[...subjects].sort(([a],[b])=>a.localeCompare(b)).map(([s,v])=>({subject:s,...v,ready:!!enough(v,cfg.subjectN,cfg.subjectItems,cfg.subjectDays)})),globalReady:!!enough(global,cfg.globalN,cfg.globalItems,cfg.globalDays)};
  return {summary,estimate};
 }
 return Object.freeze({cfg,collect,fit});
};
const api=core();
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else if(typeof window!=='undefined')window.CPA_CAMO_ReviewCost=api;

})();
