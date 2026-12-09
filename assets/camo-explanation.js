/* CAMO v1.6: optional self-explanation prompt preview. Research only. */
'use strict';
const core=function core(){
 const str=x=>typeof x==='string'?x.trim():'';
 const id=x=>x==null?'':String(x).trim();
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const dayGap=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
 function preview(selected,asOf,options={}){
  const input=Array.isArray(selected)?selected:[],counts=new Map();
  const max=Number.isInteger(options.maxPrompts)?Math.min(10,Math.max(0,options.maxPrompts)):5;
  if(!validDay(asOf))return {mode:'research-only',inputCount:input.length,prompts:[]};
  for(const m of input){const k=id(m?.id);counts.set(k,(counts.get(k)||0)+1)}
  const candidates=[];
  for(let position=0;position<input.length;position++){
   const m=input[position],k=id(m?.id);
   if(!k||counts.get(k)!==1||m.sample===true||m.sample==='예'||!str(m.statement)||!str(m.explanation))continue;
   const dates=new Map();
   for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
    if(!h||h.schedule==='practice-v80'||!validDay(h.date)||h.date>=asOf||dayGap(h.date,asOf)>30||!['정답','오답','헷갈림'].includes(h.result))continue;
    const a=dates.get(h.date)||[];a.push(h.result);dates.set(h.date,a);
   }
   const history=[...dates].filter(([,a])=>a.length===1).sort((a,b)=>a[0].localeCompare(b[0]));
   if(history.length<2)continue;
   const weak=history.filter(([,a])=>a[0]!=='정답').length;
   if(weak<2)continue;
   candidates.push({id:k,position,observedDays:history.length,weakDays:weak,lastDay:history[history.length-1][0],priority:weak/history.length});
  }
  candidates.sort((a,b)=>b.priority-a.priority||b.weakDays-a.weakDays||b.lastDay.localeCompare(a.lastDay)||a.id.localeCompare(b.id));
  // Never return answers or explanation content in the pre-feedback prompt plan.
  const prompts=candidates.slice(0,max).map(({id,position,observedDays,weakDays})=>({id,position,observedDays,weakDays,prompt:'정답을 선택하기 전에 성립 근거 또는 예외를 스스로 떠올려 보세요.'}));
  return {mode:'research-only',inputCount:input.length,prompts};
 }
 function summarize(records){
  const rows=Array.isArray(records)?records:[],counts=new Map();
  for(const r of rows){const k=id(r?.sessionId);counts.set(k,(counts.get(k)||0)+1)}
  let prompted=0,skipped=0,revealed=0,unknown=0;
  for(const r of rows){
   const k=id(r?.sessionId);
   if(!k||counts.get(k)!==1||!id(r?.itemId)||!validDay(r?.day)||r.promptShown!==true){unknown++;continue}
   if(r.action==='skip')skipped++;else if(r.action==='reveal')revealed++;else {unknown++;continue}
   prompted++;
  }
  return {mode:'interaction-only',prompted,skipped,revealed,unknown,completionRate:prompted?revealed/prompted:null};
 }
 return Object.freeze({preview,summarize});
};
module.exports=core();
