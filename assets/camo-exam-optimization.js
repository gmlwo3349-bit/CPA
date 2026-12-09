/* CAMO v2.0: budget-constrained marginal gain reference preview; no live scheduling. */
'use strict';
const core=function core(){
 const str=x=>typeof x==='string'?x.trim():'';
 const id=x=>x==null?'':String(x).trim();
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
 // Preserve every mandatory position. Optimize only the optional remainder.
 // Input gains are caller-supplied reference projections, not calibrated effects.
 function preview({mandatory=[],optional=[],projections=[],asOf,examDay,maxUnique=250,secondsBudget}={}){
  const required=Array.isArray(mandatory)?mandatory:[],pool=Array.isArray(optional)?optional:[];
  const out={mode:'research-only',status:'invalid-input',mandatoryIds:required.map(m=>id(m?.id)),optionalIds:[],mandatoryCount:required.length,selectedSeconds:0,weightedGain:0,eligibleCount:0,excludedCount:pool.length,coverage:{missingProjection:0,invalid:0,duplicate:0,nonpositive:0},shortfall:null};
  if(!validDay(asOf)||!validDay(examDay)||examDay<asOf||!Number.isInteger(maxUnique)||maxUnique<0||maxUnique>250||!Number.isInteger(secondsBudget)||secondsBudget<0||secondsBudget>36000)return out;
  const mandatorySet=new Set(out.mandatoryIds);
  if(mandatorySet.size!==required.length||out.mandatoryIds.some(x=>!x)||required.some(m=>m?.sample===true||m?.sample==='예'))return {...out,status:'invalid-mandatory'};
  if(required.length>=maxUnique)return {...out,status:'mandatory-only',shortfall:0};
  const counts=new Map(),preds=new Map();
  for(const m of pool){const k=id(m?.id);counts.set(k,(counts.get(k)||0)+1)}
  for(const p of Array.isArray(projections)?projections:[]){const k=id(p?.id),a=preds.get(k)||[];a.push(p);preds.set(k,a)}
  const candidates=[];
  for(const m of pool){
   const k=id(m?.id);
   if(!k||m?.sample===true||m?.sample==='예'||!str(m?.subject)){out.coverage.invalid++;continue}
   if(counts.get(k)!==1||mandatorySet.has(k)){out.coverage.duplicate++;continue}
   const ps=preds.get(k)||[];
   if(ps.length!==1){out.coverage.missingProjection++;continue}
   const p=ps[0];
   if(p.asOf!==asOf||p.examDay!==examDay||p.method!=='single-review-reference'||!finite(p.without,0,1)||!finite(p.withReview,0,1)||!Number.isInteger(p.seconds)||!finite(p.seconds,1,600)||!finite(p.weight,0.25,4)){out.coverage.invalid++;continue}
   const gain=p.withReview-p.without;if(gain<=0){out.coverage.nonpositive++;continue}
   candidates.push({id:k,subject:str(m.subject),seconds:p.seconds,gain,weight:p.weight,value:gain*p.weight,score:gain*p.weight/p.seconds});
  }
  candidates.sort((a,b)=>b.score-a.score||b.value-a.value||a.seconds-b.seconds||a.id.localeCompare(b.id));
  const slots=maxUnique-required.length,chosen=[];
  for(const c of candidates){
   if(chosen.length>=slots)break;
   if(out.selectedSeconds+c.seconds>secondsBudget)continue;
   chosen.push(c);out.selectedSeconds+=c.seconds;out.weightedGain+=c.value;
  }
  out.status='ok';out.eligibleCount=candidates.length;out.excludedCount=pool.length-candidates.length;out.optionalIds=chosen.map(c=>c.id);out.shortfall=slots-chosen.length;
  out.rows=chosen.map(c=>({...c}));out.unusedOptionalSeconds=secondsBudget-out.selectedSeconds;
  return out;
 }
 return Object.freeze({preview});
};
module.exports=core();
