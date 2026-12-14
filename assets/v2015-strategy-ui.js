/* Read-only analysis dashboard. All user-entered labels are text nodes. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const root=$('analytics'),panel=$('cpaStrategy'),out=$('stReport'),kind=$('stKind');
 if(!panel)return;
 const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
 };
 const fmt=n=>Number.isFinite(n)?Number(n.toFixed(2)).toLocaleString('ko-KR'):'—';
 const signed=n=>n>0?'+'+fmt(n):fmt(n);
 const duration=sec=>sec==null?'—':Math.floor(sec/3600).toLocaleString('ko-KR')+'시간 '+Math.floor(sec%3600/60)+'분';
 const note=text=>el('p',text,'st-note');
 const title=text=>el('h3',text);
 function section(name,summary){
  const block=el('details',null,'panel st-block');
  const label=el('summary',name);
  label.append(el('small',summary));
  block.append(label);
  return block;
 }
 function table(labels,values){
  const wrap=el('div',null,'st-table'),t=el('table');
  const head=t.createTHead().insertRow(),body=t.createTBody();
  for(const s of labels)head.append(el('th',s));
  for(const row of values){
   const tr=body.insertRow();
   for(const x of row)tr.append(el('td',x));
  }
  wrap.append(t);
  return wrap;
 }
 function studyPanel(study){
  const box=el('section',null,'panel st-block st-study');
  box.append(title('공부시간 추이'));
  const periods=el('div',null,'st-periods');
  for(const w of study.windows){
   const p=el('div');
   p.append(el('small','최근 '+w.n+'일'),el('strong',duration(w.seconds)),el('small',w.days+'일 기록'));
   periods.append(p);
  }
  box.append(periods);
  const nav=el('div',null,'st-range'),chart=el('div',null,'st-bars');
  const more=el('details'),all=el('div');
  more.append(el('summary','전체 기간 기록'),all);
  const options=[['월간',study.months],['주간',study.weeks]];
  function show(i){
   const series=options[i][1],recent=series.slice(-6);
   [...nav.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
   chart.replaceChildren();
   const max=Math.max(1,...recent.map(r=>r.seconds??0));
   for(const r of recent){
    const bar=el('div'),track=el('div'),fill=el('i');
    fill.style.width=100*(r.seconds??0)/max+'%';
    track.append(fill);
    bar.append(el('span',i?r.label.slice(5):r.label),track,el('b',duration(r.seconds)));
    chart.append(bar);
   }
   all.replaceChildren(table([i?'주 시작일':'월','공부시간','자료'],series.slice().reverse().map(r=>[r.label,duration(r.seconds),r.seconds===null?'미기록':r.source])));
  }
  options.forEach(([name],i)=>{
   const b=el('button',name,'secondary');b.type='button';
   b.addEventListener('click',()=>show(i));nav.append(b);
  });
  show(0);
  box.append(nav,chart,note('오늘 포함 · — 미기록 · 월간은 이관값과 주간 원본 기반 추정치를 포함합니다. 최근 일수는 일별 기록만 집계합니다.'),more);
  if(study.adjustment){
   const {legacy,before,duplicate,overlap,other}=study.adjustment;
   const delta=v=>signed(-v)+'초';
   box.append(note('기존 누적 '+fmt(legacy)+'초 · 시작일 이전·귀속 불명 '+delta(before)+
    ' · 월별·일별 중복 '+delta(overlap)+' · 동일 기록 중복 '+delta(duplicate)+
    ' · 기타 제외 '+delta(other)+' · 반영 합계 '+fmt(study.total)+'초'));
  }
  if(study.invalid)box.append(note('값 또는 ID 충돌로 제외한 날짜 '+study.invalid+'일'));
  return box;
 }
 function scorePanel(r){
  const box=section('실전 시험 전략','완전한 회차 '+r.complete+'회 · '+(r.scenarios.length?'총점 시나리오 보기':'시나리오 보류'));
  box.append(title('최초 응시 실측 · 과목별 분포'),
   table(['과목','횟수','중앙값','변동폭','하위 25%','과락선','여유','미달'],r.stats.map(s=>[
    s.subject,s.n,fmt(s.median),fmt(s.iqr),fmt(s.p25),s.cut,signed(s.margin),s.n?s.below+'회':'—'])),
   note('변동폭은 P75 − P25, 과락 여유는 P25 − 과락선입니다. 두 지표는 2회부터 표시합니다. 부분 회차 '+r.partial+'회 · 재응시·중복·불완전 기록 등 '+r.excluded+'건 제외.'));
  box.append(title('목표 조합 · 한 과목만 바꾸는 가정'));
  if(r.combinations.length){
   box.append(note(r.latest.date+' · '+r.latest.round+'의 나머지 과목 점수를 고정합니다. 필요점수는 총점 목표와 해당 과목 과락선을 함께 맞추는 최소 계산값입니다.'),
    table(['과목','실측','개인 목표','목표 대입 총점','필요점수','대입 후 전체 과락 조건'],r.combinations.map((c,i)=>[
     c.subject,fmt(c.observed),fmt(r.stats[i].target),fmt(c.total),c.possible?fmt(c.required):'배점 초과',
     c.cutsMet?'충족':'미충족 · '+[...c.otherBelow,...(r.stats[i].target<r.stats[i].cut?[c.subject]:[])].join(', ')])));
   if(r.latest.below.length)box.append(note('실측 과락선 미달 · '+r.latest.below.join(', ')));
  }else box.append(note('동일 날짜·유형·회차의 전 과목 성적과 전체 목표가 필요합니다.'));
  box.append(title('실측 총점의 경험적 시나리오'));
  if(!r.scenarios.length)box.append(note('완전한 최초 응시 5회 미만으로 보류합니다.'));
  else box.append(table(['시나리오','실제 회차','총점','목표까지','과락선 미달'],r.scenarios.map((p,i)=>[
   ['보수 P25','기준 P50','낙관 P75'][i],p.date+' · '+p.round,fmt(p.total),r.target===null?'—':signed(r.target-p.total),p.below.join(', ')||'없음'])));
  box.append(note('실제 총점 순위에서 각 분위수에 해당하는 회차를 선택합니다. 과목별 분위수를 더하지 않으며 합격확률이나 연구 예측을 뜻하지 않습니다.'));
  return box;
 }
 function timerPanel(groups){
  const box=section('문제풀이 타이머',groups?.length?groups.reduce((n,g)=>n+g.n,0)+'회 · 기록 기준':'유효 기록 없음');
  box.append(note('시험 유형이 저장되지 않아 전체 연습을 별도로 분석합니다. 공부시간에는 더하지 않습니다.'));
  if(groups?.length){
   box.append(table(['구분','횟수','풀이','정답률','초/문항','설정 도달·초과','교시 초과'],groups.map(g=>[
    g.subject,g.n,g.solved,fmt(g.accuracy)+'%',fmt(g.perQuestion),
    g.planned?g.reached+'회 · '+g.overPlan+'회 / '+g.planned+'회':'—',
    g.limit?g.limit+'분 기준 '+g.overLimit+'회'+(g.overLimit?' (총 '+g.excessSeconds+'초)':''):'—'])));
  }
  box.append(note('설정 시간에 멈추는 타이머입니다. 종료 이후 시간은 알 수 없으며 저장된 소요시간만 비교합니다. 교시별 결과를 과목별로 나누지 않습니다.'));
  return box;
 }

 function render(){
  if(root.classList.contains('hidden')||panel.classList.contains('cpa-v110-hidden'))return;
  const full=root.dataset.cpa130AnalysisMode!=='subjects';
  try{
   const api=window.CPA_EXAM_STRATEGY,asOf=dateISO();
   let records,deleted;
   try{
    records=JSON.parse(localStorage.getItem('cpa_timer_results_v1')||'[]');
    deleted=JSON.parse(localStorage.getItem('cpa_timer_deleted_v1')||'{}');
   }catch{records=null}
   const study=cpaStudySnapshot(asOf);
   const r=api.analyze({data:state,kind:kind.value,asOf,records,deleted,
    rules:{subjects:examSubjects,caps:examMax,cuts:examCut,periods:cpaExamPeriods}});
   const linked=api.links(state,asOf,kind.value,{
    priorityMode:$('v122PriorityMode')?.value,activeReviewId:typeof activeReviewId==='undefined'?null:activeReviewId
   });
   const kpis=el('div',null,'st-kpis'),latest=r.latest;
   const gap=latest&&r.target!==null?r.target-latest.total:null;
   for(const [label,value,sub] of [
    ['누적 공부시간',duration(study.total),study.start+'부터 · 이관 포함'],
    ['목표 총점',fmt(r.target),r.cap+'점 만점'],
    ['최근 실측 총점',fmt(latest?.total),latest?latest.date+' · '+latest.round:'완전한 회차 없음'],
    ['목표 격차',signed(gap),gap===null?'계산 보류':gap>0?'추가 필요':gap<0?'목표 초과':'목표 도달']
   ]){
    const cell=el('div');
    cell.append(el('small',label),el('strong',value),el('small',sub));kpis.append(cell);
   }
   const subjects=el('section',null,'panel st-block');
   subjects.append(title('과목별 분석'));
   const period=el('select');
   period.setAttribute('aria-label','과목별 공부시간 조회 기간');
   for(const v of ['7','14','28','all'])period.add(new Option(v==='all'?'전체 기간':'최근 '+v+'일',v));
   period.value=out.dataset.period||'28';
   period.addEventListener('change',()=>{out.dataset.period=period.value;render()});
   subjects.append(period);
   const cards=el('div',null,'st-subjects');
   for(const s of r.stats){
    const link=linked.find(t=>t.subject===s.subject);
    const card=el('div'),head=el('div',null,'st-line');
    head.append(el('strong',s.subject),el('span','목표 '+fmt(s.target)+' / '+s.cap));
    const line=el('div',null,'st-line');
    line.append(el('span','실측 중앙값 '+fmt(s.median)),el('b','격차 '+signed(s.gap)));
    const text=link.observed?(link.weak.length?link.weak[0]+(link.weak.length>1?' 외 '+(link.weak.length-1)+'개':''):'해당 없음'):'표본 부족';
    card.append(head,line,note(period.selectedOptions[0].text+' 기록 '+duration(study.byPeriod[period.value][s.subject])+' · 추가 배분 '+(link.minutes===null?'보류':link.minutes+'분')),
     note('취약 단원 · '+text+'  /  성적 예측 '+(s.forecast===null?'보류':fmt(s.forecast)+'점')));
    cards.append(card);
   }
   subjects.append(cards,note('격차는 목표 − 실측 중앙값입니다. 과목 시간은 과목별 기록만, 취약 단원은 최근 30일의 지속 취약·망각·불안정만 표시합니다. 추가 배분은 A0 참고값이며, 성적 예측은 기존 M1 연구값입니다.'));
   const strategy=scorePanel(r);
   strategy.open=!full;
   const nodes=full?[kpis,studyPanel(study),subjects,strategy,timerPanel(r.timers)]:[subjects,strategy];
   const open=[...out.querySelectorAll(':scope > details')].map(d=>d.open);
   if(out.dataset.view===String(full))nodes.filter(x=>x.tagName==='DETAILS').forEach((d,i)=>d.open=!!open[i]);
   out.dataset.view=String(full);
   panel.querySelector('h2').textContent=full?'종합 현황':'과목별 실전 전략';
   out.replaceChildren(...nodes);
  }catch(error){
   out.replaceChildren(note(error.message==='RULES'?'배점·과락·교시 설정 불일치로 분석을 보류합니다.':'분석 보류 · 기록과 분석 모듈을 확인해 주세요.'));
  }
 }
 let pending=false;
 function schedule(){
  if(pending)return;
  pending=true;
  requestAnimationFrame(()=>{pending=false;render()});
 }
 kind.addEventListener('change',render);
 $('v76RefreshAnalytics')?.addEventListener('click',schedule);
 $('cpaV110AnalyticsNav')?.addEventListener('click',schedule);
 new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['class']});
 cpaRenderStudyTotal();
 schedule();
})();
