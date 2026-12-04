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
  const hasDate = (s,date) => (s.yptDaily||[]).some(x=>x.date===date) || (s.logs||[]).some(x=>x.date===date);
  const dayHours = (s,date) => {
    const dayRows=(s.yptDaily||[]).filter(x=>x.date===date);
    if(dayRows.length) return Math.max(0,dayRows.reduce((a,x)=>a+num(Number(x.seconds)),0)/3600);
    return Math.max(0,(s.logs||[]).filter(x=>x.date===date).reduce((a,x)=>a+num(Number(x.minutes)),0)/60);
  };
  const container=document.createElement('section');
  container.className='cpa-viz-overview';
  container.id='cpaVizOverview';
  container.setAttribute('aria-label','핵심 학습 데이터 시각화');
  root.insertBefore(container,$('cpaV126Core'));

  // Read-only Home SVG line preview; leave the v128.7.0 Analytics screen unchanged.
  const home=$('dashboard'),primary=home?.querySelector('.dash-primary-grid');
  const preview=document.createElement('section');
  preview.id='cpaVizHome';preview.className='panel cpa-viz-home';
  preview.setAttribute('aria-label','최근 7일 공부시간 추이');
  if(primary)primary.insertAdjacentElement('afterend',preview);
  let previewKey='';
  function renderPreview(s){
    if(!primary||home.classList.contains('hidden'))return;
    const days=studyData(s).slice(-7),stats=typeof v125DailyStats==='function'?v125DailyStats(dayAt(0)):null;
    const key=JSON.stringify({days,count:stats?.uniqueDone??0});
    if(previewKey===key)return;
    previewKey=key;
    const max=Math.max(1,...days.filter(d=>d.recorded).map(d=>d.hours)),W=420,H=124,T=10,B=27;
    const x=i=>10+i*400/6,y=h=>T+(H-T-B)*(1-h/max);
    let segments=[],current=[],dots=[];
    function flush(){
      if(current.length>1)segments.push('<path class="cpa-viz-line-path" d="'+current.join(' ')+'" pathLength="100" fill="none" stroke="#315f99" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>');
      current=[];
    }
    days.forEach((d,i)=>{
      if(!d.recorded){flush();return;}
      const px=x(i).toFixed(2),py=y(d.hours).toFixed(2);
      current.push((current.length?'L':'M')+px+' '+py);
      dots.push('<circle class="cpa-viz-line-dot" cx="'+px+'" cy="'+py+'" r="4" fill="#fff" stroke="#315f99" stroke-width="2"><title>'+escapeHTML(d.date)+' · '+d.hours.toFixed(1)+'시간</title></circle>');
    });flush();
    const labels=days.map((d,i)=>'<text x="'+x(i).toFixed(2)+'" y="'+(H-3)+'" text-anchor="middle" font-size="11" fill="#70839a">'+escapeHTML(d.date.slice(8))+'</text>').join('');
    const svg='<svg class="cpa-viz-home-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="최근 7일 일별 공부시간 선 그래프. 미기록 날짜 연결하지 않음"><line x1="10" x2="410" y1="'+(H-B)+'" y2="'+(H-B)+'" stroke="#e2eaf4"/>'+segments.join('')+dots.join('')+labels+'</svg>';
    preview.innerHTML='<div class="cpa-viz-home-head"><div><span class="dash-card-eyebrow">STUDY TREND</span><h2>최근 7일 학습 흐름</h2><p>일별 실제 기록 · 미기록 날짜는 선을 연결하지 않음</p></div><button type="button" class="secondary cpa-viz-detail-link">통계 자세히</button></div>'+
      '<div class="cpa-viz-home-content"><div class="cpa-viz-home-plot">'+svg+(dots.length?'':'<span class="cpa-viz-home-empty">일별 공부 기록이 없습니다.</span>')+'</div><div class="cpa-viz-home-summary"><strong>오늘 복습 '+(stats?.uniqueDone??0)+'개</strong><span>필수 200문제 중 '+(stats?.mandatoryDone??0)+'개 달성</span><span>과목별 공부시간·상세 분석은 통계·분석에서 확인</span></div></div>';
    preview.querySelector('.cpa-viz-detail-link')?.addEventListener('click',()=>{
      document.querySelector('#tabs button[data-tab="analytics"]')?.click();
      const group=$('v76StudyGroup');if(group)group.open=true;
    });
    requestAnimationFrame(()=>preview.classList.add('cpa-viz-line-ready'));
  }

  let lastKey='', activeSelection=null;
  function studyData(s){
    return Array.from({length:14},(_,i)=>{
      const date=dayAt(13-i),recorded=hasDate(s,date);
      return {date,recorded,hours:recorded?dayHours(s,date):0};
    });
  }
  function subjectData(s){
    const start=dayAt(27),values=new Map();
    for(const row of s.logs||[]){
      if(typeof row.date!=='string'||row.date<start||row.date>dayAt(0))continue;
      const key=String(row.subject||'').trim(),mins=num(Number(row.minutes));
      if(key&&mins>0)values.set(key,(values.get(key)||0)+mins);
    }
    return [...values].map(([subject,minutes])=>({subject,hours:minutes/60}))
      .sort((a,b)=>b.hours-a.hours).slice(0,7);
  }
  function accuracyData(s){
    return Array.from({length:7},(_,i)=>{
      const date=dayAt(6-i);let total=0,correct=0;
      for(const item of s.mistakes||[]){
        if(!item||item.sample==='예'||item.sample===true)continue;
        const regular=(item.reviewHistory||[]).filter(h=>h&&h.date===date&&h.schedule!=='practice-v80');
        if(!regular.length)continue;
        total++;
        if(regular[regular.length-1].result==='정답')correct++;
      }
      return {date,total,correct,rate:total?Math.round(correct/total*100):null};
    });
  }
  function render(){
    const s=safeState();if(!s)return;
    renderPreview(s);
    if(root.classList.contains('hidden'))return;
    const study=studyData(s),subject=subjectData(s),accuracy=accuracyData(s);
    const stats=typeof v125DailyStats==='function' ? v125DailyStats(dayAt(0)) : null;
    const done=stats?stats.mandatoryDone:0,unique=stats?stats.uniqueDone:0;
    const signature=JSON.stringify({study,subject,accuracy,done,unique});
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
    const pct=Math.min(100,Math.max(0,done/200*100));
    container.innerHTML=
    '<div class="cpa-viz-heading"><div><small>VISUAL OVERVIEW</small><h2>학습 데이터 한눈에 보기</h2><p>공부시간·복습 진도·정답률의 실제 기록을 시각적으로 확인합니다.</p></div><span class="cpa-viz-readonly">읽기 전용</span></div>'+
    '<div class="cpa-viz-grid">'+
      '<article class="cpa-viz-panel cpa-viz-progress"><h3>오늘의 필수 복습</h3><div class="cpa-viz-progress-main"><div class="cpa-viz-ring" style="--viz-progress:'+pct.toFixed(2)+'%" role="img" aria-label="오늘 필수 복습 '+done+'/200문제"><span><strong>'+done+'</strong><small>/ 200문제</small></span></div><div class="cpa-viz-progress-copy"><strong>'+(done>=200?'목표 달성':'남은 '+Math.max(0,200-done)+'문제')+'</strong><span>오늘 고유 복습 '+unique+'개</span><span>정규 '+(stats?stats.regularDone:0)+'개 · 보충·추가 '+(stats?stats.practiceOnlyDone:0)+'개</span></div></div><p>반복 풀이를 제외한 고유 문항 기준</p></article>'+
      '<article class="cpa-viz-panel cpa-viz-study"><div class="cpa-viz-panel-head"><h3>최근 14일 공부시간</h3><strong>'+studyTotal.toFixed(1)+'h</strong></div><div class="cpa-viz-daily-chart" role="group" aria-label="최근 14일 일별 공부시간 막대그래프">'+studyBars+'</div><p class="cpa-viz-detail" id="cpaVizSelectedDay">'+(known.length?'막대를 선택하면 날짜별 공부시간을 표시합니다.':'날짜별 기록이 없습니다. 미기록 날짜는 0시간으로 간주하지 않습니다.')+'</p></article>'+
      '<article class="cpa-viz-panel"><div class="cpa-viz-panel-head"><h3>과목별 공부시간</h3><span>최근 28일</span></div><div class="cpa-viz-subject-list">'+subjectRows+'</div><p>과목이 입력된 공부 기록 기준 · 열품타 전체 시간과 중복 합산하지 않음</p></article>'+
      '<article class="cpa-viz-panel"><div class="cpa-viz-panel-head"><h3>정규 복습 정답률</h3><span>최근 7일</span></div><div class="cpa-viz-accuracy-chart" role="img" aria-label="일별 정규 복습 정답률 막대그래프">'+accuracyBars+'</div><p>'+(recordedRegular?'정규 복습 결과가 있는 날짜만 비율 표시':'해당 기간의 정규 복습 기록이 없습니다.')+' · 추가 연습·미기록 제외</p></article>'+
    '</div>'+
    '<p class="cpa-viz-footnote">날짜별 자료가 없는 날은 미기록으로 표시합니다. 과거 월간 총 공부시간을 날짜별로 임의 배분하지 않습니다. 아래 기존 상세 분석은 그대로 유지됩니다.</p>';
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
  const homeDone=$('dashMistakeDone');
  if(homeDone)new MutationObserver(schedule).observe(homeDone,{childList:true,characterData:true,subtree:true});
  $('v76RefreshAnalytics')?.addEventListener('click',schedule);
  window.addEventListener('focus',schedule);
  schedule();
})();
