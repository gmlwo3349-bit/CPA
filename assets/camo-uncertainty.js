(function(){
/* CAMO v1.2: descriptive uncertainty transitions, not confidence calibration. Research only. */
'use strict';
const core=function core(){
 const labels=Object.freeze(['정답','헷갈림','오답']);
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const gapDays=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
 const band=d=>d<=3?'1-3':d<=7?'4-7':d<=14?'8-14':d<=30?'15-30':'31+';
 function collect(items,asOf){
  if(!validDay(asOf))return [];
  const list=(Array.isArray(items)?items:[]).filter(m=>m&&m.id&&m.sample!==true&&m.sample!=='예');
  const counts=new Map();for(const m of list){const id=String(m.id);counts.set(id,(counts.get(id)||0)+1)}
  const pairs=[];
  for(const m of list){
   const id=String(m.id);if(counts.get(id)!==1)continue;
   const dates=new Map();
   for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
    if(!h||h.schedule==='practice-v80'||!validDay(h.date)||h.date>asOf||!labels.includes(h.result))continue;
    const a=dates.get(h.date)||[];a.push(h.result);dates.set(h.date,a);
   }
   const days=[...dates].sort((a,b)=>a[0].localeCompare(b[0]));
   for(let i=1;i<days.length;i++){
    const [from,a]=days[i-1],[to,b]=days[i];
    if(a.length!==1||b.length!==1)continue;
    const gap=gapDays(from,to);if(gap<1)continue;
    pairs.push({id,subject:String(m.subject||'미분류'),from,to,gap,band:band(gap),prior:a[0],next:b[0]});
   }
  }
  return pairs.sort((a,b)=>a.to.localeCompare(b.to)||a.id.localeCompare(b.id)||a.from.localeCompare(b.from));
 }
 function summarize(items,asOf){
  const pairs=collect(items,asOf),bands=['1-3','4-7','8-14','15-30','31+'];
  const groups=[];
  for(const delay of bands)for(const prior of labels){
   const rows=pairs.filter(r=>r.band===delay&&r.prior===prior);
   const counts=Object.fromEntries(labels.map(l=>[l,rows.filter(r=>r.next===l).length]));
   const unique=new Set(rows.map(r=>r.id)).size;
   groups.push({band:delay,prior,n:rows.length,unique,counts,observedCorrect:rows.length?counts['정답']/rows.length:null,displayRate:rows.length>=20&&unique>=10?counts['정답']/rows.length:null});
  }
  return {mode:'retrospective-observation-only',asOf,pairCount:pairs.length,uniqueItems:new Set(pairs.map(r=>r.id)).size,groups};
 }
 return Object.freeze({collect,summarize});
};
const api=core();
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else if(typeof window!=='undefined')window.CPA_CAMO_Uncertainty=api;

})();
