/* CAMO v2.0-B: aggregate-only local research audit; no network or live scheduler. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const camo=require('../assets/camo-v1.js');
const calibration=require('../assets/camo-calibration.js');
const uncertainty=require('../assets/camo-uncertainty.js');
const knowledge=require('../assets/camo-knowledge.js');
const contrast=require('../assets/camo-contrast.js');
const transfer=require('../assets/camo-transfer.js');
const explanation=require('../assets/camo-explanation.js');
const optPath=path.join(__dirname,'../assets/camo-exam-optimization.js');
const optimization=fs.existsSync(optPath)?require(optPath):null;
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const id=x=>x==null?'':String(x).trim();
const array=x=>Array.isArray(x)?x:[];
function extract(snapshot){
 if(Array.isArray(snapshot))return snapshot;
 if(snapshot&&Array.isArray(snapshot.mistakes))return snapshot.mistakes;
 throw new Error('Unsupported snapshot: expected an array or object with mistakes array');
}
function audit(snapshot,{asOf,examDay,scenario}={}){
 if(!validDay(asOf)||!validDay(examDay)||examDay<asOf)throw new Error('Explicit valid asOf and examDay required');
 const input=extract(snapshot),counts=new Map();
 for(const m of input){const k=id(m?.id);counts.set(k,(counts.get(k)||0)+1)}
 const items=input.filter(m=>m&&id(m.id)&&counts.get(id(m.id))===1&&m.sample!==true&&m.sample!=='예');
 const byId=new Map(items.map(m=>[id(m.id),m]));
 const select=ids=>{
  if(!Array.isArray(ids)||ids.some(x=>typeof x!=='string'||!byId.has(id(x)))||new Set(ids.map(id)).size!==ids.length)throw new Error('Invalid explicit scenario item IDs');
  return ids.map(x=>byId.get(id(x)));
 };
 const reference=camo.evaluate(items,asOf);
 const c=calibration.evaluate(calibration.collect(items,asOf,camo));
 const u=uncertainty.summarize(items,asOf),k=knowledge.evaluate(items,asOf);
 const projection=camo.examProjection(items,asOf,examDay);
 // Expose aggregates, never item IDs, statements, reviewer data, or raw predictions.
 const out={schema:'camo-research-audit-v1',mode:'local-observation-only',asOf,examDay,
  coverage:{input:input.length,eligibleItems:items.length,excludedItems:input.length-items.length,referenceItems:reference.rows.length,projectionItems:projection.length},
  reference:{n:reference.n,brier:reference.brier,logLoss:reference.logLoss,baselineBrier:reference.baseBrier,baselineLogLoss:reference.baseLogLoss},
  calibration:{total:c.total,n:c.n,days:c.days,raw:c.raw,calibrated:c.calibrated,baseline:c.baseline,bins:c.bins.map(b=>({from:b.from,to:b.to,n:b.n,meanPrediction:b.n>=20?b.meanPrediction:null,observed:b.n>=20?b.observed:null}))},
  uncertainty:{pairCount:u.pairCount,uniqueItems:u.uniqueItems,groups:u.groups.map(g=>({band:g.band,prior:g.prior,n:g.n,unique:g.unique,counts:g.counts,displayRate:g.displayRate}))},
  knowledge:{total:k.total,metrics:k.metrics,newToLog:k.newToLog,unitCount:k.units.length},
  readiness:{contrast:'requires-reviewed-links-and-explicit-optional-ids',explanation:'requires-explicit-selected-ids',transfer:'requires-reviewed-variants-and-attempts',optimization:optimization?'requires-explicit-optional-ids-costs-weights-and-budget':'module-not-installed'},
  scenarios:{}
 };
 if(scenario!=null){
  if(typeof scenario!=='object'||Array.isArray(scenario))throw new Error('Invalid scenario');
  if(scenario.contrast){
   const z=contrast.preview({selected:select(scenario.contrast.optionalIds),links:array(scenario.contrast.links),maxPairs:scenario.contrast.maxPairs});
   out.scenarios.contrast={inputCount:z.inputCount,validLinkCount:z.validLinkCount,pairCount:z.pairCount,changed:z.changed};
  }
  if(scenario.explanation){
   const z=explanation.preview(select(scenario.explanation.selectedIds),asOf,{maxPrompts:scenario.explanation.maxPrompts});
   out.scenarios.explanation={inputCount:z.inputCount,promptCount:z.prompts.length};
  }
  if(scenario.transfer){
   const z=transfer.assess(items,array(scenario.transfer.variants),array(scenario.transfer.attempts),asOf);
   out.scenarios.transfer={n:z.n,correct:z.correct,wrong:z.wrong,unsure:z.unsure,uniqueSources:z.uniqueSources,displayRate:z.displayRate};
  }
  if(scenario.optimization){
   if(!optimization){out.scenarios.optimization={status:'module-not-installed'};}
   else{
    const s=scenario.optimization,mandatory=select(s.mandatoryIds),optional=select(s.optionalIds);
    const details=new Map();
    for(const d of array(s.costsAndWeights)){const key=id(d?.id),a=details.get(key)||[];a.push(d);details.set(key,a)}
    const projections=projection.flatMap(p=>{
     const a=details.get(id(p.id))||[];
     return a.length===1?[{id:p.id,asOf,examDay,method:'single-review-reference',without:p.without,withReview:p.withReview,seconds:a[0].seconds,weight:a[0].weight}]:[];
    });
    const z=optimization.preview({mandatory,optional,projections,asOf,examDay,maxUnique:s.maxUnique,secondsBudget:s.secondsBudget});
    out.scenarios.optimization={status:z.status,mandatoryCount:z.mandatoryCount,selectedCount:z.optionalIds.length,selectedSeconds:z.selectedSeconds,weightedGain:z.weightedGain,eligibleCount:z.eligibleCount,shortfall:z.shortfall,coverage:z.coverage};
   }
  }
 }
 return out;
}
if(require.main===module){
 try{
  const [file,asOf,examDay,scenarioFile]=process.argv.slice(2);
  if(!file||!asOf||!examDay||process.argv.length>6)throw new Error('Usage: node scripts/camo-research-audit.cjs BACKUP.json YYYY-MM-DD YYYY-MM-DD [SCENARIO.json]');
  const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
  const result=audit(read(file),{asOf,examDay,scenario:scenarioFile?read(scenarioFile):undefined});
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
 }catch{process.stderr.write('CAMO audit failed: check file format, explicit dates and scenario IDs. No report produced.\n');process.exitCode=1;}
}
module.exports={audit,extract};
