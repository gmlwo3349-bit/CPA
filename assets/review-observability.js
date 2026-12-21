/* V201.6.0. Read-only statistics. The operating queue never consumes these values. */
(function(){
 'use strict';
 const MS=86400000,windows=[7,14,28],results=new Set(['정답','헷갈림','오답']);
 const list=v=>Array.isArray(v)?v:[],text=v=>String(v??'').trim();
 const iso=t=>new Date(t).toISOString().slice(0,10);
 const kst=t=>typeof t==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(t)&&Number.isFinite(Date.parse(t))?iso(Date.parse(t)+9*3600000):'';
 const diff=(a,b)=>(Date.parse(b)-Date.parse(a))/MS;
 const shift=(day,n)=>iso(Date.parse(day)+MS*n);
 const rank=(sorted,q)=>sorted.length?sorted[Math.ceil(q*sorted.length)-1]:null;
 function distribution(values,missing=0){
  const xs=values.sort((a,b)=>a-b),n=xs.length;
  return {n,missing,median:n?(xs[Math.floor((n-1)/2)]+xs[Math.floor(n/2)])/2:null,p90:rank(xs,.9),max:xs[n-1]??null};
 }
 function original(m,id,reg,recorded,partial){
  if(!reg||partial)return null;
  if(Object.prototype.hasOwnProperty.call(recorded,id))return {day:recorded[id],kind:'observed'};
  const p=m.memoryPlan;
  if(!/^(M|AI)-/.test(id)||p?.kind!=='spaced5-v72'||p.active!==true||p.originalStatus!=='복습 필요'||
     p.anchorDate!==reg||p.activatedAt!==reg||p.originalNextReview!==shift(reg,1))return null;
  return {day:p.originalNextReview,kind:'restored'};
 }
 function analyze({items,asOf,firstDue={},rules={}}){
  const dates=new Map();
  function valid(d){
   if(typeof d!=='string'||d.length!==10)return false;
   if(!dates.has(d))dates.set(d,/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&iso(Date.parse(d))===d);
   return dates.get(d);
  }
  if(!valid(asOf))throw new RangeError('asOf');
  const rows=Array.from({length:28},(_,i)=>({day:shift(asOf,i-27),registered:0,first:0,repeat:0,practice:0,closingFirst:0,closingRetry:0}));
  const days=new Map(rows.map(x=>[x.day,x])),today=rows[27];
  const coverage=windows.map(days=>({days,from:shift(asOf,1-days),reached:0,first:0,regular:0,practice:0,
   closingOnly:0,unverified:0,fixedTotal:0,fixedReached:0,eligibleTotal:0,eligibleReached:0}));
  const first={pending:0,overdue:0,today:0,future:0,unknown:0,observed:0,restored:0,postponed:0,hidden:0,ready:0,blocked:0,currentLate:0};
  const repeat={overdue:0,today:0,blocked:0,recovery:0};
  const groups={subject:new Map(),unit:new Map(),importance:new Map()};
  const r={asOf,total:0,first,repeat,rows,today,coverage,groups:{},idle:[],duplicateIds:0,missingId:0,missingReg:0,
   invalid:0,missingSchedule:0,unknownFirst:0,unknownGap:0,blocked:0,ready:0,unansweredOX:0,done:0};
  const finished=[],pending=[],map=new Map();
  for(const m of list(items)){
   if(!m||m.sample===true||m.sample==='예')continue;
   const id=text(m.id);
   if(!id){r.missingId++;continue}
   if(map.has(id)){if(map.get(id))r.duplicateIds++;map.set(id,null);continue}
   map.set(id,m);
  }
  for(const [id,m] of map){
   if(!m)continue;
   const created=valid(m.createdAt)?m.createdAt:'',registered=kst(m.camoRegisteredAt);
   if(created>asOf||registered>asOf)continue;
   r.total++;
   const reg=registered&&registered===created?registered:'';
   if(!reg)r.missingReg++;else if(days.has(reg))days.get(reg).registered++;
   const active=m.memoryPlan?.kind==='spaced5-v72'&&m.memoryPlan.active!==false;
   const blocked=rules.needsOX?rules.needsOX(m):m.oxMode===true&&
    ![m.actualJudgment,m.correctAnswer].some(x=>/^[OX]$/i.test(text(x)));
   if(blocked)r.unansweredOX++;
   const rounds=new Set(),regular=new Map(),practice=new Map(),badDays=new Set();
   let ignoredRegular=0,seenToday=false,regToday=false,partial=m.reviewHistory!=null&&!Array.isArray(m.reviewHistory);
   for(const h of list(m.reviewHistory)){
    if(!valid(h?.date)){r.invalid++;partial=true;continue}
    const d=h.date;
    if(d>asOf){if(h.schedule!=='practice-v80')ignoredRegular++;continue}
    const p=h.schedule==='practice-v80';
    if(d===asOf){seenToday=true;if(!p)regToday=true}
    if(h.schedule==='v72')rounds.add(d);
    if((reg&&d<reg)||!results.has(h.result)||(!p&&!['v72','legacy'].includes(h.schedule))||
       (h.at&&kst(h.at)!==d)||(p&&h.attempts!=null&&(!Number.isSafeInteger(h.attempts)||h.attempts<1))){
     r.invalid++;if(!p)partial=true;continue;
    }
    const bucket=p?practice:regular,key=(p?'p':'r')+d;
    if(badDays.has(key))continue;
    if(bucket.has(d)){
     const old=bucket.get(d);
     if(h.at===old.at&&h.result===old.result&&h.oxChoice===old.oxChoice&&h.schedule===old.schedule&&h.attempts===old.attempts){if(!p)ignoredRegular++;continue}
     r.invalid++;bucket.delete(d);badDays.add(key);if(!p)partial=true;continue;
    }
    bucket.set(d,h);
   }
   if(seenToday)r.done++;
   const regularDates=[...regular.keys()].sort();
   const lastReg=regularDates.at(-1)||'',reviewCount=Math.max(0,Number(m.reviewCount||0)-ignoredRegular);
   const hasPrior=!!(lastReg||reviewCount>0||(valid(m.lastReview)&&m.lastReview<=asOf));
   if(!Number.isSafeInteger(reviewCount)||reviewCount>regular.size||m.lastReview&&m.lastReview<=asOf&&m.lastReview!==lastReg)partial=true;
   const firstDay=partial?'':regularDates[0]||'';
   const origin=original(m,id,reg,firstDue,partial);
   const due=origin&&valid(origin.day)&&origin.day>=reg?origin.day:'';
   const effective=globalThis.CPA_COVERAGE?.dueDate(m,asOf)??m.nextReview;
   const next=valid(effective)?effective:'';
   const isDue=next&&next<=asOf&&!regToday&&(rules.due?rules.due(m,asOf):active||m.status!=='확실');
   if(!valid(m.nextReview))r.missingSchedule++;
   if(isDue){if(blocked)r.blocked++;else r.ready++}
   if(!hasPrior&&!partial){
    first.pending++;if(reg)pending.push(diff(reg,asOf));
    if(!due)first.unknown++;
    else{
     first[origin.kind]++;first[due<asOf?'overdue':due===asOf?'today':'future']++;
     if(next>due)first.postponed++;
     if(due<asOf&&next>asOf)first.hidden++;
    }
    if(isDue){if(blocked)first.blocked++;else{first.ready++;if(next<asOf)first.currentLate++}}
   }else if(hasPrior){
    if(firstDay&&reg)finished.push(diff(reg,firstDay));
    if(isDue){
     if(blocked)repeat.blocked++;
     else{repeat[next<asOf?'overdue':'today']++;if(m.memoryPlan?.recovery===true)repeat.recovery++}
    }
   }else r.unknownFirst++;
   let last='',lastValid='',lastPractice='',lastRegular='',lastClosing='',attempts=0;
   for(const [d,h] of regular){
    if(d>last)last=d;
    if(days.has(d)){
     if(firstDay===d)days.get(d).first++;
     else if(firstDay||d>regularDates[0])days.get(d).repeat++;
     attempts++;
    }
    if(['O','X'].includes(h.oxChoice)&&d>lastRegular)lastRegular=d;
   }
   for(const [d,h] of practice){
    if(d>last)last=d;
    if(days.has(d)){const n=h.attempts||1;days.get(d).practice+=n;attempts+=n}
    if(['O','X'].includes(h.oxChoice)&&d>lastPractice)lastPractice=d;
   }
   lastValid=lastPractice>lastRegular?lastPractice:lastRegular;
   for(const [d,c] of Object.entries(m.camoReviewClosingV1||{})){
    if(!days.has(d)||reg&&d<reg)continue;
    for(const kind of ['first','retry']){
     const h=c?.[kind];if(!h)continue;
     if(h.day!==d||!results.has(h.result)||!['O','X','?'].includes(h.choice)||kst(h.at)!==d){r.invalid++;continue}
     days.get(d)[kind==='first'?'closingFirst':'closingRetry']++;
     if(d>lastClosing)lastClosing=d;
    }
   }
   for(const c of coverage){
    const hit=lastValid>=c.from;
    if(hit)c.reached++;
    else if(last>=c.from)c.unverified++;
    if(!hit&&lastClosing>=c.from&&last<c.from)c.closingOnly++;
    if(firstDay>=c.from&&['O','X'].includes(regular.get(firstDay).oxChoice))c.first++;
    if(lastRegular>=c.from)c.regular++;
    if(lastPractice>=c.from)c.practice++;
    if(reg&&reg<c.from){c.fixedTotal++;if(hit)c.fixedReached++}
    if(!blocked&&(hasPrior||due&&due<=asOf)){c.eligibleTotal++;if(hit)c.eligibleReached++}
   }
   const {subject,topic}=rules.topic?.(m)||{subject:text(m.subject)||'과목 미지정',topic:text(m.subsubject)||text(m.chapter)||'단원 미지정'};
   const importance=text(m.importance)||'미지정';
   const regularFrom=lastReg||reg;
   if(rounds.size<5){
    if(regularFrom&&!partial)r.idle.push({id,subject,topic,importance,rounds:rounds.size,gap:diff(regularFrom,asOf),anyGap:diff(last||regularFrom,asOf),next,
     last:lastReg,statement:text(m.statement)||text(m.problemId)||id});
    else r.unknownGap++;
   }
   for(const [key,label] of [['subject',subject],['unit',subject+' · '+topic],['importance',importance]]){
    const g=groups[key];
    if(!g.has(label))g.set(label,{label,count:0,attempts:0,reached:0,gaps:[]});
    const b=g.get(label);b.count++;b.attempts+=attempts;
    if(lastValid>=rows[0].day)b.reached++;
    if(!partial&&(last||reg))b.gaps.push(diff(last||reg,asOf));
   }
  }
  for(const [k,g] of Object.entries(groups)){
   r.groups[k]=[...g.values()].map(({gaps,...b})=>({...b,gap:distribution(gaps,b.count-gaps.length)}))
    .sort((a,b)=>a.reached/a.count-b.reached/b.count||b.count-a.count);
  }
  r.idle.sort((a,b)=>b.gap-a.gap);
  r.pendingWait=distribution(pending,first.pending-pending.length);
  r.completedWait=distribution(finished,r.total-first.pending-r.unknownFirst-finished.length);
  for(const c of coverage)c.rate=r.total?c.reached/r.total:null;
  return r;
 }
 const snapshot=(r,observedAt)=>({day:r.asOf,firstOverdue:r.first.overdue,regularDue:r.repeat.today+r.repeat.overdue,
  firstPending:r.first.pending,firstUnknown:r.first.unknown,observedAt});
 function trend(r,report,n=28,at){
  const snaps=new Map(list(report?.snapshots).map(x=>[x.day,x]));
  snaps.set(r.asOf,snapshot(r,at));
  const timings=new Map(list(report?.days).map(x=>[x.day,x]));
  const rows=r.rows.slice(-n).map(x=>({...x,snapshot:snaps.get(x.day)||null,timing:timings.get(x.day)||null}));
  const seen=rows.map(x=>x.snapshot).filter(Boolean);
  // A matched ledger up to now does not mean today's activity has ended. If
  // the device date differs from Korea's, both calendars must have closed it.
  const kstToday=kst(at),closedBefore=kstToday&&kstToday<r.asOf?kstToday:r.asOf;
  const sums=rows.filter(x=>x.day<closedBefore&&x.timing?.complete===true&&
   Number.isFinite(x.timing.totalMs)&&x.timing.totalMs>0).map(x=>x.timing.totalMs).sort((a,b)=>a-b);
  return {rows,closedBefore,observed:seen.length,firstItemDays:seen.reduce((a,s)=>a+s.firstOverdue,0),
   repeatItemDays:seen.reduce((a,s)=>a+s.regularDue,0),completeDays:sums.length,p75:rank(sums,.75)};
 }
 const api=Object.freeze({analyze,trend});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(typeof window==='undefined'||typeof document==='undefined')return;
 window.CPA_REVIEW_OBSERVABILITY=api;
 // Only render for the visible analytics tab. No observers on review cards or study data.
 const $=id=>document.getElementById(id),root=$('analytics'),mount=$('reviewObservability');
 const caption=$('reviewObservabilityCaption'),content=$('reviewObservabilityBody');
 if(!mount||!root||!caption||!content)return;
 const el=(tag,s,cls)=>{
  const x=document.createElement(tag);if(s!=null)x.textContent=s;if(cls)x.className=cls;return x;
 };
 const note=s=>el('p',s,'obs-note');
 function card(title){
  const x=el('section',null,'panel obs-card');x.append(el('h3',title));return x;
 }
 const line=(s,v)=>{const x=el('div',null,'obs-line');x.append(el('span',s),el('b',v));return x};
 const ratio=(a,b)=>b?(100*a/b).toFixed(1)+'% ('+a+'/'+b+')':'—';
 const duration=n=>!Number.isFinite(n)||n<=0?'—':n<1000?'<1초':Math.floor(n/60000)+'분 '+Math.floor(n%60000/1000)+'초';
 const labelTime=(d,ongoing=false)=>!d||!d.expected?'계측 없음':d.complete?
  (ongoing?'현재까지 ':'')+duration(d.totalMs):d.timed?'부분 '+duration(d.totalMs):'미계측';
 const summary=x=>x.n?x.median+' / '+x.p90+' / '+x.max+'일 ('+x.n+'건, 누락 '+x.missing+')':'표본 없음 · 누락 '+x.missing;
 function section(s,render){
  const x=el('details',null,'panel obs-disclosure'),head=el('summary',null,'v76-group-head');
  const label=el('span',null,'v76-group-label');label.append(el('strong',s));head.append(label);x.append(head);
  x.addEventListener('toggle',()=>{
   if(!x.open||x.childElementCount!==1)return;
   const sub=el('div',null,'obs-subbody');x.append(sub);render(sub);
  });
  return x;
 }
 function select(title,options,onChange){
  const x=el('select');x.setAttribute('aria-label',title);
  for(const [key,s] of options)x.add(new Option(s,key));
  x.addEventListener('change',()=>onChange(x.value));return x;
 }
 function paged(box,rows,build){
  box.replaceChildren();
  if(!rows.length){box.append(note('해당 지문 없음'));return}
  let i=0;
  const more=el('button','20건 더 보기','secondary');more.type='button';
  function next(){
   more.remove();const end=Math.min(i+20,rows.length);
   while(i<end)box.append(build(rows[i++]));
   if(i<rows.length){more.textContent='더 보기 · 남은 '+(rows.length-i)+'건';box.append(more)}
  }
  more.addEventListener('click',next);next();
 }
 function groupsPanel(x,r){
  const box=el('div');
  function show(k){
   paged(box,r.groups[k],b=>{
    const g=el('div',null,'obs-entry');
    g.append(line(b.label,ratio(b.reached,b.count)),note('지문당 '+(b.attempts/b.count).toFixed(1)+'회 · 공백 '+summary(b.gap)));return g;
   });
  }
  x.append(select('복습 빈도 분류',[['subject','과목별'],['unit','단원별'],['importance','과거 중요도별(배정 미반영)']],show),
   note('현재 분류 · 28일 도달률과 정규·보충 빈도. 마지막 시도(없으면 등록)부터 공백 중앙값 / P90 / 최대.'),box);
  show('subject');
 }
 function idlePanel(x,r){
  const n=el('div'),box=el('div');
  const threshold=select('장기 공백 일수',[[14,'14일 이상'],[7,'7일 이상'],[28,'28일 이상']],show);
  const type=select('공백 기준',[['gap','정규 복습 기준'],['anyGap','보충 포함 기준']],show);
  function show(){
   const key=type.value,rows=r.idle.filter(v=>v[key]>=Number(threshold.value)).sort((a,b)=>b[key]-a[key]);
   n.textContent=rows.length+'개 · 공백 불명 '+r.unknownGap+'개';
   paged(box,rows,b=>{
    const g=el('div',null,'obs-entry');
    g.append(line(b.subject+' · '+b.topic,b.rounds+'/5회 · '+b[key]+'일'),el('div',b.statement),
     note('최근 정규 '+(b.last||'없음')+' · 현재 예정 '+(b.next||'불명')+' · 과거 중요도(배정 미반영) '+b.importance));return g;
   });
  }
  x.append(threshold,type,note('5회독은 서로 다른 정규 5회독 일정일만 집계합니다. 첫 시도 전에는 등록일부터 계산합니다.'),n,box);show();
 }
 function trendPanel(x,r,report,at){
  const box=el('div');
  function show(n){
   const t=trend(r,report,Number(n),at);
   box.replaceChildren(note('미관측은 —. 열람 시점의 마지막 잔량 합계: '+t.observed+'/'+n+'일 · 첫 초과 '+t.firstItemDays+
    ' / 재복습 '+t.repeatItemDays+' 문항·일. 진행 중인 날짜 제외, 원장 대사가 끝난 '+t.completeDays+'일의 관측 일합계 P75 '+duration(t.p75)+'.'));
   for(const d of t.rows.reverse()){
    const s=d.snapshot,g=el('div',null,'obs-entry'),v=d.timing;
    const clock=s?.observedAt?new Date(Date.parse(s.observedAt)+9*3600000).toISOString().slice(11,16):'—';
    const backlog=s?'첫 대기 '+s.firstPending+' (초과 '+s.firstOverdue+' · 불명 '+s.firstUnknown+') / 재복습 '+s.regularDue:'잔량 —';
    g.append(line(d.day,labelTime(v,d.day>=t.closedBefore)),note(clock+' · '+backlog),note('등록 '+d.registered+' · 첫 '+d.first+' · 재복습 '+d.repeat+
     ' · 보충 '+d.practice+' · 마감 최초/재인출 '+d.closingFirst+'/'+d.closingRetry+(v?' · 계측 '+v.timed+'/'+v.expected:'')));
    box.append(g);
   }
  }
  x.append(select('관측 기간',[[7,'최근 7일'],[14,'최근 14일'],[28,'최근 28일']],show),
   note('유입·시도는 현재 남은 원장 기준입니다. 등록일 불명·삭제분은 소급하지 않습니다. 잔량은 통계 열람일만 기록합니다.'),box);show(7);
 }
 function details(box,r,report,at,queue,closing){
  const {first:f,repeat:b,today:d}=r,t=report?.days?.find(v=>v.day===r.asOf);
  const reach=card('고유 지문 도달률'),backlog=card('현재 대기열'),time=card('오늘 복습시간 · 이 기기');
  const grid=el('div',null,'obs-grid');
  for(const c of r.coverage){
   const g=el('div');g.append(el('small',c.days+'일 · '+(c.days===28?'핵심':'조기 경보')),el('strong',ratio(c.reached,r.total)),
    note('첫 '+c.first+' · 정규 전체 '+c.regular+' · 보충 '+c.practice),note('마감만 '+c.closingOnly+' · OX 선택 기록 없음 '+c.unverified));
   grid.append(g);
  }
  reach.append(grid,note('OX 선택 기록 기준입니다. 등록 지문 전체를 분모로, 정규·보충에서 OX 선택이 남은 지문을 한 번만 셉니다. 기록만으로 정답 공개 순서는 확인할 수 없습니다. 마감만 본 지문은 별도입니다.'),
   section('도달률 분모와 기록 품질',x=>{
    for(const c of r.coverage)x.append(line(c.days+'일 · 창 시작 전 등록',ratio(c.fixedReached,c.fixedTotal)),
     line(c.days+'일 · 첫 기한 도래 또는 정규 경험, OX 차단 제외',ratio(c.eligibleReached,c.eligibleTotal)));
    x.append(note('등록일 미확인 '+r.missingReg+' · OX 정답 미설정 '+r.unansweredOX+' · 현재 일정 미확인 '+r.missingSchedule+
      ' · 첫 시도 불명 '+r.unknownFirst+' · 이력 오류 '+r.invalid+' · 제외된 중복 ID '+r.duplicateIds+' / ID 누락 '+r.missingId));
   }));
  backlog.append(line('첫 대기 '+f.pending+'개','최초 기한 전 '+f.future+' · 당일 '+f.today+' · 초과 '+f.overdue+' · 불명 '+f.unknown),
   note('기한 직접 관측 '+f.observed+' · 등록·활성화 일치로 복원 '+f.restored+' · 최초보다 늦게 예정 '+f.postponed+' · 이미 초과했지만 미래로 연기 '+f.hidden),
   line('현재 예정일 기준 첫 복습','가능 '+f.ready+' (초과 '+f.currentLate+') · 차단 '+f.blocked),
   line('현재 예정일 기준 재복습','당일 '+b.today+' · 초과 '+b.overdue+' · 차단 '+b.blocked),
   note('재복습 중 오답 재학습 '+b.recovery+'개. 가능은 하루 목표 적용 전 정규 후보만 포함합니다. OX 정답 미설정과 현재 예정일 불명은 가능에 포함하지 않습니다.'),
   line('오늘 등록 / 첫 처리',d.registered+' / '+d.first+'개'),line('정규 재복습 / 보충',d.repeat+' / '+d.practice+'회'),
   line('마감 최초 / 재인출',d.closingFirst+' / '+d.closingRetry+'회'));
  if(queue)backlog.append(note('기본 필수 '+queue.mandatoryDone+'/'+queue.target+'개 · 제한 내 정규 '+queue.dueCount+' / 보충 '+queue.supplementCount+
   (closing?' · 미처리 마감 '+closing.queue.length+' / 재인출 '+(closing.retry.length+closing.retryWaiting)+' (대기 '+closing.retryWaiting+') · 차단 '+closing.blocked:'')));
  backlog.append(line('첫 처리까지',summary(r.completedWait)),line('현재 첫 대기',summary(r.pendingWait)),
   note('등록일부터 중앙값 / P90 / 최대. 첫 정규 응답은 정오답과 관계없이 저장된 시도로 셉니다.'));
  if(t){
   time.append(line(t.complete?'현재 기록 '+t.timed+'/'+t.expected+'회 계측 · 선택 포함':t.expected?'현재 기록 부분 계측 · 선택 포함':'현재 기록 계측 없음',labelTime(t,true)),
    note('계측 '+t.timed+'/'+t.expected+'회 · 결측 '+t.missing+' · 중단/미완료 '+t.interrupted+' · 충돌 '+t.conflicts),
    line('정규 / 보충',duration(t.regularMs)+' / '+duration(t.practiceMs)),
    line('마감 최초 / 재인출',duration(t.closingFirstMs)+' / '+duration(t.closingRetryMs)),
    line('마감 판단 / 해설',duration(t.decisionMs)+' / '+duration(t.feedbackMs)),
    note('추가 모드 '+t.extraN+'회 '+duration(t.extraMs)+' · 집중 '+t.focusN+'회 '+duration(t.focusMs)+' (위 합계와 중복)'));
  }
  time.append(note('기기별 로컬 관측 '+(report?.fromDay?report.fromDay+' ~ '+report.throughDay:'없음')+
   ' · 이 브라우저·프로필의 현재 계정 또는 비로그인 범위만 포함합니다. 타 기기·저장 전 기록은 빠질 수 있습니다. 미계측은 0으로 보지 않으며 공부시간과 합산하지 않습니다.'));
  box.append(reach,backlog,time,
   section('5회독 미달 · 장기 미복습',x=>idlePanel(x,r)),
   section('과목·단원·과거 중요도별 빈도와 공백',x=>groupsPanel(x,r)),
   section('일별 유입·처리·잔량과 복습시간',x=>trendPanel(x,r,report,at)));
 }
 const loading='복습 이력과 이 기기의 시간 확인 중';
 let pending=false,generation=0,expand=null;
 const visible=()=>!root.classList.contains('hidden')&&!mount.classList.contains('cpa-v110-hidden');
 async function refresh(){
  const rev=++generation;
  expand=null;content.replaceChildren();caption.textContent=loading;
  if(!visible())return;
  const original=state.mistakes,items=list(original),asOf=isoToday(),obs=window.cpaReviewObs;
  let report;
  try{report=await obs?.report(items,asOf)}catch{/* no local timing store */}
  if(rev!==generation||!visible())return;
  if(state.mistakes!==original||asOf!==isoToday()){schedule();return}
  const at=new Date().toISOString();
  const r=analyze({items,asOf,firstDue:report?.firstDue,rules:{topic:window.cpaV35TopicParts,due:v72Due,needsOX:v82NeedsOX}});
  if(report&&report.status!=='unavailable'&&kst(at)===asOf){
   try{obs.snapshot(asOf,snapshot(r,at))}catch{/* no study writes */}
  }
  const t=report?.days?.find(x=>x.day===asOf);
  caption.textContent='첫 기한 초과 '+r.first.overdue+'개 · 지금 가능 '+r.ready+'개 · 오늘 '+labelTime(t,true);
  if(!report||report.status!=='ok')content.append(note('이 기기의 관측 저장소를 확인하지 못했습니다. 시간과 누적 잔량이 누락될 수 있습니다.'));
  if(kst(at)!==asOf)content.append(note('기기 날짜와 한국 날짜가 다릅니다. 오늘 잔량을 저장하지 않습니다.'));
  expand=()=>{
   if(!mount.open||!visible())return;
   expand=null;
   try{
    let queue,closing;
    try{
     queue=window.CPA_STUDY_ALLOCATOR?.buildMandatoryQueue(state,asOf,{priorityMode:$('v122PriorityMode')?.value,activeReviewId});
     closing=window.CPA_CAMO?.plan(items,new Date(at),v73AnswerOf);
    }catch{/* optional budget and closing status */}
    details(content,r,report,at,queue,closing);
   }catch{content.append(note('복습 상세 집계를 확인할 수 없습니다.'))}
  };
  expand();
 }
 function schedule(){
  if(pending)return;pending=true;
  requestAnimationFrame(()=>{pending=false;refresh().catch(()=>{
   caption.textContent='복습 현황 집계를 보류합니다.';
   content.replaceChildren(note(caption.textContent));
  })});
 }
 window.reviewObsStatsRefresh=schedule;
 mount.addEventListener('toggle',()=>expand?.());
 $('v76RefreshAnalytics')?.addEventListener('click',schedule);
 $('cpaV110AnalyticsNav')?.addEventListener('click',schedule);
 new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['class']});
 if(visible())schedule();
})();
