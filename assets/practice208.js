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
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 function question(r,mode,ai,variants){
  const m=source(r),base={id:r.id,subject:r.subject,topic:r.topic,trap:ai?.trap||m.trap,evidence:ai?.evidence||''};
  if(mode==='exam'){
   const v=variants&&ai?.variant;
   return {...base,prompt:v?v.statement:m.statement,answer:v?v.answer:m.answer,
    explanation:v?v.explanation:m.explanation,generated:!!v};
  }
  const correction=ai?.correction||m.correction;
  const trusted=[correction,m.explanation].filter(s=>s&&(m.answer==='O'||!key(s).includes(key(m.statement))));
  const truth=[...new Set([...trusted,m.exception].filter(Boolean))].join('\n');
  if(!trusted.length)return null;
  if(mode==='fix')return m.answer==='X'?{...base,prompt:'틀린 문장입니다. 오류를 바로잡으세요.\n'+m.statement,answer:truth}:null;
  const preferred=[...(ai?.keywords||[]),...m.keywords];
  const options=candidates(truth,preferred);
  if(mode==='free'){
   const hint=options.find(w=>w.length<=20&&/[가-힣A-Za-z]/.test(w)&&!/[=＝]/.test(w));
   return {...base,prompt:'원칙과 예외를 설명하세요 · '+(hint||r.topic),answer:truth};
  }
  if(!options.length)return null;
  const priority=words(ai?.keywords).filter(w=>options.includes(w));
  const marked=preferred.filter(w=>options.includes(w));
  const term=pick(priority.length?priority:marked.length?marked:options);
  return {...base,prompt:truth.split(term).join('〔　　　　〕'),answer:term,explanation:truth,options};
 }
 function draw(rows,o,notes){
  let pool=rows.filter(r=>(!o.subject||r.subject===o.subject)&&(!o.topic||r.topic===o.topic)&&
   r.stats.wrong>=o.min&&r.stats.wrong<=o.max);
  if(o.from||o.to)pool=F.range(pool,o.from||'0001-01-01',o.to||'9999-12-31');
  const entries=[];
  for(const r of pool){
   const note=notes.get(r.id);
   const q=question(r,o.mode,note?.basis===stamp(r)?note:null,o.variants);
   if(q)entries.push({r,q,rank:-Math.log(1-Math.random())/(o.mix==='weak'?Math.max(1,1+r.stats.score):1)});
  }
  entries.sort((a,b)=>a.rank-b.rank);
  const unique=new Set(),groups=new Map();
  const reps=new Set(F.group(entries.map(e=>e.r)).map(g=>g.rows[0]));
  for(const {r,q} of entries){
   const k=key(o.mode==='free'?q.prompt+'\n'+q.answer:q.prompt);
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
   correct:mode==='exam'?q.answer===q.choice:q.choice==='성공',sure:!!q.sure,seconds:Math.round((q.ms||0)/1000),generated:!!q.generated}));
  return {date:new Date().toISOString(),mode,seconds,details,score:details.filter(d=>d.correct).length,
   confident:details.filter(d=>!d.correct&&d.sure).length};
 }
 return {bank,source,stamp,preview,draw,report,candidates,question};
});
