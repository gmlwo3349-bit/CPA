/* CAMO v1.5: reviewed theory variant eligibility and first logged transfer assessment. Research only. */
'use strict';
const core=function core(){
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const str=x=>typeof x==='string'?x.trim():'';
 const norm=x=>str(x).normalize('NFKC').replace(/\s+/g,'');
 const id=x=>x==null?'':String(x).trim();
 const list=x=>Array.isArray(x)?x:[];
 const tally=(xs,fn)=>{const m=new Map();for(const x of xs){const k=fn(x);m.set(k,(m.get(k)||0)+1)}return m};
 function eligible(items,variants,asOf){
  if(!validDay(asOf))return [];
  const originals=list(items),candidates=list(variants),itemCounts=tally(originals,m=>id(m?.id)),variantCounts=tally(candidates,v=>id(v?.id)),textCounts=tally(candidates,v=>norm(v?.statement));
  const existing=new Set(originals.map(m=>norm(m?.statement)).filter(Boolean));
  const parents=new Map(originals.filter(m=>m&&id(m.id)&&itemCounts.get(id(m.id))===1&&m.sample!==true&&m.sample!=='예'&&str(m.statement)).map(m=>[id(m.id),m]));
  const result=[];
  for(const v of candidates){
   const k=id(v?.id),parent=parents.get(id(v?.sourceId)),statement=str(v?.statement),normalized=norm(statement);
   if(!k||!parent||itemCounts.has(k)||variantCounts.get(k)!==1||!normalized||textCounts.get(normalized)!==1||existing.has(normalized))continue;
   if(v.sourceStatement!==parent.statement||v.verified!==true||!str(v.reviewer)||!str(v.reference)||!str(v.explanation)||!['O','X'].includes(v.answer))continue;
   if(!validDay(v.verifiedOn)||!validDay(v.effectiveFrom)||!validDay(v.effectiveThrough)||v.effectiveFrom>asOf||v.effectiveThrough<asOf||v.verifiedOn>asOf||v.effectiveFrom>v.effectiveThrough)continue;
   if(!str(v.revision))continue;
   result.push({id:k,sourceId:id(parent.id),sourceStatement:parent.statement,subject:str(parent.subject),unit:str(parent.subsubject),statement,answer:v.answer,explanation:str(v.explanation),reference:str(v.reference),reviewer:str(v.reviewer),revision:str(v.revision),verifiedOn:v.verifiedOn,effectiveFrom:v.effectiveFrom,effectiveThrough:v.effectiveThrough});
  }
  return result.sort((a,b)=>a.id.localeCompare(b.id));
 }
 function assess(items,variants,attempts,asOf){
  if(!validDay(asOf))return {mode:'research-only',n:0,correct:0,wrong:0,unsure:0,observedCorrect:null,displayRate:null,uniqueSources:0,rows:[]};
  const logs=new Map();
  for(const a of list(attempts)){
   const k=id(a?.variantId);if(!k)continue;
   const batch=logs.get(k)||[];batch.push(a);logs.set(k,batch);
  }
  const rows=[];
  for(const [k,batch] of logs){
   // Unknown date or ambiguous earliest exposure cannot establish first logged attempt.
   if(batch.some(a=>!validDay(a.day)))continue;
   const prior=batch.filter(a=>a.day<=asOf).sort((a,b)=>a.day.localeCompare(b.day));
   if(!prior.length||prior.filter(a=>a.day===prior[0].day).length!==1)continue;
   const a=prior[0],v=eligible(items,variants,a.day).find(x=>x.id===k);
   if(!v||a.revision!==v.revision||a.statement!==v.statement||a.feedbackBefore!==false||!['O','X','?'].includes(a.choice))continue;
   const parent=list(items).find(m=>id(m?.id)===v.sourceId);
   // Require an earlier, regular decisive source review; same-day recall does not qualify.
   const earlier=list(parent?.reviewHistory).filter(h=>h&&validDay(h.date)&&h.date<a.day&&h.schedule!=='practice-v80'&&['정답','오답','헷갈림'].includes(h.result));
   const days=tally(earlier,h=>h.date);
   if(!earlier.some(h=>days.get(h.date)===1&&h.result==='정답'))continue;
   rows.push({variantId:k,sourceId:v.sourceId,day:a.day,result:a.choice==='?'?'헷갈림':a.choice===v.answer?'정답':'오답'});
  }
  rows.sort((a,b)=>a.day.localeCompare(b.day)||a.variantId.localeCompare(b.variantId));
  const n=rows.length,correct=rows.filter(r=>r.result==='정답').length,wrong=rows.filter(r=>r.result==='오답').length,unsure=n-correct-wrong,uniqueSources=new Set(rows.map(r=>r.sourceId)).size;
  return {mode:'research-only',n,correct,wrong,unsure,observedCorrect:n?correct/n:null,displayRate:n>=20&&uniqueSources>=10?correct/n:null,uniqueSources,rows};
 }
 return Object.freeze({eligible,assess});
};
module.exports=core();
