/* CAMO v1.4: explicit contrast-link preview of preselected optional candidates. No scheduling. */
'use strict';
const core=function core(){
 const text=v=>typeof v==='string'?v.trim():'';
 const id=m=>m?.id==null?'':String(m.id).trim();
 const key=(s,u)=>JSON.stringify([s,u]);
 const valid=m=>m&&id(m)&&m.sample!==true&&m.sample!=='예'&&text(m.subject)&&text(m.subsubject);
 const pairKey=(a,b)=>JSON.stringify([a,b].sort());
 function preview({selected=[],links=[],maxPairs=10}={}){
  // The input is ONLY already selected optional candidates; never use this
  // function to build a due queue or to replace mandatory reviews.
  const input=Array.isArray(selected)?selected:[],counts=new Map();
  for(const m of input){const k=id(m);counts.set(k,(counts.get(k)||0)+1)}
  const registry=new Map(),conflicts=new Set();
  for(const e of Array.isArray(links)?links:[]){
   const subject=text(e?.subject),a=text(e?.a),b=text(e?.b),reference=text(e?.reference);
   // Explicit caller-verified configuration; the flag itself is not verification.
   if(e?.verified!==true||!subject||!a||!b||a===b||!reference)continue;
   const ka=key(subject,a),kb=key(subject,b),k=pairKey(ka,kb);
   if(registry.has(k)&&registry.get(k).reference!==reference)conflicts.add(k);
   else registry.set(k,{a:ka,b:kb,reference});
  }
  for(const k of conflicts)registry.delete(k);
  const limit=Number.isInteger(maxPairs)?Math.max(0,Math.min(10,maxPairs)):0;
  const eligible=input.map((m,i)=>valid(m)&&counts.get(id(m))===1?{id:id(m),key:key(text(m.subject),text(m.subsubject)),i}:null);
  const used=new Set(),paired=[],byFirst=new Map();
  for(let i=0;i<eligible.length&&paired.length<limit;i++){
   const a=eligible[i];if(!a||used.has(i))continue;
   for(let j=i+1;j<eligible.length;j++){
    const b=eligible[j];if(!b||used.has(j)||a.key===b.key)continue;
    const link=registry.get(pairKey(a.key,b.key));if(!link)continue;
    used.add(i);used.add(j);byFirst.set(i,j);
    paired.push({first:a.id,second:b.id,reference:link.reference,originalDistance:j-i});
    break;
   }
  }
  const positions=[];
  for(let i=0;i<input.length;i++){
   if(byFirst.has(i)){positions.push(i,byFirst.get(i));continue}
   if(!used.has(i))positions.push(i);
  }
  // Return indices, not mutated question objects; all inputs retained exactly.
  return {mode:'research-only',inputCount:input.length,validLinkCount:registry.size,pairCount:paired.length,pairs:paired,positions,orderedIds:positions.map(i=>id(input[i])),changed:positions.some((v,i)=>v!==i)};
 }
 return Object.freeze({preview});
};
module.exports=core();
