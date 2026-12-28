// Pure projections. Never attach a session or an annotation to a tracker record.
((factory)=>{
 if(typeof module==='object')module.exports=factory(require('./final-note.js'));
 else window.CPA208=factory(window.CPAFinalNote);
})(F=>{
 'use strict';
 const clean=s=>typeof s==='string'?s.trim():'';
 const words=s=>[...new Set((Array.isArray(s)?s:String(s||'').split('|')).map(clean).filter(Boolean))];
 const key=s=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase();
 function source(r){
  const m=r.source;
  return {id:r.id,subject:r.subject,topic:r.topic,statement:m.statement,answer:r.answer,
   explanation:clean(m.explanation),keywords:words(m.practiceKeywords),trap:clean(m.trap),
   correction:clean(m.correction),exception:clean(m.exception)};
 }
 const stamp=r=>JSON.stringify(source(r));
 function bank(items,day){
  return F.study(items,day).filter(r=>r.editable&&clean(r.source.statement)&&['O','X'].includes(r.answer));
 }
 function preview(data,rows){
  if(data?.format!=='cpa208-v1'||!Array.isArray(data.items))throw Error('파일 형식 오류');
  const byId=new Map(rows.map(r=>[r.id,r])),seen=new Set();
  return data.items.map(input=>{
   const r=byId.get(input?.id);
   if(!r||seen.has(r.id)||input.statement!==r.source.statement||input.basis!==stamp(r))throw Error('ID 중복 또는 원문 불일치');
   seen.add(r.id);
   const {keywords,correction,trap,variant,evidence}=input;
   if(!Array.isArray(keywords)||keywords.some(k=>!clean(k))||!clean(evidence)||
      typeof correction!=='string'||typeof trap!=='string'||!clean(variant?.statement)||
      !['O','X'].includes(variant.answer)||!clean(variant.explanation)||
      key(variant.statement)===key(input.statement))throw Error('핵심어·교정문·함정·변형 OX·근거를 확인하세요.');
   return {id:r.id,basis:input.basis,keywords:words(keywords),correction:clean(correction),trap:clean(trap),
    evidence:clean(evidence),variant:{statement:clean(variant.statement),answer:variant.answer,explanation:clean(variant.explanation)}};
  });
 }
 function candidates(text,preferred){
  const unique=a=>words(a).filter(w=>text.includes(w)&&w!==text);
  const first=unique(preferred);
  const rules=unique([...text.matchAll(/[^\n.;。]*[=＝][^\n;。]*|\d[\d,]*(?:\.\d+)?\s*(?:개월|년|월|일|시간|분|주|원|%|배|회)?/g)].map(m=>m[0]));
  for(const m of text.matchAll(/[=＝]\s*([^\n;。]+)/g))rules.push(m[1].trim());
  const terms=unique(text.match(/[가-힣A-Za-z]{2,}/g)||[]);
  return words([...first,...rules,...terms]);
 }
 // Fold local runs newest first, tolerating pre-208.1 reports.
 function progress(runs){
  const stats=new Map(),recent=new Map();
  let round=0;
  for(const run of runs){
   if(run.mode!=='blank')continue;
   for(const d of run.details){
    if(!d.recall)continue;
    const {basis,results}=d.recall;
    if(round<2&&!recent.has(basis))recent.set(basis,2-round);
    for(const [term,result] of results){
     const id=JSON.stringify([basis,term]);
     if(!stats.has(id))stats.set(id,{id:d.id,subject:d.subject,topic:d.topic,term,attempts:0,success:0,failures:0,last:result,date:run.date,round});
     const s=stats.get(id);
     s.attempts++;s.success+=Number(result==='성공');s.failures+=Number(result==='실패');
     s.rate=s.success/s.attempts;
    }
   }
   round++;
  }
  return {stats,recent};
 }
 function priority(s){
  if(!s)return 1;
  return s.rate===1?0:2+(1-s.rate)+(s.last==='실패'?1:0)+s.failures/(100+s.failures);
 }
 const math=/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\[\[[\s\S]*?\]\]|\$[^$\n]+\$/g;
 function safeTerms(text,preferred){
  const formulas=text.match(math)||[],seen=new Set();
  const plain=text.replace(math,'\n').replace(/^[^\n;。]*[=＝][^\n;。]*/gm,s=>{formulas.push(s);return '\n'});
  return candidates(plain,preferred).filter(w=>{
   const k=key(w);
   if(!k||w.length>120||seen.has(k)||!plain.includes(w)||formulas.some(f=>key(f).includes(k)))return false;
   if(/^\d/.test(w)&&text.split(w).slice(0,-1).some(s=>/\d$/.test(s)))return false;
   if(/[\n\\${}＝=]/.test(w)||!/[가-힣a-z0-9]/i.test(w))return false;
   seen.add(k);return true;
  });
 }
 function mask(q,terms){
  const text=q.explanation;
  const ordered=terms.slice().sort((a,b)=>text.indexOf(a)-text.indexOf(b));
  let prompt=text;
  for(const [i,w] of ordered.entries()){
   const pattern=Array.from(w.replace(/\s/g,''),c=>c.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&')).join('\\s*');
   const next=prompt.replace(new RegExp(pattern,'giu'),ordered.length===1?'〔　　　　〕':'〔　'+String.fromCharCode(0x2460+i)+'　〕');
   if(next===prompt)return false;
   prompt=next;
  }
  if(ordered.some(w=>key(prompt.replace(/〔[^〕]*〕/g," ")).includes(key(w)))||!/[가-힣a-z0-9]/i.test(prompt.replace(/〔[^〕]*〕/g,'')))return false;
  q.terms=ordered;q.prompt=prompt;q.answer=ordered.join(' / ');q.grades=[];q.draft='';
  return true;
 }
 function rotate(q,order){
  if(!order){
   const start=q.options.indexOf(q.anchor)+1;
   order=q.options.slice(start).concat(q.options.slice(0,start));
  }
  for(const w of order){
   if(q.terms?.includes(w))continue;
   if(!q.multi){if(mask(q,[w])){q.anchor=w;return true}continue}
   for(const v of order){
    if(key(w).includes(key(v))||key(v).includes(key(w)))continue;
    if(mask(q,[w,v])){q.anchor=w;return true}
   }
  }
  return false;
 }
 function blank(base,r,truth,preferred,ai,o){
  const options=safeTerms(truth,preferred);
  // Compact content revision independent of learning history.
  let hash=2166136261;
  for(const c of stamp(r)+truth)hash=Math.imul(hash^c.codePointAt(0),16777619);
  const basis=JSON.stringify([r.id,hash]);
  const score=w=>priority(o.progress?.stats.get(JSON.stringify([basis,w])));
  const ranked=options.map(w=>({w,score:score(w),marked:ai?.keywords?.includes(w)?2:preferred.includes(w)?1:0,jitter:Math.random()}))
   .sort((a,b)=>b.score-a.score||b.marked-a.marked||a.jitter-b.jitter);
  const q={...base,basis,explanation:truth,options,multi:!!o.multi,recent:o.progress?.recent.get(basis)||0};
  if(!rotate(q,ranked.map(x=>x.w)))return null;
  q.priority=Math.max(...q.terms.map(score));
  return q;
 }
 function question(r,mode,ai,variants,o={}){
  const m=source(r),base={id:r.id,subject:r.subject,topic:r.topic,trap:ai?.trap||m.trap,evidence:ai?.evidence||''};
  if(mode==='exam'){
   const v=variants&&ai?.variant;
   return {...base,prompt:v?v.statement:m.statement,answer:v?v.answer:m.answer,
    explanation:v?v.explanation:m.explanation,generated:!!v};
  }
  const correction=ai?.correction||m.correction;
  const wrong=key(m.statement).replace(/[.!?。]+$/,'');
  const safe=s=>s&&(m.answer==='O'||!key(s).includes(wrong));
  const trusted=[correction,m.correction,m.explanation].filter(safe);
  const truth=[...new Set([...trusted,...[m.exception].filter(safe)])].join('\n');
  if(!trusted.length)return null;
  if(mode==='fix')return m.answer==='X'?{...base,prompt:'틀린 문장입니다. 오류를 바로잡으세요.\n'+m.statement,answer:truth}:null;
  const preferred=[...(ai?.keywords||[]),...m.keywords];
  if(mode==='free')return {...base,prompt:'원칙과 예외를 설명하세요 · '+r.topic,answer:truth};
  return blank(base,r,truth,preferred,ai,o);
 }
 function draw(rows,o,notes){
  let pool=rows.filter(r=>(!o.subject||r.subject===o.subject)&&(!o.topic||r.topic===o.topic)&&
   r.stats.wrong>=o.min&&r.stats.wrong<=o.max);
  if(o.from||o.to)pool=F.range(pool,o.from||'0001-01-01',o.to||'9999-12-31');
  const entries=[];
  for(const r of pool){
   const note=notes.get(r.id);
   const q=question(r,o.mode,note?.basis===stamp(r)?note:null,o.variants,o);
   if(q)entries.push({r,q,rank:-Math.log(1-Math.random())/(o.mix==='weak'?Math.max(1,1+r.stats.score):1)});
  }
  entries.sort((a,b)=>o.mode==='blank'?(a.q.recent-b.q.recent||b.q.priority-a.q.priority||a.rank-b.rank):a.rank-b.rank);
  const unique=new Set(),groups=new Map();
  const reps=new Set(F.group(entries.map(e=>e.r)).map(g=>g.rows[0]));
  for(const {r,q} of entries){
   const k=key(o.mode==='blank'?q.explanation:o.mode==='free'?q.prompt+'\n'+q.answer:q.prompt);
   if(!reps.has(r)||unique.has(k))continue;
   unique.add(k);
   const bucket=o.mix==='even'?(o.subject?r.topic:r.subject):'all';
   if(!groups.has(bucket))groups.set(bucket,[]);
   groups.get(bucket).push(q);
  }
  const result=[];
  while(groups.size&&result.length<o.count)for(const [k,list] of groups){
   result.push(list.shift());
   if(!list.length)groups.delete(k);
   if(result.length>=o.count)break;
  }
  return result;
 }
 function report(items,mode,seconds){
  const details=items.map(q=>({id:q.id,subject:q.subject,topic:q.topic,choice:q.choice||'미응답',
   correct:mode==='exam'?q.answer===q.choice:q.choice==='성공',sure:!!q.sure,seconds:Math.round((q.ms||0)/1000),generated:!!q.generated,
   ...(q.terms?{recall:{basis:q.basis,results:q.terms.flatMap((w,i)=>q.grades[i]?[[w,q.grades[i]]]:[])}}:{})}));
  return {date:new Date().toISOString(),mode,seconds,details,score:details.filter(d=>d.correct).length,
   confident:details.filter(d=>!d.correct&&d.sure).length};
 }
 return {bank,source,stamp,preview,draw,report,candidates,question,progress,rotate,priority,mask};
});
