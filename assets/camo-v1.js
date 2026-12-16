/* CAMO v1: independent closing retrieval and observation-only memory model.
 * No changes to reviewHistory, nextReview, memoryPlan, reviewCount or cloud merge.
 * FSRS-6 reference parameters pinned to the 2025-09-24 public algorithm description.
 * CPA rating mapping and exclusion of ambiguous outcomes are local design choices.
 */
(function(){
 'use strict';
 const START='2026-12-09',CLOSING_START='2026-12-10',RESULTS=['정답','헷갈림','오답'];
 const dayMs=86400000,validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const localDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const diff=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/dayMs;
 const real=m=>m&&m.id&&m.sample!==true&&m.sample!=='예';
 const cleanAttempt=a=>a&&validDay(a.day)&&RESULTS.includes(a.result)&&Number.isFinite(Date.parse(a.at))&&['O','X','?'].includes(a.choice);
 // Versioned, day-keyed closing records never overwrite the earlier registration-based history.
 const status=(m,day)=>{
  const c=m?.camoReviewClosingV1?.[day];
  return {first:cleanAttempt(c?.first)&&c.first.day===day?c.first:null,retry:cleanAttempt(c?.retry)&&c.retry.day===day?c.retry:null};
 };
 const hash=v=>{let h=2166136261;for(const ch of String(v))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0};
 function weakToday(m,day){
  return (Array.isArray(m?.reviewHistory)?m.reviewHistory:[]).some(h=>h&&h.date===day&&(
   (['v72','legacy'].includes(h.schedule)&&['오답','헷갈림'].includes(h.result))||
   (h.schedule==='practice-v80'&&(['오답','헷갈림'].includes(h.result)||(Number.isInteger(h.wrongAttempts)&&h.wrongAttempts>0)||(Number.isInteger(h.unsureAttempts)&&h.unsureAttempts>0)))
  ));
 }
 function plan(items,now,answerOf){
  const day=localDay(now),out={day,weakToday:0,eligible:0,blocked:0,completed:0,correct:0,unsure:0,wrong:0,queue:[],retry:[],retryWaiting:0};
  if(day<CLOSING_START)return out;
  const candidates=[],retries=[],seen=new Set();
  for(const m of Array.isArray(items)?items:[]){
   if(!real(m)||seen.has(String(m.id))||!weakToday(m,day))continue;
   seen.add(String(m.id));out.weakToday++;
   const answer=answerOf(m);if(answer!=='O'&&answer!=='X'){out.blocked++;continue}
   const {first,retry}=status(m,day);out.eligible++;
   if(!first){candidates.push(m);continue}
   out.completed++;out[first.result==='정답'?'correct':first.result==='오답'?'wrong':'unsure']++;
   if(first.result!=='정답'&&!retry){
    if(now.getTime()-Date.parse(first.at)>=10*60*1000)retries.push(m);else out.retryWaiting++;
   }
  }
  const order=(a,b)=>hash(day+':'+a.id)-hash(day+':'+b.id)||String(a.id).localeCompare(String(b.id));
  // Deterministic within-day rotation across subject buckets, no repeated ID.
  const interleave=list=>{
   const buckets=new Map();for(const m of list.sort(order)){const k=String(m.subject||'기타');if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(m)}
   const a=[...buckets.values()],result=[];let n=0;while(result.length<list.length){for(const bucket of a)if(n<bucket.length)result.push(bucket[n]);n++}return result;
  };
  out.queue=interleave(candidates);out.retry=interleave(retries);return out;
 }
 function makeAttempt(m,now,choice,answer,kind){
  if(!['O','X','?'].includes(choice)||!['O','X'].includes(answer))return null;
  const day=localDay(now),{first,retry}=status(m,day),p=plan([m],now,()=>answer);
  if(kind==='first'&&(!p.queue.length||first))return null;
  if(kind==='retry'&&(!p.retry.length||!first||retry))return null;
  if(kind!=='first'&&kind!=='retry')return null;
  const attempt={day:localDay(now),at:now.toISOString(),choice,result:choice==='?'?'헷갈림':choice===answer?'정답':'오답'};
  return kind==='first'?{first:attempt}:{first:{...first},retry:attempt};
 }
 // FSRS-6 long-interval reference model, evaluated only on prior distinct days.
 // No fabricated review events, no inferred exact same-day event order.
 const W=Object.freeze([0.212,1.2931,2.3065,8.2956,6.4133,0.8334,3.0194,0.001,1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,1.8729,0.5425,0.0912,0.0658,0.1542]);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const d0=g=>clamp(W[4]-Math.exp(W[5]*(g-1))+1,1,10);
 const curve=(t,S)=>Math.pow(1+(Math.pow(.9,-1/W[20])-1)*Math.max(0,t)/S,-W[20]);
 function update(old,g,t){
  if(!old)return {D:d0(g),S:W[g-1]};
  const {D,S}=old,R=curve(t,S);
  const d=clamp(W[7]*d0(4)+(1-W[7])*(D-W[6]*(g-3)*(10-D)/9),1,10);
  const s=g===1?Math.min(S,W[11]*Math.pow(D,-W[12])*(Math.pow(S+1,W[13])-1)*Math.exp(W[14]*(1-R)),S/Math.exp(W[17]*W[18])):
   S*(1+Math.exp(W[8])*(11-D)*Math.pow(S,-W[9])*(Math.exp(W[10]*(1-R))-1)*(g===2?W[15]:1)*(g===4?W[16]:1));
  return {D:d,S:clamp(s,.01,36500)};
 }
 // Only first observed regular result on unambiguous distinct days. A day with
 // multiple regular events is excluded rather than inventing their order.
 // Treat "unsure" as failure to retrieve confidently, not FSRS Hard (success).
 function events(m,asOf){
  const by=new Map();
  for(const h of Array.isArray(m?.reviewHistory)?m.reviewHistory:[]){
   if(!h||h.schedule==='practice-v80'||!validDay(h.date)||h.date>asOf||!RESULTS.includes(h.result))continue;
   const a=by.get(h.date)||[];a.push(h);by.set(h.date,a);
  }
  return [...by].filter(([,a])=>a.length===1).map(([day,a])=>({day,g:a[0].result==='정답'?3:1,y:a[0].result==='정답'?1:0})).sort((a,b)=>a.day.localeCompare(b.day));
 }
 function evaluate(items,asOf){
  let n=0,brier=0,loss=0,baseBrier=0,baseLoss=0,success=0,priorSuccess=0,priorN=0;
  const rows=[],folds=[];
  for(const m of Array.isArray(items)?items:[]){
   if(!real(m))continue;
   let model=null,last=null;
   for(const e of events(m,asOf)){
    if(model&&last){const p=curve(diff(last,e.day),model.S);folds.push({day:e.day,p,y:e.y})}
    model=update(model,e.g,last?diff(last,e.day):0);last=e.day;
   }
   if(model&&last)rows.push({id:String(m.id),D:model.D,S:model.S,R:curve(diff(last,asOf),model.S),last});
  }
  // Date-grouped chronological baseline: no same-day or future outcome leakage.
  folds.sort((a,b)=>a.day.localeCompare(b.day));let i=0;
  const ll=(p,y)=>{p=clamp(p,1e-6,1-1e-6);return -(y*Math.log(p)+(1-y)*Math.log(1-p))};
  while(i<folds.length){
   let j=i;while(j<folds.length&&folds[j].day===folds[i].day)j++;
   const base=(priorSuccess+1)/(priorN+2);
   for(let k=i;k<j;k++){const {p,y}=folds[k];n++;success+=y;brier+=(p-y)**2;loss+=ll(p,y);baseBrier+=(base-y)**2;baseLoss+=ll(base,y)}
   for(let k=i;k<j;k++){priorSuccess+=folds[k].y;priorN++}i=j;
  }
  return {n,success,brier:n?brier/n:null,logLoss:n?loss/n:null,baseBrier:n?baseBrier/n:null,baseLogLoss:n?baseLoss/n:null,rows};
 }
 // Single extra-review comparison at the configured exam horizon; this is NOT a
 // multi-day optimum, calibrated probability or real scheduling instruction.
 function examProjection(items,asOf,examDay){
  if(!validDay(asOf)||!validDay(examDay)||examDay<asOf)return [];
  const horizon=diff(asOf,examDay),result=[];
  for(const m of Array.isArray(items)?items:[]){
   if(!real(m))continue;
   let model=null,last=null;
   for(const e of events(m,asOf)){model=update(model,e.g,last?diff(last,e.day):0);last=e.day}
   if(!model||!last||last>=asOf)continue; // no same-day approximations
   const gap=diff(last,asOf),p=curve(gap,model.S);
   const without=curve(gap+horizon,model.S);
   const withReview=p*curve(horizon,update(model,3,gap).S)+(1-p)*curve(horizon,update(model,1,gap).S);
   result.push({id:String(m.id),subject:String(m.subject||''),gap,without,withReview,delta:withReview-without});
  }
  return result.sort((a,b)=>b.delta-a.delta||String(a.id).localeCompare(String(b.id)));
 }
 // Gate the UI only; the independent eligibility and storage rules stay intact.
 function closingStage({enabled,filter,subject,focus,extra,remaining,queued}={}){
  return enabled===true&&filter==='due'&&!subject&&!focus&&!extra&&remaining===0&&queued===0;
 }
 const API=Object.freeze({plan,makeAttempt,evaluate,curve,update,events,examProjection,localDay,START,CLOSING_START,weakToday,closingStage});
 if(typeof module!=='undefined'&&module.exports)module.exports=API;
 if(typeof window==='undefined'||typeof document==='undefined')return;
 window.CPA_CAMO=API;
 const panel=document.getElementById('camoClosingPanel'),body=document.getElementById('camoClosingBody'),count=document.getElementById('camoClosingCount');
 if(!panel||!body||!count)return;
 let current=null,feedback=null,busy=false,stageActive=false;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
 const btn=(text,fn,cls='secondary')=>{const e=el('button',text,cls);e.type='button';e.addEventListener('click',fn);return e};
 const snapshot=()=>plan(state.mistakes,new Date(),m=>v73AnswerOf(m));
 function allowed(){
  if(typeof v125DailyStats!=='function'||typeof v82DueQueue!=='function'||typeof v125Enabled!=='function')return false;
  const filter=document.getElementById('reviewFilter')?.value,subject=document.getElementById('reviewSubject')?.value;
  const focus=!!window.cpaV101Focus?.active,extra=!!(v125ExtraMode||v125AllowRepeat||v82ExtraAllowance);
  if(filter!=='due'||subject||focus||extra||!v125Enabled())return false;
  const stats=v125DailyStats();
  if(stats.mandatoryRemaining!==0)return false;
  return closingStage({enabled:true,filter,subject,focus,extra,remaining:stats.mandatoryRemaining,queued:v82DueQueue().queue.length});
 }
 function refresh(){
  if(typeof state==='undefined'||busy)return;
  const active=allowed(),entering=active&&!stageActive;stageActive=active;
  panel.hidden=!active;document.getElementById('reviewPractice')?.classList.toggle('camo-closing-active',active);
  if(!active){try{window.cpaReviewObs?.closingHidden()}catch(_){/* optional */}panel.open=false;return}
  if(entering)panel.open=true;
  const p=snapshot();
  if(feedback&&feedback.day!==p.day){feedback=null;current=null;}
  count.textContent=' · '+p.completed+'/'+p.eligible+' · 오늘 오답·헷갈림 '+p.weakToday;
  if(!panel.open){try{window.cpaReviewObs?.closingHidden()}catch(_){/* optional */}return;}
  const out=[el('p','오늘 복습 오답·헷갈림 '+p.weakToday+'개 · 마감 정답 '+p.correct+' · 헷갈림 '+p.unsure+' · 오답 '+p.wrong+' · 정답 미확인 '+p.blocked,'muted')];
  if(feedback){
   const symbol=feedback.result==='정답'?'✓':feedback.result==='오답'?'×':'?';
   const verdict=el('h3',symbol+' '+feedback.result+' · 정답 '+feedback.answer,'camo-closing-verdict');
   verdict.dataset.result=feedback.result;verdict.setAttribute('role','status');
   if(!feedback.shown){verdict.classList.add('is-playing');feedback.shown=true;}
   out.push(verdict,el('p',feedback.explanation||'해설 없음'),btn('다음 문항',()=>{try{window.cpaReviewObs?.closingNext()}catch(_){/* optional */}feedback=null;current=null;refresh()},'primary'));
   body.replaceChildren(...out);
   try{window.cpaReviewObs?.closingFeedback(verdict)}catch(_){/* optional */}
   return;
  }
  const list=p.queue.length?p.queue:p.retry,kind=p.queue.length?'first':'retry';
  const m=list.find(x=>String(x.id)===current?.id&&kind===current?.kind)||list[0];
  if(!m){
   current=null;
   out.push(el('p',p.retryWaiting?'재인출은 최초 응답에서 10분 이상 지난 후 가능합니다.':p.blocked?'정답 미설정 문항이 남아 있습니다.':'오늘의 복습 및 마감 복습 완료.'));
  }else{
   current={id:String(m.id),kind};
   out.push(el('p',(kind==='retry'?'재인출':'첫 인출')+' · 남은 '+list.length+'개 · '+[m.subject,m.subsubject].filter(Boolean).join(' / '),'muted'));
   out.push(el('p',String(m.statement||''),'review-statement'),el('p','정답과 근거를 떠올린 뒤 선택하세요.','muted'));
   const actions=el('div',undefined,'actions');
   for(const choice of ['O','X','?'])actions.append(btn(choice==='?'?'헷갈림':choice,()=>record(current,choice)));
   out.push(actions);
  }
  const evidence=el('details');evidence.append(el('summary','CAMO 기억 모델 비교 · 관찰 전용'));
  evidence.append(btn('시간순 검증 실행',()=>{const result=evaluate(state.mistakes,localDay(new Date()));const p=el('p',result.n?'검증 '+result.n+'건 · Brier '+result.brier.toFixed(4)+' / 기준 '+result.baseBrier.toFixed(4)+' · Log Loss '+result.logLoss.toFixed(4)+' / 기준 '+result.baseLogLoss.toFixed(4):'유효한 과거 복습 기록 부족');evidence.append(p)}));
  evidence.append(btn('시험일 기억 개선량 참고',()=>{
   const today=localDay(new Date()),examDay=document.querySelector('#daysLeft + span time')?.getAttribute('datetime')||document.querySelector('time[datetime="2027-02-28"]')?.getAttribute('datetime');
   if(!validDay(examDay)){evidence.append(el('p','시험일 확인 불가'));return}
   const q=typeof v82DueQueue==='function'?v82DueQueue():null;
   const eligible=q&&Array.isArray(q.queue)?q.queue:[];
   const ranked=examProjection(eligible,today,examDay).filter(x=>x.delta>0).slice(0,10);
   const rows=el('div');rows.append(el('p','설정 시험일 '+examDay+' · 현재 대기열 중 정규 기록이 있고 양의 참고 개선량이 있는 문항 최대 10개. 동일 비용 및 추가 복습이 없다는 단순 가정.'));
   for(const x of ranked){const m=eligible.find(m=>String(m.id)===x.id);rows.append(el('p',x.subject+' · '+String(m?.subsubject||'미분류')+' · '+String(m?.statement||'').slice(0,60)+' · 참고 +'+(x.delta*100).toFixed(1)+'%p'))}
   if(!ranked.length)rows.append(el('p','비교할 수 있는 문항이 없습니다.'));
   evidence.append(rows);
  }));
  evidence.append(el('p','기존 정규 복습의 확실한 정답 여부만 평가합니다. 실제 추천 순서나 다음 복습일은 변경하지 않습니다.','muted'));out.push(evidence);
  body.replaceChildren(...out);
  try{if(current)window.cpaReviewObs?.closingShown(current.id,current.kind,body.querySelector('.review-statement'));else window.cpaReviewObs?.closingHidden()}catch(_){/* optional */}
 }
 function record(selected,choice){
  if(busy||!selected||feedback||!allowed())return;
  const index=state.mistakes.findIndex(m=>String(m.id)===selected.id);if(index<0){current=null;refresh();return}
  const m=state.mistakes[index],answer=v73AnswerOf(m),next=makeAttempt(m,new Date(),choice,answer,selected.kind);
  if(!next){current=null;refresh();return}
  try{window.cpaReviewObs?.closingChoice(selected.id,selected.kind)}catch(_){/* optional */}
  const original=JSON.parse(JSON.stringify(m));busy=true;
  const day=next.first.day; m.camoReviewClosingV1={...(m.camoReviewClosingV1||{}),[day]:next};
  try{
   if(!save()){
    try{window.cpaReviewObs?.closingFailed()}catch(_){/* optional */}
    const i=state.mistakes.findIndex(x=>String(x.id)===selected.id);if(i>=0)state.mistakes[i]=original;
    return;
   }
   try{window.cpaReviewObs?.closingSaved(selected.id,selected.kind,next[selected.kind])}catch(_){/* optional */}
   feedback={day,result:next[selected.kind].result,answer,explanation:[m.why,m.trap,m.explanation].filter(Boolean).join('\n\n')};current=null;
  }finally{busy=false;refresh()}
 }
 window.cpaClosingSync=refresh;
 panel.addEventListener('toggle',refresh);
 window.addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 const progress=document.getElementById('mistakeProgressText');
 if(progress&&typeof MutationObserver==='function')new MutationObserver(()=>{if(!panel.open)refresh()}).observe(progress,{childList:true,characterData:true,subtree:true});
 setInterval(()=>{if(!document.hidden&&!feedback&&!busy)refresh()},60000);
 refresh();
})();
