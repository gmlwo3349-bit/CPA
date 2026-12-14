/* CPA PASS TRACKER v128.7 — read-only, visualization-first analytics summary. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('analytics');
  if (!root || !$('cpaV126Core')) return;
  const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = n => Number.isFinite(n) ? n : 0;
  const localDate = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  const today = () => new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate(),12);
  const dayAt = back => { const d=today();d.setDate(d.getDate()-back);return localDate(d); };
  const dayLabel = iso => iso.slice(5).replace('-','/');
  const safeState = () => typeof state !== 'undefined' && state ? state : null;
  const autoFrom=()=>typeof YPT_DAILY_AUTO_FROM==='string'?YPT_DAILY_AUTO_FROM:'2026-11-07';
  const container=document.createElement('details');
  container.className='cpa-viz-overview';
  container.id='cpaVizOverview';
  container.setAttribute('aria-label','핵심 학습 데이터 시각화');
  const scoreAnchor=$('cpa130AnalyticsScore');
  root.insertBefore(container,scoreAnchor||$('cpaV126Core'));

  const SUBJECT_COLORS=['#18385e','#244db5','#315f99','#17867c','#9a5b13','#5b6e84'];
  const SUBJECT_ALIAS={'일반경영':'경영학','경제원론':'경제학','상법':'기업법','세법개론':'세법','고급회계':'재무회계'};
  const normalizeSubject=raw=>{
    const base=typeof v77Subject==='function'?v77Subject(raw):String(raw||'').trim();
    return SUBJECT_ALIAS[base]||base;
  };
  function subjectDataRange(s,dayCount){
    const end=dayAt(0),start=dayAt(Math.max(1,dayCount)-1),values=new Map();
    for(const row of s?.logs||[]){
      if(!row||typeof row.date!=='string'||row.date<start||row.date>end)continue;
      const key=normalizeSubject(row.subject),mins=num(Number(row.minutes));
      if(key&&mins>0)values.set(key,(values.get(key)||0)+mins);
    }
    return [...values].map(([subject,minutes])=>({subject,hours:minutes/60}))
      .sort((a,b)=>b.hours-a.hours);
  }
  function computeHomeDualData(s,study=studyData(s)){
    const days=study.slice(-7);
    const recorded=days.filter(d=>d.recorded);
    const totalHours=recorded.reduce((a,d)=>a+d.hours,0);
    const avgHours=recorded.length?totalHours/recorded.length:null;
    const rawSubjects=subjectDataRange(s,7);
    const subjectTotalHours=rawSubjects.reduce((a,x)=>a+x.hours,0);
    const compacted=rawSubjects.length>6
      ?[...rawSubjects.slice(0,5),{subject:'기타',hours:rawSubjects.slice(5).reduce((a,x)=>a+x.hours,0)}]
      :rawSubjects;
    const subjectItems=compacted.map((x,i)=>({
      subject:x.subject,
      hours:x.hours,
      ratio:subjectTotalHours>0?x.hours/subjectTotalHours:0,
      pct:subjectTotalHours>0?Math.round(x.hours/subjectTotalHours*100):0,
      color:SUBJECT_COLORS[i%SUBJECT_COLORS.length]
    }));
    return {days,recordedCount:recorded.length,totalHours,avgHours,subjectItems,subjectTotalHours};
  }
  window.CPA_V1287_HOME_SUMMARY=Object.freeze({computeHomeDualData,subjectDataRange});

  // The home card pairs actual 7-day daily totals with actual 7-day subject logs.
  const home=$('dashboard');
  const plot=$('cpaVizHome')?.querySelector('.cpa-viz-home-plot');
  let previewKey='';
  function renderPreview(s,study){
    if(!plot||home.classList.contains('hidden'))return;
    const score=$('cpa130ScoreTotal'),context=$('cpa130ScoreContext');
    if(score&&context){
      const evidence=window.CPA_D_EVIDENCE?.analyze(s,dayAt(0));
      const latest=evidence?.sessions?.[0];
      const sameDay=latest?evidence.sessions.filter(x=>x.date===latest.date):[];
      const total=latest&&sameDay.length===1?latest.total+' / 510점':'—';
      const label=latest?(sameDay.length===1?latest.date+' · '+latest.kind+' · '+latest.round:'최근 날짜에 여러 회차 · 분석에서 확인'):'완전한 동일 회차 기록 없음';
      if(score.textContent!==total)score.textContent=total;
      if(context.textContent!==label)context.textContent=label;
    }
    const dual=computeHomeDualData(s,study);
    const key=JSON.stringify({days:dual.days,subjects:dual.subjectItems});
    if(previewKey===key)return;
    previewKey=key;

    const {days,recordedCount,totalHours,avgHours,subjectItems,subjectTotalHours}=dual;
    const step=Math.max(1,Math.ceil(Math.max(0,...days.map(d=>d.hours))/4));
    const left=26,right=342,top=14,base=128;
    const x=i=>left+i*(right-left)/6;
    const y=h=>base-(base-top)*h/(step*4);
    const ticks=Array.from({length:5},(_,i)=>{
      const value=i*step,row=y(value);
      return '<line x1="20" x2="348" y1="'+row+'" y2="'+row+'"/>'+
        '<text x="16" y="'+(row+3.5)+'" text-anchor="end">'+value+'</text>';
    }).join('');
    const areas=[],lines=[],dots=[];
    let segment=[];
    function closeSegment(){
      if(segment.length>1){
        const first=segment[0],last=segment[segment.length-1];
        const points=segment.map(point=>point.join(' ')).join(' L ');
        lines.push('<path class="cpa-viz-line-path" d="M '+points+'"/>');
        areas.push('<path class="cpa-viz-line-area" d="M '+points+' L '+last[0]+' '+base+' L '+first[0]+' '+base+' Z"/>');
      }
      segment=[];
    }
    days.forEach((d,i)=>{
      if(!d.recorded){closeSegment();return;}
      const px=x(i).toFixed(2),py=y(d.hours).toFixed(2);
      segment.push([px,py]);
      dots.push('<circle class="cpa-viz-line-dot" cx="'+px+'" cy="'+py+'" r="3.5"><title>'+
        escapeHTML(d.date)+' · '+d.hours.toFixed(1)+'시간</title></circle>');
    });
    closeSegment();
    const labels=days.map((d,i)=>'<text x="'+x(i).toFixed(2)+'" y="146" text-anchor="middle">'+escapeHTML(dayLabel(d.date))+'</text>').join('');
    const lineSummary=recordedCount?'총 '+totalHours.toFixed(1)+'h · 평균 '+avgHours.toFixed(1)+'h':'기록 없음';
    const description=days.map(d=>dayLabel(d.date)+(d.recorded?' '+d.hours.toFixed(1)+'시간':' 미기록')).join(', ');

    const r=44,cx=60,cy=60,circ=2*Math.PI*r;
    let offset=0;
    const donutSegs=subjectItems.map(item=>{
      const segLen=item.ratio*circ;
      const seg='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+item.color+'" stroke-width="14" stroke-dasharray="'+segLen.toFixed(2)+' '+(circ-segLen).toFixed(2)+'" stroke-dashoffset="'+(-offset).toFixed(2)+'"><title>'+escapeHTML(item.subject)+' '+item.hours.toFixed(1)+'h ('+item.pct+'%)</title></circle>';
      offset+=segLen;
      return seg;
    }).join('');
    const legendHtml=subjectItems.map(item=>
      '<div class="cpa-viz-legend-row"><span class="cpa-viz-legend-dot" style="background:'+item.color+'"></span><span class="cpa-viz-legend-name">'+escapeHTML(item.subject)+'</span><strong class="cpa-viz-legend-val">'+item.hours.toFixed(1)+'h</strong><span class="cpa-viz-legend-pct">'+item.pct+'%</span></div>'
    ).join('');
    const donutBody=subjectTotalHours>0
      ?'<div class="cpa-viz-donut-body"><div class="cpa-viz-donut-wrap"><svg class="cpa-viz-donut-svg" viewBox="0 0 120 120" role="img" aria-label="최근 7일 과목별 공부 비중 총 '+subjectTotalHours.toFixed(1)+'시간"><circle cx="60" cy="60" r="44" fill="none" stroke="#e7edf6" stroke-width="14"/><g transform="rotate(-90 60 60)">'+donutSegs+'</g></svg><div class="cpa-viz-donut-center"><strong>'+subjectTotalHours.toFixed(1)+'h</strong><span>7일 합계</span></div></div><div class="cpa-viz-donut-legend">'+legendHtml+'</div></div>'
      :'<div class="cpa-viz-donut-empty">최근 7일 과목별 기록이 없습니다.</div>';

    plot.innerHTML=
      '<div class="cpa-viz-dual">'+
        '<div class="cpa-viz-dual-line">'+
          '<div class="cpa-viz-subhead"><span>일별 공부시간</span><strong>'+escapeHTML(lineSummary)+'</strong></div>'+
          '<div class="cpa-viz-line-box"><svg class="cpa-viz-home-svg" viewBox="0 0 360 156" role="img" aria-label="'+escapeHTML(description)+'">'+
            '<g class="cpa-viz-home-axis" aria-hidden="true">'+ticks+labels+'</g>'+areas.join('')+lines.join('')+dots.join('')+'</svg>'+
            (dots.length?'':'<span class="cpa-viz-home-empty">일별 공부 기록이 없습니다.</span>')+'</div>'+
        '</div>'+
        '<div class="cpa-viz-dual-donut">'+
          '<div class="cpa-viz-subhead"><span>과목별 비중</span><span class="cpa-viz-subnote">과목 기록 기준</span></div>'+
          donutBody+
        '</div>'+
      '</div>';
  }
  $('cpaVizHome')?.querySelector('.cpa-viz-detail-link')?.addEventListener('click',()=>{
    document.querySelector('#tabs button[data-tab="analytics"]')?.click();
    const group=$('v76StudyGroup');if(group)group.open=true;
  });

  let lastKey='', activeSelection=null,scoreKey='';
  function renderScoreOverview(s){
    const target=$('cpa130AnalyticsScoreBody');if(!target)return;
    const evidence=window.CPA_D_EVIDENCE?.analyze(s,dayAt(0));
    if(!evidence){target.textContent='성적 검증 자료를 불러오지 못했습니다.';return;}
    const sessions=evidence.sessions.slice(0,5),goal=evidence.target;
    const signature=JSON.stringify([sessions,goal,evidence.missingRound,evidence.coverage.length]);if(signature===scoreKey)return;scoreKey=signature;
    const fmt=n=>Number.isFinite(n)?Number(n.toFixed(1)).toString():'—';
    const pct=n=>Math.min(100,Math.max(0,n/510*100)).toFixed(3)+'%';
    const rows=sessions.map(x=>'<div class="cpa130-score-row"><div class="cpa130-score-row-head"><span>'+escapeHTML(x.date+' · '+x.kind+' · '+x.round)+'</span><strong>'+fmt(x.total)+'/510점</strong></div><div class="cpa130-score-track" aria-hidden="true"><div class="cpa130-score-fill" style="width:'+pct(x.total)+'"></div>'+(goal===null?'':'<span class="cpa130-score-target" style="left:'+pct(goal)+'"></span>')+'</div><p class="cpa130-score-gap">'+(goal===null?'목표 미설정':'목표 대비 '+(x.total-goal>=0?'+':'')+fmt(x.total-goal)+'점')+'</p></div>').join('');
    target.innerHTML='<p class="cpa130-score-gap">'+(goal===null?'목표 점수 미설정':'목표 '+fmt(goal)+' / 510점 · 세로선')+'</p>'+(rows?'<div class="cpa130-score-rows">'+rows+'</div>':'<p class="cpa-viz-empty">동일 날짜·시험 유형·회차의 공식 5과목 최초 성적이 필요합니다.</p>')+'<p class="cpa130-score-gap">최근 최대 5개 완전 회차 · 시험 난이도 차이는 보정하지 않습니다.</p>';
  }
  // One bounded date index per render; preserve manual total precedence and explicit zero.
  function studyData(s){
    const dates=Array.from({length:14},(_,i)=>dayAt(13-i)),wanted=new Set(dates);
    const manual=new Map(),logs=new Map(),cutoff=autoFrom();
    for(const row of s.yptDaily||[])if(row&&wanted.has(row.date))manual.set(row.date,(manual.get(row.date)||0)+num(Number(row.seconds)));
    for(const row of s.logs||[])if(row&&wanted.has(row.date)&&row.date>=cutoff)logs.set(row.date,(logs.get(row.date)||0)+num(Number(row.minutes)));
    return dates.map(date=>({date,recorded:manual.has(date)||logs.has(date),hours:manual.has(date)?Math.max(0,manual.get(date)/3600):logs.has(date)?Math.max(0,logs.get(date)/60):0}));
  }
  function subjectData(s){return subjectDataRange(s,28).slice(0,7)}
  function accuracyData(s){
    const dates=Array.from({length:7},(_,i)=>dayAt(6-i)),counts=new Map(dates.map(date=>[date,{date,total:0,correct:0}]));
    for(const item of s.mistakes||[]){
      if(!item||item.sample==='예'||item.sample===true)continue;
      const latest=new Map();
      // Last regular result in original history order for each date, just as before.
      for(const h of item.reviewHistory||[])if(h&&counts.has(h.date)&&h.schedule!=='practice-v80')latest.set(h.date,h.result);
      for(const [date,result] of latest){const row=counts.get(date);row.total++;if(result==='정답')row.correct++}
    }
    return dates.map(date=>{const x=counts.get(date);return {...x,rate:x.total?Math.round(x.correct/x.total*100):null}});
  }
  window.CPA_V1289_ANALYTICS_WINDOWS=Object.freeze({studyData,accuracyData});
  function render(){
    const s=safeState();if(!s)return;
    const study=studyData(s);
    renderPreview(s,study);
    if(root.classList.contains('hidden'))return;
    renderScoreOverview(s);
    const subject=subjectData(s),accuracy=accuracyData(s);
    const stats=typeof v125DailyStats==='function' ? v125DailyStats(dayAt(0)) : null;
    const done=stats?stats.mandatoryDone:0,unique=stats?stats.uniqueDone:0;
    const signature=JSON.stringify({study,subject,accuracy,done,unique,regularDone:stats?stats.regularDone:0,practiceOnlyDone:stats?stats.practiceOnlyDone:0});
    if(signature===lastKey)return;
    lastKey=signature;
    const maxH=Math.max(1,...study.filter(x=>x.recorded).map(x=>x.hours));
    const subjectMax=Math.max(1,...subject.map(x=>x.hours));
    const known=study.filter(x=>x.recorded);
    const studyTotal=known.reduce((a,x)=>a+x.hours,0);
    const studyBars=study.map((x,i)=>{
      const height=x.recorded?Math.max(x.hours?3:2,x.hours/maxH*100):0;
      return '<button class="cpa-viz-day" type="button" data-idx="'+i+'" aria-pressed="false" aria-label="'+escapeHTML(x.date)+(x.recorded?' '+x.hours.toFixed(1)+'시간':' 기록 없음')+'"><span class="cpa-viz-day-track">'+(x.recorded?'<span class="cpa-viz-day-fill" style="--viz-height:'+height.toFixed(2)+'%"></span>':'<span class="cpa-viz-day-missing"></span>')+'</span><span class="cpa-viz-day-label">'+escapeHTML(x.date.slice(8))+'</span></button>';
    }).join('');
    const subjectRows=subject.length?subject.map(x=>
      '<div class="cpa-viz-subject"><span class="cpa-viz-subject-name">'+escapeHTML(x.subject)+'</span><span class="cpa-viz-subject-track"><span class="cpa-viz-subject-fill" style="--viz-width:'+(x.hours/subjectMax*100).toFixed(2)+'%"></span></span><strong>'+x.hours.toFixed(1)+'h</strong></div>'
    ).join(''):'<p class="cpa-viz-empty">최근 28일간 과목별 공부시간 기록이 없습니다.</p>';
    const accuracyBars=accuracy.map(x=>
      '<div class="cpa-viz-accuracy-day" aria-label="'+escapeHTML(x.date)+(x.rate===null?' 정규 복습 기록 없음':' 정답률 '+x.rate+'% · '+x.correct+'/'+x.total)+'"><span class="cpa-viz-accuracy-track">'+(x.rate===null?'<span class="cpa-viz-accuracy-missing"></span>':'<span class="cpa-viz-accuracy-fill" style="--viz-height:'+x.rate+'%"></span>')+'</span><span>'+escapeHTML(x.date.slice(8))+'</span></div>'
    ).join('');
    const recordedRegular=accuracy.reduce((n,x)=>n+x.total,0);
    const target=Number(stats?.target)||(dayAt(0)>='2026-12-09'?250:200);
    const pct=Math.min(100,Math.max(0,done/target*100));
    container.innerHTML='<summary>일별 공부시간 · 복습 진도 · 정답률</summary>'+
    '<div class="cpa-viz-heading"><div><small>VISUAL OVERVIEW</small><h2>학습 데이터 한눈에 보기</h2><p>공부시간·복습 진도·정답률의 실제 기록을 시각적으로 확인합니다.</p></div><span class="cpa-viz-readonly">읽기 전용</span></div>'+
    '<div class="cpa-viz-grid">'+
      '<article class="cpa-viz-panel cpa-viz-progress"><h3>오늘의 필수 복습</h3><div class="cpa-viz-progress-main"><div class="cpa-viz-ring" style="--viz-progress:'+pct.toFixed(2)+'%" role="img" aria-label="오늘 필수 복습 '+done+'/'+target+'문제"><span><strong>'+done+'</strong><small>/ '+target+'문제</small></span></div><div class="cpa-viz-progress-copy"><strong>'+(done>=target?'목표 달성':'남은 '+Math.max(0,target-done)+'문제')+'</strong><span>오늘 고유 복습 '+unique+'개</span><span>정규 '+(stats?stats.regularDone:0)+'개 · 보충·추가 '+(stats?stats.practiceOnlyDone:0)+'개</span></div></div><p>반복 풀이를 제외한 고유 문항 기준</p></article>'+
      '<article class="cpa-viz-panel cpa-viz-study"><div class="cpa-viz-panel-head"><h3>최근 14일 공부시간</h3><strong>'+studyTotal.toFixed(1)+'h</strong></div><div class="cpa-viz-daily-chart" role="group" aria-label="최근 14일 일별 공부시간 막대그래프">'+studyBars+'</div><p class="cpa-viz-detail" id="cpaVizSelectedDay">'+(known.length?'막대를 선택하면 날짜별 공부시간을 표시합니다.':'날짜별 기록이 없습니다. 미기록 날짜는 0시간으로 간주하지 않습니다.')+'</p></article>'+
      '<article class="cpa-viz-panel"><div class="cpa-viz-panel-head"><h3>과목별 공부시간</h3><span>최근 28일</span></div><div class="cpa-viz-subject-list">'+subjectRows+'</div><p>과목이 입력된 공부 기록 기준 · 열품타 전체 시간과 중복 합산하지 않음</p></article>'+
      '<article class="cpa-viz-panel"><div class="cpa-viz-panel-head"><h3>정규 복습 정답률</h3><span>최근 7일</span></div><div class="cpa-viz-accuracy-chart" role="img" aria-label="일별 정규 복습 정답률 막대그래프">'+accuracyBars+'</div><p>'+(recordedRegular?'정규 복습 결과가 있는 날짜만 비율 표시':'해당 기간의 정규 복습 기록이 없습니다.')+' · 추가 연습·미기록 제외</p></article>'+
    '</div>'+
    '<p class="cpa-viz-footnote">날짜별 자료가 없는 날은 미기록으로 표시합니다. 과거 월간 총 공부시간을 날짜별로 임의 배분하지 않습니다.</p>';
    const barGroup=container.querySelector('.cpa-viz-daily-chart');
    barGroup?.addEventListener('click',e=>{
      const b=e.target.closest('button[data-idx]');if(!b)return;
      const x=study[Number(b.dataset.idx)];if(!x)return;
      barGroup.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
      $('cpaVizSelectedDay').textContent=x.date+' · '+(x.recorded?x.hours.toFixed(1)+'시간 기록':'일별 기록 없음 (0시간으로 단정하지 않음)');
    });
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      requestAnimationFrame(()=>{container.classList.add('cpa-viz-ready')});
    }else container.classList.add('cpa-viz-ready');
  }
  let scheduled=false;
  function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;render()})}
  new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['class']});
  const kpis=$('cpaV126Kpis');
  if(kpis)new MutationObserver(schedule).observe(kpis,{childList:true,subtree:true,characterData:true});
  $('tabs')?.addEventListener('click',schedule);
  const homeTimes=document.querySelector('.cpa-home-times');
  if(homeTimes)new MutationObserver(schedule).observe(homeTimes,{childList:true,characterData:true,subtree:true});
  $('v76RefreshAnalytics')?.addEventListener('click',schedule);
  window.addEventListener('focus',schedule);
  schedule();
})();


/* D: read-only official score evidence, chronological benchmark, and goal gap. */
(()=>{
 'use strict';
 const analyze=window.CPA_D_EVIDENCE?.analyze;
 if(typeof analyze!=='function')return;
 const root=document.getElementById('analytics'),anchor=document.getElementById('cpaV126Core');
 if(!root||!anchor)return;
 const panel=document.createElement('details');panel.id='cpaDEvidence';panel.className='panel';panel.setAttribute('aria-label','성적 근거 및 예측 검증');
 const summary=document.createElement('summary');summary.textContent='성적 근거 및 예측 검증 · D안';
 const results=document.createElement('div');results.id='cpaDEvidenceResults';panel.append(summary,results);const advanced=root.querySelector('#cpa130AdvancedAnalysis .cpa130-advanced-body');if(advanced)advanced.append(panel);else root.insertBefore(panel,anchor);
 let lastKey='';
 const fmt=x=>Number.isFinite(x)?x.toFixed(1):'—';
 function render(){
  if(!panel.open||root.classList.contains('hidden')||typeof state==='undefined'||!state)return;
  const d=new Date(),asOf=typeof dateISO==='function'?dateISO():d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const v=analyze(state,asOf),signature=JSON.stringify(v);if(signature===lastKey)return;lastKey=signature;
  const el=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e};
  const children=[el('p','전체 '+v.input+'건 · 유효 '+v.valid+'건 · 회차 미기입 '+v.missingRound+'건 · 반복 제외 '+v.duplicates+'건 · 충돌 '+v.ambiguous+'건 · 잘못된 기록 '+v.invalid+'건 · 미래 '+v.future+'건')];
  children.push(el('h3','완전한 동일 회차 실전 점수 (510점)'));
  if(!v.sessions.length)children.push(el('p','동일 날짜·시험 유형·회차에서 5과목의 유효한 첫 기록이 모두 필요합니다.'));
  else for(const x of v.sessions.slice(0,5))children.push(el('p',x.date+' · '+x.kind+' · '+x.round+' — '+fmt(x.total)+'/510점'+(v.target===null?'':' · 설정 목표 대비 '+(x.total-v.target>=0?'+':'')+fmt(x.total-v.target)+'점')));
  children.push(el('h3','회차별 입력 보완'));
  if(v.missingRound)children.push(el('p','회차가 없는 '+v.missingRound+'건은 실전 총점과 예측에서 제외됩니다. 동일 시험의 5과목에 같은 회차명을 사용하세요.'));
  for(const x of v.coverage.slice(0,5))children.push(el('p',x.date+' · '+x.kind+' · '+x.round+' ('+x.count+'/5과목) — 부족한 최초 기록: '+x.missing.join(', ')));
  if(!v.missingRound&&!v.coverage.length)children.push(el('p','표시할 미완성 회차가 없습니다.'));
  const link=el('button','성적 기록 열기');link.type='button';link.className='secondary';link.addEventListener('click',()=>document.querySelector('#tabs button[data-tab="scores"]')?.click());children.push(link);
  children.push(el('h3','동일 유형 성적의 시간순 검증'));
  children.push(el('p','기본 예측은 M1 최근 4회 중앙값입니다. M0 직전값과 M2 가중평균은 비교에만 사용합니다. M2 가중치는 과거부터 10%·20%·30%·40%로 고정합니다.'));
  for(const x of v.series){
   const block=el('div','');block.className='cpa-v126-kpi';
   block.append(el('strong',x.subject+' · '+x.kind),el('p','독립 날짜 '+x.n+'건 · 검증 '+x.folds+'건 · 동일일 복수 회차 제외 '+x.tiedDays+'일'));
   if(!x.models)block.append(el('p','분석 업데이트를 위해 온라인에서 새로고침해 주세요.'));
   else if(!x.eligible)block.append(el('p','예측 보류 · 독립 9일 이상, 검증 5회 이상, 최근 90일 내 기록 필요'));
   else{
    const m=x.models.M1;
    const gap=x.gap===null?'목표 격차 보류 · 과목 목표 확인':
     '목표 '+fmt(x.targetScore)+'점 · '+(Math.abs(x.gap)<0.05?'목표와 동일':fmt(Math.abs(x.gap))+(x.gap>0?'점 부족':'점 초과'));
    block.append(el('strong','M1 예상 '+fmt(m.score)+' / '+x.cap+'점'),
     el('p',gap+' · 과거 평균 절대오차 '+fmt(m.points.mae)+'점 ('+fmt(m.pct.mae)+'%p)'));
    const compare=document.createElement('details');
    compare.append(el('summary','M0·M1·M2 오차 비교'),el('p','%p는 득점률 차이, 점은 과목 배점 환산값입니다. 편향은 예상에서 실측을 뺀 평균이며 과대예측은 음수 오차를 0으로 바꾼 평균입니다.'));
    const grid=document.createElement('div');grid.className='cpa-model-comparison';
    for(const [key,model] of Object.entries(x.models)){
     const column=document.createElement('div');
     column.append(el('strong',key+(key==='M1'?' 기본':' 비교')+' · '+fmt(model.score)+'점'));
     for(const [k,label] of [['mae','MAE'],['rmse','RMSE'],['over','과대예측'],['bias','편향']]){
      column.append(el('p',label+' '+fmt(model.pct[k])+'%p · '+fmt(model.points[k])+'점'));
     }
     grid.append(column);
    }
    compare.append(grid,el('p',x.folds<20?'검증 20회 미만으로 모델 채택 판단을 보류합니다.':'오차 순위로 기본 모델을 변경하지 않습니다.'));
    block.append(compare);
   }
   children.push(block);
  }
  if(!v.series.length)children.push(el('p','회차가 입력된 공식 배점 성적이 필요합니다.'));
  children.push(el('p','오차는 과거 기록만 사용한 순차 검증입니다. 시험 난도 차이와 재응시 여부의 기록 누락은 보정하지 못하며, 합격 확률 또는 보장된 예상 점수가 아닙니다.'));
  results.replaceChildren(...children);
 }
 panel.addEventListener('toggle',render);
 document.getElementById('cpaOpenEvidence')?.addEventListener('click',render);
 document.getElementById('v76RefreshAnalytics')?.addEventListener('click',render);
 document.getElementById('tabs')?.addEventListener('click',e=>{if(e.target?.closest('[data-tab="analytics"]'))requestAnimationFrame(render)});
})();
