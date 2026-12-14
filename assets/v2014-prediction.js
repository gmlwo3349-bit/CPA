/* V201.4 — independent, read-only walk-forward research. All errors in official points. */
(()=>{
 'use strict';
 const TRAIN=12, VALIDATE=20, GRID=[0.1,1,10], BASE=['M0','M1','M2'];
 const FEATURES=['4회 전','3회 전','2회 전','직전 회차','7일 시간','28일 시간','기억 유지','취약도'];
 const widths={M3:6,M4:7,M5:8};
 const rows=x=>Array.isArray(x)?x:[];
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const number=x=>typeof x==='number'||(typeof x==='string'&&x.trim())?Number(x):NaN;
 const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const real=x=>x&&x.sample!==true&&x.sample!=='예'&&!x.synthetic&&!x.isSynthetic&&x.source!=='synthetic';
 function stamp(x){
  if(window.CPA_D_EVIDENCE.validDay(x))return x;
  if(typeof x!=='string'||!window.CPA_D_EVIDENCE.validDay(x.slice(0,10))||!/^.{10}T.*(Z|[+-]\d\d:\d\d)$/.test(x)||!Number.isFinite(Date.parse(x)))return null;
  return window.CPA_CAMO.localDay(new Date(x));
 }
 // Undated imports have only their calendar observation date. Never use a known later write.
 function visible(x,cut){
  return real(x)&&['createdAt','recordedAt','updatedAt','importedAt','at'].every(k=>x[k]==null||(stamp(x[k])||'~')<cut);
 }
 function hours(data,cut,subject,map){
  const start=shift(cut,-28),days=new Map();
  for(const [list,isTotal] of [[data.logs,false],[data.yptDaily,true]]){
   const ids=new Set();
   for(const r of rows(list)){
    if(!window.CPA_D_EVIDENCE.validDay(r?.date)||!(r.date>=start&&r.date<cut)||!visible(r,cut))continue;
    const id=String(r.id??'').trim();
    if(id&&ids.has(id))return null;
    if(id)ids.add(id);
    const d=days.get(r.date)||{sum:0};
    days.set(r.date,d);
    if(isTotal){
     if(d.total!==undefined)return null;
     d.total=number(r.seconds);
     if(!(d.total>=0&&d.total<=86400))return null;
    }else{
     const key=String(r.subject??'').trim(),sec=number(r.minutes)*60;
     if(!Object.hasOwn(map,key)||!(sec>=0&&sec<=86400))return null;
     d.sum+=sec;
     if(map[key]===subject)d.value=(d.value??0)+sec;
    }
   }
  }
  let week=0,month=0;
  for(let i=1;i<=28;i++){
   const d=days.get(shift(cut,-i));
   if(!d||d.sum>86400)return null;
   if(d.total!==undefined&&Math.abs(d.sum-d.total)>1e-6)return null;
   // Only an explicit zero or a fully reconciled daily total establishes absence.
   if(d.value===undefined&&d.total===undefined)return null;
   const value=(d.value??0)/3600;
   month+=value;
   if(i<=7)week+=value;
  }
  return [week,month];
 }

 function memory(data,cut,subject,allocator){
  const end=shift(cut,-1),items=[],units=[],ids=new Set();
  for(const m of rows(data.mistakes)){
   if(!real(m))continue;
   const dates=[m.createdAt,m.camoRegisteredAt].filter(x=>x!=null).map(stamp);
   if(!dates.length||dates.some(d=>!d||d>=cut))continue;
   const createdAt=dates.sort().at(-1),id=String(m.id??'').trim();
   if(!id)continue;
   if(ids.has(id))return [null,null];
   ids.add(id);
   // The editor can relabel an item without revising history. Only event labels
   // can establish subject/topic membership at the time of a review.
   const history=[],topics=new Map();
   for(const h of rows(m.reviewHistory)){
    if(!window.CPA_D_EVIDENCE.validDay(h?.date)||h.date<createdAt||h.date>=cut||
       !['v72','legacy'].includes(h.schedule)||!visible(h,cut))continue;
    const name=String(h.subject??'').trim();
    if(allocator.SUBJECT_EXAM_MAP[name]!==subject)continue;
    history.push(h);
    const subsubject=String(h.subsubject??'').trim(),chapter=String(h.chapter??'').trim();
    if(!subsubject&&!chapter)continue;
    const key=JSON.stringify([name,subsubject,chapter]);
    if(!topics.has(key))topics.set(key,{id,createdAt,subject:name,subsubject,chapter,reviewHistory:[]});
    topics.get(key).reviewHistory.push(h);
   }
   if(history.length)items.push({id,reviewHistory:history});
   if(topics.size===1)units.push(...topics.values());
  }
  const camo=window.CPA_CAMO;
  const retention=camo.evaluate(items,end).rows.map(r=>camo.curve((Date.parse(cut)-Date.parse(r.last))/86400000,r.S));
  const weakness=allocator.aggregateTopics({mistakes:units},end,window.CPA_TOPIC_ANALYSIS).bySubject[subject]?.V;
  return [retention.length?mean(retention):null,weakness??null];
 }

 // Standardize on this prefix only. Solve (Z'Z + lambda I)b = Z'(y - mean(y))
 // by Cholesky factorization. The intercept is unpenalized.
 function fit(train,query,cols,cap){
  const center=cols.map(j=>mean(train.map(r=>r.x[j])));
  const scale=cols.map((j,k)=>Math.sqrt(mean(train.map(r=>(r.x[j]-center[k])**2)))||1);
  const normalize=x=>cols.map((j,k)=>(x[j]-center[k])/scale[k]);
  const z=train.map(r=>normalize(r.x)),q=normalize(query),avg=mean(train.map(r=>r.y));
  const gram=cols.map((_,i)=>cols.map((_,j)=>z.reduce((s,v)=>s+v[i]*v[j],0)));
  const rhs=cols.map((_,i)=>z.reduce((s,v,t)=>s+v[i]*(train[t].y-avg),0));
  return GRID.map(lambda=>{
   const L=gram.map(row=>row.slice()),b=rhs.slice();
   for(let i=0;i<b.length;i++){
    for(let j=0;j<=i;j++){
     let v=gram[i][j]+(i===j?lambda:0);
     for(let k=0;k<j;k++)v-=L[i][k]*L[j][k];
     L[i][j]=i===j?Math.sqrt(v):v/L[j][j];
    }
    for(let k=0;k<i;k++)b[i]-=L[i][k]*b[k];
    b[i]/=L[i][i];
   }
   for(let i=b.length-1;i>=0;i--){
    for(let k=i+1;k<b.length;k++)b[i]-=L[k][i]*b[k];
    b[i]/=L[i][i];
   }
   return Math.min(cap,Math.max(0,q.reduce((s,v,k)=>s+v*b[k],avg)));
  });
 }
 function metrics(errors){
  if(!errors.length)return null;
  return {mae:mean(errors.map(Math.abs)),rmse:Math.sqrt(mean(errors.map(e=>e*e))),bias:mean(errors)};
 }
 // Prequential lambda choice: each prior error was itself predicted from a shorter prefix.
 function walk(sample,next,cols,cap){
  const losses=GRID.map(()=>0),folds=[];
  for(let i=TRAIN-4;i<=sample.length;i++){
   const row=sample[i]||next;
   if(!row)break;
   const fixed=fit(sample.slice(0,i),row.x,cols,cap);
   const best=losses.indexOf(Math.min(...losses));
   if(i===sample.length)return {folds,prediction:i>=TRAIN?fixed[best]:null,lambda:i>=TRAIN?GRID[best]:null};
   if(i>=TRAIN)folds.push({date:row.date,y:row.y,base:row.base,prediction:fixed[best],fixed,lambda:GRID[best]});
   fixed.forEach((v,k)=>losses[k]+=Math.abs(v-row.y));
  }
  return {folds,prediction:null,lambda:null};
 }

 // Paired circular blocks keep neighboring exams together. Re-select the better
 // benchmark in each replicate so a tie cannot silently favor a candidate.
 function interval(folds){
  const n=folds.length,block=Math.ceil(Math.cbrt(n)),draws=[];
  let seed=201400;
  const losses=folds.map(r=>[r.base.M0,r.base.M1,r.prediction].map(v=>Math.abs(v-r.y)));
  for(let b=0;b<2000;b++){
   const sum=[0,0,0];
   for(let i=0;i<n;i+=block){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const start=Math.floor(n*seed/4294967296);
    for(let j=0;j<block&&i+j<n;j++){
     const row=losses[(start+j)%n];
     for(let k=0;k<3;k++)sum[k]+=row[k];
    }
   }
   draws.push((Math.min(sum[0],sum[1])-sum[2])/n);
  }
  draws.sort((a,b)=>a-b);
  return [draws[49],draws[1949]];
 }
 function compare(folds){
  const n=folds.length;
  const benchmarks=Object.fromEntries(BASE.map(k=>[k,metrics(folds.map(r=>r.base[k]-r.y))]));
  const model=metrics(folds.map(r=>r.prediction-r.y));
  const best=n?(benchmarks.M0.mae<=benchmarks.M1.mae?'M0':'M1'):null;
  const ref=benchmarks[best];
  const gain=ref?.mae>0?1-model.mae/ref.mae:null;
  const ci=n>=VALIDATE?interval(folds):null;
  const pass=!!ci&&gain!==null&&gain>=0.1-1e-12&&model.rmse<=ref.rmse&&ci[0]>0;
  return {n,benchmarks,model,best,gain,ci,status:!ci?'보류':pass?'충족':'미충족'};
 }
 function research(records,next,width,cap){
  const cols=Array.from({length:width},(_,i)=>i);
  const complete=r=>r&&cols.every(j=>Number.isFinite(r.x[j]));
  const sample=records.filter(complete);
  const result=walk(sample,complete(next)?next:null,cols,cap);
  const sensitivity=GRID.map((lambda,k)=>({lambda,...metrics(result.folds.map(r=>r.fixed[k]-r.y))}));
  const ablation=result.folds.length?cols.map(j=>{
   const reduced=walk(sample,null,cols.filter(k=>k!==j),cap);
   return {removed:FEATURES[j],...metrics(reduced.folds.map(r=>r.prediction-r.y))};
  }):[];
  return {...result,train:sample.length,sensitivity,ablation,...compare(result.folds)};
 }

 function analyze(data,asOf,kind,subject){
  const evidence=window.CPA_D_EVIDENCE,allocator=window.CPA_STUDY_ALLOCATOR;
  if(!evidence.validDay(asOf)||!allocator.KINDS.includes(kind)||!allocator.SUBJECTS.includes(subject))throw Error('Invalid series');
  const cap=evidence.CAPS[subject];
  // Reserve the original sitting before filtering late writes. Never use its late score.
  const attempts=rows(data.scores).filter(r=>real(r)&&r.kind===kind&&r.subject===subject&&
   evidence.validDay(r.date)&&r.date<asOf);
  const earliest=new Map();
  for(const {round,date} of evidence.scoreRows({scores:attempts},asOf).valid){
   if(round&&(!earliest.has(round)||date<earliest.get(round)))earliest.set(round,date);
  }
  const scores=attempts.filter(r=>visible(r,shift(r.date,1)));
  const first=evidence.scoreRows({scores},asOf).first.filter(r=>earliest.get(r.round)===r.date);
  const {ordered}=evidence.independent(first);
  function design(i,date){
   const prior=ordered.slice(0,i);
   const baseline=evidence.forecast(prior,date,subject).models;
   const base=Object.fromEntries(BASE.map(k=>[k,baseline[k].score]));
   const time=hours(data,date,subject,allocator.SUBJECT_EXAM_MAP);
   const x=prior.slice(-4).map(r=>r.score);
   if(time)x.push(...time,...memory(data,date,subject,allocator));
   return {date,base,x,y:ordered[i]?.score};
  }
  const records=[];
  for(let i=4;i<ordered.length;i++){
   if(shift(ordered[i-1].date,90)<ordered[i].date)continue;
   records.push(design(i,ordered[i].date));
  }
  const next=design(ordered.length,asOf);
  const models={};
  for(const [name,width] of Object.entries(widths)){
   models[name]=research(records,next.base.M0===null?null:next,width,cap);
  }
  // Nested feature sets imply that every M5 evaluation date has M3 and M4 predictions.
  const dates=new Set(models.M5.folds.map(f=>f.date));
  const common={};
  for(const [name,m] of Object.entries(models))common[name]=compare(m.folds.filter(f=>dates.has(f.date)));
  return {asOf,kind,subject,cap,count:ordered.length,baseline:next.base,models,common};
 }
 window.CPA_INTEGRATED_PREDICTION=Object.freeze({analyze,TRAIN,VALIDATE});
})();
