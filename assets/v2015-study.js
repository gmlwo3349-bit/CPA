/* Calendar aggregates for the analysis screen. Only dated evidence enters rolling windows. */
(()=>{
 'use strict';
 const start='2025-12-31';
 const list=x=>Array.isArray(x)?x:[];
 const real=r=>r&&!r.synthetic&&!r.isSynthetic&&r.source!=='synthetic'&&r.sample!==true&&r.sample!=='예';
 const number=x=>typeof x==='number'||(typeof x==='string'&&x.trim())?Number(x):NaN;
 const sum=values=>values.reduce((s,v)=>s+v,0);
 const month=d=>d.slice(0,7);
 function study(data,end,source){
  const {shift,daySeconds}=window.CPA_V126_METRICS;
  const valid=window.CPA_D_EVIDENCE.validDay;
  if(!valid(end)||end<start)throw Error('DATE');
  const {autoFrom,estimates,archive,reconcile}=source;
  const exact=new Set(list(data.yptExactMonths));
  const daily=new Map(),invalid=new Set(),subjects={7:{},14:{},28:{},all:{}};
  let duplicate=0,overlap=0;
  for(const key of ['yptDaily','logs']){
   const seen=new Map();
   for(const r of list(data[key])){
    if(!real(r)||!valid(r.date)||r.date<start||r.date>end)continue;
    const id=String(r.id??'').trim(),manual=key==='yptDaily';

    const seconds=manual?number(r.seconds):number(r.minutes)*60;
    if(!(seconds>=0&&seconds<=86400)){invalid.add(r.date);continue}
    if(id&&seen.has(id)){
     const prev=seen.get(id);
     if(prev.date!==r.date||prev.seconds!==seconds||prev.subject!==r.subject){
      invalid.add(prev.date);invalid.add(r.date);
     }
     else if(manual||(r.date>=autoFrom&&!daily.get(r.date)?.yptDaily.length))duplicate+=seconds;
     continue;
    }
    if(id)seen.set(id,{date:r.date,seconds,subject:r.subject});
    if(!daily.has(r.date))daily.set(r.date,{yptDaily:[],logs:[]});
    daily.get(r.date)[key].push(r);
   }
  }
  const dates=new Map();
  for(const [d,bucket] of daily){
   if(invalid.has(d))continue;
   if(bucket.yptDaily.length>1){
    if(new Set(bucket.yptDaily.map(r=>number(r.seconds))).size>1){invalid.add(d);continue}
    duplicate+=(bucket.yptDaily.length-1)*number(bucket.yptDaily[0].seconds);
    bucket.yptDaily.length=1;
   }
   const value=daySeconds(bucket,d);
   if(value!==null){
    if(value>86400){invalid.add(d);continue}
    dates.set(d,value);
   }
   // Subject figures are separately logged, never inferred from a daily or monthly total.
   for(const r of bucket.logs){
    const s=window.CPA_STUDY_ALLOCATOR.SUBJECT_EXAM_MAP[window.CPA_V126_METRICS.canonical(r.subject)];
    if(typeof s!=='string')continue;
    for(const [period,totals] of Object.entries(subjects)){
     if(period==='all'||d>=shift(end,1-Number(period)))totals[s]=(totals[s]??0)+number(r.minutes)*60;
    }
   }
  }
  function span(from,to){
   const values=[];
   for(let d=from;d<=to;d=shift(d,1))if(dates.has(d))values.push(dates.get(d));
   return {seconds:values.length?sum(values):null,days:values.length};
  }
  const windows=[7,14,28].map(n=>({n,...span(shift(end,1-n),end)}));
  const months=[];
  for(let m=month(start);m<=month(end);m=month(shift(m+'-01',32))){
   const from=m===month(start)?start:m+'-01';
   const to=m===month(end)?end:shift(month(shift(m+'-01',32))+'-01',-1);
   const dated=span(from,to);
   const estimated=!exact.has(m)&&Object.hasOwn(estimates,m);
   const imported=number(data.yptMonthly?.[m]);
   const base=exact.has(m)?null:estimated?estimates[m]:
    from.endsWith('-01')&&imported>=0?imported:null;
   // The transition month's legacy base ends immediately before automatic logs.
   // Otherwise an imported month covers the month, unless replaced by exact days.
   const extra=base===null?dated.seconds:m===month(autoFrom)?span(autoFrom,to).seconds:null;
   overlap+=(dated.seconds??0)-(extra??0);
   const residual=reconcile(m);
   const seconds=base===null&&extra===null?null:(base??0)+(extra??0)+residual;
   months.push({label:m,seconds,source:estimated?'주간 추정':base!==null?'이관':residual?'일별 · 월 보정':'일별'});
  }
  const weeks=[];
  const week=d=>shift(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
  const history=new Map(archive);
  for(let d=week(start);d<=end;d=shift(d,7)){
   const from=d<start?start:d,to=shift(d,6)>end?end:shift(d,6);
   const saved=number(history.get(d));
   const use=d===from&&to===shift(d,6)&&d<source.archiveEnd&&saved>=0&&
    !exact.has(month(d))&&!exact.has(month(to));
   weeks.push({label:from,seconds:use?saved:span(from,to).seconds,source:use?'주간 원본':'일별'});
  }
  const known=months.filter(m=>m.seconds!==null);
  const total=known.length?sum(known.map(m=>m.seconds)):null;
  const {legacy,before}=source;
  const adjustment=Number.isFinite(legacy)&&Number.isFinite(before)?
   {legacy,before,duplicate,overlap,other:legacy-before-duplicate-overlap-(total??0)}:null;
  return {start,end,windows,weeks,months,subjects:subjects[28],byPeriod:subjects,total,adjustment,invalid:invalid.size};
 }
 window.CPA_STRATEGY_STUDY=study;
})();
