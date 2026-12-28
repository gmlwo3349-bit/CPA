// Read-only OX comparison. Similarity is lexical, never a judgement about correctness.
(()=>{
 'use strict';
 const clean=x=>String(x??'').trim();
 const compact=s=>clean(s).normalize('NFC').replace(/\s+/gu,'').replace(/[。.]$/u,'');
 const grams=s=>{
  const set=new Set();
  for(let i=0;i<s.length-2;i++)set.add(s.slice(i,i+3));
  return set;
 };
 function row(m){
  const raw=clean(m?.statement),key=compact(raw);
  if(!key||!clean(m.subject)||m.sample===true||m.sample==='예')return null;
  const answer=m.oxMode===false?'':clean(m.actualJudgment||(m.oxMode===true?m.correctAnswer:'')).toUpperCase();
  return {id:clean(m.id),subject:clean(m.subject),topic:clean(m.subsubject)||clean(m.chapter)||'미분류',
   raw,key,answer:['O','X'].includes(answer)?answer:'',m};
 }
 function bank(items){
  const list=[],freq=new Map();
  for(const m of items||[]){
   const r=row(m);
   if(!r?.id||!r.answer)continue;
   freq.set(r.id,(freq.get(r.id)||0)+1);list.push(r);
  }
  return list.filter(r=>freq.get(r.id)===1);
 }
 function score(a,b,shared){
  if(a.subject!==b.subject||a.id===b.id)return 0;
  if(a.key===b.key)return 1;
  if(Math.min(a.key.length,b.key.length)<9)return 0;
  a.tokens??=grams(a.key);b.tokens??=grams(b.key);
  if(shared===undefined){
   shared=0;
   for(const g of a.tokens)if(b.tokens.has(g))shared++;
  }
  const dice=2*shared/(a.tokens.size+b.tokens.size);
  return shared>=6&&dice>=0.58?dice:0;
 }
 function find(query,items){
  const a=row(query);
  if(!a)return [];
  const out=[];
  for(const b of bank(items)){
   if(a.subject!==b.subject||a.id===b.id)continue;
   if(a.key!==b.key&&Math.min(a.key.length,b.key.length)<9)continue;
   // Reject distant candidates before allocating sets for the full bank.
   if(a.key!==b.key){
    a.tokens??=grams(a.key);
    let hit=0;
    for(let i=0;i<b.key.length-2&&hit<6;i++)if(a.tokens.has(b.key.slice(i,i+3)))hit++;
    if(hit<6)continue;
   }
   const similarity=score(a,b);
   if(similarity)out.push({a,b,similarity,opposite:!!a.answer&&a.answer!==b.answer,exact:a.key===b.key});
  }
  return out.sort((x,y)=>y.exact-x.exact||y.opposite-x.opposite||y.similarity-x.similarity).slice(0,3);
 }
 function wrongDays(m,day){
  const days=new Set();
  for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
   if(!['v72','legacy'].includes(h?.schedule)||h.result!=='오답'||!/^\d{4}-\d\d-\d\d$/.test(h.date))continue;
   const ms=Date.parse(h.date+'T00:00:00Z'),gap=(Date.parse(day)-ms)/86400000;
   if(gap>=0&&gap<90&&new Date(ms).toISOString().slice(0,10)===h.date)days.add(h.date);
  }
  return days.size;
 }
 // Only compare previously missed items with different stored answers.
 function* scan(items,day){
  const index=new Map(),best=new Map();
  for(const b of bank(items)){
   b.errors=wrongDays(b.m,day);
   if(!b.errors)continue;
   b.tokens=grams(b.key);
   const bucket=answer=>{
    const key=JSON.stringify([b.subject,answer]);
    if(!index.has(key))index.set(key,new Map());
    return index.get(key);
   };
   const own=bucket(b.answer),other=bucket(b.answer==='O'?'X':'O'),counts=new Map();
   for(const g of [...b.tokens,'exact:'+b.key]){
    for(const a of other.get(g)||[])counts.set(a,(counts.get(a)||0)+1);
    if(!own.has(g))own.set(g,[]);
    own.get(g).push(b);
   }
   for(const [a,n] of counts){
    if(n<6&&a.key!==b.key)continue;
    const similarity=score(a,b,n);
    if(!similarity)continue;
    const key=JSON.stringify([a.subject,...[a.topic,b.topic].sort()]);
    const rank=Math.max(a.errors,b.errors)+similarity;
    if(!best.has(key)||rank>best.get(key).rank)best.set(key,{a,b,similarity,rank,exact:a.key===b.key,opposite:true});
   }
   yield;
  }
  return [...best.values()].sort((x,y)=>y.rank-x.rank);
 }
 function pairs(items,day){
  const it=scan(items,day);
  let step;
  do{step=it.next()}while(!step.done);
  return step.value;
 }
 if(typeof module!=='undefined'&&module.exports){module.exports={find,pairs,wrongDays,row,score};return}
 const el=id=>document.getElementById(id);
 function node(tag,text){
  const n=document.createElement(tag);n.textContent=text;return n;
 }
 function example(r,other){
  const box=node('div',''),words=new Set(other.raw.split(/\s+/));
  box.append(node('strong',r.answer||'미선택'));
  for(const part of r.raw.split(/(\s+)/)){
   if(!part.trim()||words.has(part))box.append(part);
   else box.append(node('mark',part));
  }
  if(r.m.explanation)box.append(node('p',clean(r.m.explanation)));
  return box;
 }
 function compare(p,analysis=false){
  const fold=node('details','');
  const label=p.exact?(p.opposite?'같은 표현 · 정답 불일치 확인':'같은 표현'):p.opposite?'정답이 다른 유사 지문':'유사 지문';
  const title=analysis?p.a.subject+' · '+[...new Set([p.a.topic,p.b.topic])].join(' / '):label+' · '+p.b.topic;
  fold.append(node('summary',title));
  if(analysis)fold.append(node('b',label+' · 정규 오답 '+p.a.errors+'일 / '+p.b.errors+'일'));
  fold.append(example(p.a,p.b),example(p.b,p.a));
  return fold;
 }
 function display(host,query){
  host.replaceChildren();
  const found=find(query,state.mistakes);
  if(!found.length)return;
  host.append(node('small','표현이 비슷한 문항 · 서로 다른 어절을 표시합니다.'));
  for(const p of found)host.append(compare(p));
 }
 const draft=el('similarDraft'),review=el('similarReview'),panel=el('similarAnalysis');
 if(!draft||!review||!panel)return;
 let timer;
 function reset(){clearTimeout(timer);draft.replaceChildren()}
 function schedule(){
  reset();
  timer=setTimeout(()=>{
   display(draft,{id:editingMistakeId,subject:el('mistakeSubject').value,statement:el('mistakeStatement').value,actualJudgment:el('v73OXAnswer').value});
  },280);
 }
 el('mistakeStatement').addEventListener('input',schedule);
 el('mistakeSubject').addEventListener('change',schedule);
 document.querySelectorAll('[data-v73-answer]').forEach(b=>b.addEventListener('click',schedule));
 window.cpaSimilar={row,score,reset,clear:()=>review.replaceChildren(),reveal:m=>{
  requestAnimationFrame(()=>{
   if(activeReviewId===m.id&&v73ReviewChoice&&!el('answerPanel').classList.contains('hidden'))display(review,m);
  });
 }};
 let job=0;
 function report(){
  const current=++job;
  const out=el('similarRows');
  out.replaceChildren();
  if(!panel.open)return;
  out.textContent='최근 오답을 비교하고 있어요.';
  const it=scan(state.mistakes,dateISO());
  function batch(){
   if(current!==job||!panel.open)return;
   const end=performance.now()+8;
   do{
    const step=it.next();
    if(step.done){renderPairs(out,step.value);return}
   }while(performance.now()<end);
   requestAnimationFrame(batch);
  }
  requestAnimationFrame(batch);
 }
 function renderPairs(out,results){
  out.replaceChildren();
  if(!results.length)out.append(node('p','최근 90일에 두 지문 모두 틀린 비교 후보가 없습니다.'));
  const followups=window.CPA_RETENTION?.retention?.([...new Set(results.flatMap(p=>[p.a.m,p.b.m]))],dateISO())?.followups;
  if(results.length&&followups)out.append(node('p','최근 정규 오답 뒤의 첫 정규 응답입니다. 비교창 열람 여부는 기록하지 않습니다.'));
  for(const p of results){
   const bar=node('div','');
   for(const r of [p.a,p.b]){
    const meter=node('meter','');meter.max=Math.max(5,p.a.errors,p.b.errors);meter.value=r.errors;
    meter.setAttribute('aria-label',r.topic+' 정규 오답 '+r.errors+'일');
    bar.append(meter,node('small',r.errors+'일'));
   }
   const fold=compare(p,true);
   if(followups){
    const boxes=fold.querySelectorAll('div');
    [p.a,p.b].forEach((r,i)=>boxes[i].append(node('p','최근 오답 후 · '+(followups.get(r.id)||'확인 불가'))));
   }
   out.append(fold,bar);
  }
 }
 panel.addEventListener('toggle',report);
 el('tabs')?.addEventListener('click',e=>{if(e.target.closest('[data-tab="analytics"]'))requestAnimationFrame(report)});
 el('cpaV20Refresh')?.addEventListener('click',report);
})();
