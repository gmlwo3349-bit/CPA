(function(){
'use strict';

const minimumRows=20,minimumItems=10,draws=600;
const average=(rows,value)=>rows.reduce((sum,row)=>sum+value(row),0)/rows.length;
const supported=(n,items)=>n>=minimumRows&&items>=minimumItems;
const key=row=>JSON.stringify([row.id,row.day]);
const brier=(p,y)=>(p-y)**2;
function logLoss(p,y){
 const bounded=Math.max(1e-6,Math.min(1-1e-6,p));
 return y?-Math.log(bounded):-Math.log1p(-bounded);
}

// Resample whole items. The paired loss difference is computed before resampling.
function estimate(rows,value){
 const clusters=new Map();
 for(const row of rows){
  const group=clusters.get(row.id)||{sum:0,n:0};
  group.sum+=value(row);group.n++;clusters.set(row.id,group);
 }
 const n=rows.length,items=clusters.size;
 if(!supported(n,items))return {n,items,value:null,interval:null};
 const groups=[...clusters.keys()].sort().map(id=>clusters.get(id));
 const point=groups.reduce((sum,group)=>sum+group.sum,0)/n;
 const distinct=groups.some(group=>Math.abs(group.sum/group.n-point)>1e-12);
 if(!distinct)return {n,items,value:point,interval:null};
 let seed=0x5e2a2026;
 const sample=[];
 for(let i=0;i<draws;i++){
  let sum=0,count=0;
  for(let j=0;j<items;j++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const group=groups[Math.floor(seed/4294967296*items)];
   sum+=group.sum;count+=group.n;
  }
  sample.push(sum/count);
 }
 sample.sort((a,b)=>a-b);
 return {n,items,value:point,interval:[sample[Math.floor(.025*(draws-1))],sample[Math.ceil(.975*(draws-1))]]};
}

function uniqueItemDays(rows){
 const byItemDay=new Map();
 for(const row of rows){
  const itemDay=key(row);
  byItemDay.set(itemDay,byItemDay.has(itemDay)?null:row);
 }
 return byItemDay;
}

function matchedRows(calibration,knowledge){
 const byItemDay=uniqueItemDays(knowledge);
 return [...uniqueItemDays(calibration)].flatMap(([itemDay,row])=>{
  const match=byItemDay.get(itemDay);
  if(!row||!match||match.y!==row.y)return [];
  return [{id:row.id,day:row.day,y:row.y,raw:row.raw,calibrated:row.calibrated,bkt:match.bkt,pfa:match.pfa,baseline:row.baseline}];
 });
}

function performance(rows,models,baseline){
 return models.map(model=>({
  model,
  brier:estimate(rows,row=>brier(row[model],row.y)),
  logLoss:estimate(rows,row=>logLoss(row[model],row.y)),
  deltaBrier:model===baseline?null:estimate(rows,row=>brier(row[model],row.y)-brier(row[baseline],row.y)),
  deltaLogLoss:model===baseline?null:estimate(rows,row=>logLoss(row[model],row.y)-logLoss(row[baseline],row.y))
 }));
}

function monthly(rows,models){
 const months=new Map();
 for(const row of rows){
  const month=row.day.slice(0,7),group=months.get(month)||[];
  group.push(row);months.set(month,group);
 }
 return [...months].sort(([a],[b])=>a.localeCompare(b)).map(([month,group])=>{
  const n=group.length,items=new Set(group.map(row=>row.id)).size;
  const values=supported(n,items)?Object.fromEntries(models.map(model=>[model,{
   brier:average(group,row=>brier(row[model],row.y)),
   logLoss:average(group,row=>logLoss(row[model],row.y))
  }])):null;
  return {month,n,items,values};
 });
}

function summarize(calibrationRows,knowledgeRows,transitions){
 const chronological=(a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id);
 const calibration=[...calibrationRows].sort(chronological);
 const knowledge=[...knowledgeRows].sort(chronological);
 const matched=matchedRows(calibration,knowledge);
 const models=['raw','calibrated','bkt','pfa','baseline'];
 const pfa=[0,.2,.4,.6,.8].map((from,i)=>{
  const to=(i+1)/5;
  const rows=knowledge.filter(row=>row.pfa>=from&&(row.pfa<to||(to===1&&row.pfa===1)));
  const gap=estimate(rows,row=>row.pfa-row.y);
  return {from,to,gap,meanPrediction:gap.value===null?null:average(rows,row=>row.pfa),
   observed:gap.value===null?null:average(rows,row=>row.y)};
 });
 const retention=[];
 for(const band of ['1-3','4-7','8-14','15-30','31+']){
  for(const prior of ['정답','헷갈림','오답']){
   const rows=transitions.filter(row=>row.band===band&&row.prior===prior);
   retention.push({band,prior,correct:estimate(rows,row=>Number(row.next==='정답'))});
  }
 }
 return {
  matched:performance(matched,models,'baseline'),
  calibration:performance(calibration,['raw','calibrated','baseline'],'baseline'),
  knowledge:performance(knowledge,['bkt','pfa','baseline'],'baseline'),
  trends:{
   calibration:monthly(calibration,['raw','calibrated','baseline']),
   knowledge:monthly(knowledge,['bkt','pfa','baseline']),
   matched:monthly(matched,models)
  },
  pfa,retention,
  evidence:supported(calibration.length,new Set(calibration.map(row=>row.id)).size)||
   supported(knowledge.length,new Set(knowledge.map(row=>row.id)).size)||
   retention.some(row=>row.correct.value!==null)
 };
}

function snapshot(report,capturedAt){
 if(!report?.evidence||typeof capturedAt!=='string'||!Number.isFinite(Date.parse(capturedAt)))return null;
 return {...report,format:'cpa-camo-research-v200.5.2',capturedAt};
}

const api=Object.freeze({summarize,snapshot});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else if(typeof window!=='undefined')window.CPA_CAMO_ResearchStatistics=api;
})();
