(function(){
/* CAMO v1.3: daily-batched BKT and fixed-coefficient PFA references. Research only. */
'use strict';
const core=function core(){
 const params=Object.freeze({initial:.35,guess:.5,slip:.15,learnPerDay:.04,pfaIntercept:0,pfaSuccess:.12,pfaFailure:-.18,minPriorItems:2});
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const clip=p=>Math.min(1-1e-8,Math.max(1e-8,p));
 const logit=p=>Math.log(clip(p)/(1-clip(p)));
 const sig=z=>1/(1+Math.exp(-Math.max(-30,Math.min(30,z))));
 const label=s=>typeof s==='string'?s.trim():'';
 function collect(items,asOf){
  if(!validDay(asOf))return [];
  const list=(Array.isArray(items)?items:[]).filter(m=>m&&m.id&&m.sample!==true&&m.sample!=='예');
  const counts=new Map();for(const m of list){const id=String(m.id);counts.set(id,(counts.get(id)||0)+1)}
  const out=[];
  for(const m of list){
   const id=String(m.id),subject=label(m.subject),unit=label(m.subsubject);
   if(counts.get(id)!==1||!subject||!unit)continue;
   const key=JSON.stringify([subject,unit]),days=new Map();
   for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
    if(!h||h.schedule==='practice-v80'||!validDay(h.date)||h.date>asOf||!['정답','오답','헷갈림'].includes(h.result))continue;
    const a=days.get(h.date)||[];a.push(h.result);days.set(h.date,a);
   }
   for(const [day,a] of days)if(a.length===1&&a[0]!=='헷갈림')out.push({id,key,subject,unit,day,y:a[0]==='정답'?1:0});
  }
  return out.sort((a,b)=>a.day.localeCompare(b.day)||a.key.localeCompare(b.key)||a.id.localeCompare(b.id));
 }
 function evaluate(items,asOf){
  const rows=collect(items,asOf),states=new Map(),paired=[];let i=0;
  while(i<rows.length){
   let j=i+1;while(j<rows.length&&rows[j].day===rows[i].day)j++;
   const daily=new Map();
   for(let k=i;k<j;k++){const r=rows[k],a=daily.get(r.key)||[];a.push(r);daily.set(r.key,a)}
   for(const [key,batch] of daily){
    let s=states.get(key);
    if(!s)s={subject:batch[0].subject,unit:batch[0].unit,L:params.initial,success:0,failure:0,ids:new Set(),days:0};
    const bkt=s.L*(1-params.slip)+(1-s.L)*params.guess;
    const pfa=sig(params.pfaIntercept+params.pfaSuccess*s.success+params.pfaFailure*s.failure);
    const baseline=(s.success+1)/(s.success+s.failure+2);
    if(s.ids.size>=params.minPriorItems)for(const r of batch)paired.push({...r,bkt,pfa,baseline,newToLog:!s.ids.has(r.id),priorItems:s.ids.size});
    let success=0,failure=0;
    for(const r of batch){success+=r.y;failure+=1-r.y;s.ids.add(r.id)}
    // Same-day responses conditionally independent given one latent state;
    // one learning transition after the daily batch, no fabricated within-day order.
    const posterior=sig(logit(s.L)+success*Math.log((1-params.slip)/params.guess)+failure*Math.log(params.slip/(1-params.guess)));
    s.L=clip(posterior+(1-posterior)*params.learnPerDay);s.success+=success;s.failure+=failure;s.days++;states.set(key,s);
   }
   i=j;
  }
  function metrics(data){
   const out={n:data.length};
   for(const model of ['bkt','pfa','baseline']){
    let brier=0,loss=0;
    for(const r of data){const p=clip(r[model]);brier+=(p-r.y)**2;loss-=r.y*Math.log(p)+(1-r.y)*Math.log(1-p)}
    out[model]=data.length?{brier:brier/data.length,logLoss:loss/data.length}:null;
   }
   return out;
  }
  return {mode:'unit-proxy-research-only',total:rows.length,metrics:metrics(paired),newToLog:metrics(paired.filter(r=>r.newToLog)),paired,units:[...states.values()].map(s=>({subject:s.subject,unit:s.unit,days:s.days,unique:s.ids.size,success:s.success,failure:s.failure,bktLatent:s.L,pfaNext:sig(params.pfaIntercept+params.pfaSuccess*s.success+params.pfaFailure*s.failure)}))};
 }
 return Object.freeze({params,collect,evaluate});
};
const api=core();
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else if(typeof window!=='undefined')window.CPA_CAMO_Knowledge=api;

})();
