(function(){
/* CAMO v1.1 research: temporal, intercept-only probability calibration. No live scheduling or storage. */
'use strict';
const calibrationCore=function calibrationCore(){
 const cfg=Object.freeze({minN:60,minDays:10,minClass:10,penalty:10,limit:3});
 const clip=p=>Math.min(1-1e-6,Math.max(1e-6,p));
 const sigmoid=z=>1/(1+Math.exp(-z));
 const logit=p=>Math.log(clip(p)/(1-clip(p)));
 const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
 const valid=r=>r&&validDay(r.day)&&typeof r.id==="string"&&r.id.length>0&&Number.isFinite(r.p)&&r.p>=0&&r.p<=1&&(r.y===0||r.y===1);
 function prepare(input){
   const grouped=new Map();
   for(const r of Array.isArray(input)?input:[]){
     if(!valid(r))continue;
     const key=JSON.stringify([r.day,r.id]),list=grouped.get(key)||[];list.push(r);grouped.set(key,list);
   }
   return [...grouped.values()].filter(a=>a.length===1).map(a=>a[0]).sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id));
 }
 function fit(rows){
   const n=rows.length,success=rows.reduce((s,r)=>s+r.y,0),days=new Set(rows.map(r=>r.day)).size;
   if(n<cfg.minN||days<cfg.minDays||Math.min(success,n-success)<cfg.minClass)return null;
   let offset=0;
   for(let i=0;i<30;i++){
     let grad=-cfg.penalty*offset,hess=cfg.penalty;
     for(const r of rows){const p=sigmoid(logit(r.p)+offset);grad+=r.y-p;hess+=p*(1-p)}
     const next=Math.max(-cfg.limit,Math.min(cfg.limit,offset+grad/hess));
     if(Math.abs(next-offset)<1e-9){offset=next;break}offset=next;
   }
   return {offset,n,days,success};
 }
 function metric(rows,key){
   if(!rows.length)return null;
   let brier=0,logLoss=0;
   for(const r of rows){const p=clip(r[key]);brier+=(p-r.y)**2;logLoss-=r.y*Math.log(p)+(1-r.y)*Math.log(1-p)}
   return {brier:brier/rows.length,logLoss:logLoss/rows.length};
 }
 function evaluate(input){
   const rows=prepare(input),prior=[],paired=[];let i=0,success=0;
   while(i<rows.length){
     let j=i+1;while(j<rows.length&&rows[j].day===rows[i].day)j++;
     const model=fit(prior),baseline=(success+1)/(prior.length+2);
     if(model)for(let k=i;k<j;k++){const r=rows[k];paired.push({day:r.day,id:r.id,y:r.y,raw:r.p,calibrated:sigmoid(logit(r.p)+model.offset),baseline,trainN:prior.length,offset:model.offset})}
     for(let k=i;k<j;k++){prior.push(rows[k]);success+=rows[k].y}i=j;
   }
   const n=paired.length,days=new Set(paired.map(r=>r.day)).size;
   const bins=Array.from({length:5},(_,i)=>({from:i/5,to:(i+1)/5,n:0,pSum:0,ySum:0}));
   for(const r of paired){const b=bins[Math.min(4,Math.floor(r.calibrated*5))];b.n++;b.pSum+=r.calibrated;b.ySum+=r.y}
   return {mode:"observation-only",total:rows.length,n,days,raw:metric(paired,"raw"),calibrated:metric(paired,"calibrated"),baseline:metric(paired,"baseline"),bins:bins.map(({from,to,n,pSum,ySum})=>({from,to,n,meanPrediction:n?pSum/n:null,observed:n?ySum/n:null})),paired,latestFit:fit(prior)};
 }
 function collect(items,asOf,camo){
   if(!validDay(asOf)||!camo||typeof camo.events!=="function"||typeof camo.update!=="function"||typeof camo.curve!=="function")return [];
   const list=(Array.isArray(items)?items:[]).filter(m=>m&&m.id&&m.sample!==true&&m.sample!=="예");
   const counts=new Map();for(const m of list){const id=String(m.id);counts.set(id,(counts.get(id)||0)+1)}
   const rows=[];
   for(const m of list){
     const id=String(m.id);if(counts.get(id)!==1)continue;
     let model=null,last=null;
     for(const e of camo.events(m,asOf)){
       const gap=last?(Date.parse(e.day+"T00:00:00Z")-Date.parse(last+"T00:00:00Z"))/86400000:0;
       if(model&&gap>0)rows.push({id,day:e.day,p:camo.curve(gap,model.S),y:e.y});
       model=camo.update(model,e.g,gap);last=e.day;
     }
   }
   return prepare(rows);
 }
 return Object.freeze({config:cfg,evaluate,collect});
};
const api=calibrationCore();
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else if(typeof window!=='undefined')window.CPA_CAMO_Calibration=api;

})();
