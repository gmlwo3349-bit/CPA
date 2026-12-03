
/* CPA PASS TRACKER v126: common, non-mutating study/review metrics. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),arr=x=>Array.isArray(x)?x:[];
 const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''));
 const today=()=>typeof dateISO==='function'?dateISO():(()=>{let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')})();
 const shift=(day,n)=>{const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const canonical=x=>({'일반경영':'경영학','경제원론':'경제학','상법':'기업법','세법개론':'세법'}[String(x||'').trim()]||String(x||'').trim());
 function daySeconds(data,day){
  if(!valid(day))return null;
  const manual=arr(data?.yptDaily).filter(x=>x&&x.date===day);
  if(manual.length)return Math.max(0,manual.reduce((n,x)=>n+Math.max(0,Number(x.seconds)||0),0));
  if(day<(typeof YPT_DAILY_AUTO_FROM==='string'?YPT_DAILY_AUTO_FROM:'2026-11-07'))return null;
  const logs=arr(data?.logs).filter(x=>x&&x.date===day);
  return logs.length?Math.max(0,logs.reduce((n,x)=>n+Math.max(0,Number(x.minutes)||0)*60,0)):null;
 }
 function studyWindow(data,days=28,end=today()){
  const n=Math.max(1,Math.min(365,Math.floor(Number(days)||28))),since=shift(end,1-n);
  let seconds=0,recorded=0,manualDays=0;
  for(let i=0;i<n;i++){
   const d=shift(since,i),v=daySeconds(data,d);if(v===null)continue;
   seconds+=v;if(v>0)recorded++;
   if(arr(data?.yptDaily).some(x=>x?.date===d))manualDays++;
  }
  return {seconds,recorded,manualDays,days:n,since,until:end};
 }
 function reviewWindow(data,days=30,end=today()){
  const since=shift(end,1-Math.max(1,Math.min(365,Number(days)||30)));let correct=0,wrong=0,unsure=0;
  for(const m of arr(data?.mistakes)){
   if(!m||m.sample===true||m.sample==='예')continue;
   for(const h of arr(m.reviewHistory)){
    if(!h||!valid(h.date)||h.date<since||h.date>end||h.schedule==='practice-v80')continue;
    if(h.result==='정답')correct++;else if(h.result==='오답')wrong++;else if(h.result==='헷갈림')unsure++;
   }
  }
  const total=correct+wrong+unsure;
  return {correct,wrong,unsure,total,rate:total?100*correct/total:null,since,until:end};
 }
 window.CPA_V126_METRICS=Object.freeze({daySeconds,studyWindow,reviewWindow,canonical,today,shift});
 function render(){
  if(typeof state==='undefined'||!$('cpaV126Kpis'))return;
  const w7=studyWindow(state,7),w28=studyWindow(state,28),r=reviewWindow(state,30);
  const data=[
   ['최근 7일 일별 공부시간',(w7.seconds/3600).toFixed(1)+'h','유효한 기록 '+w7.recorded+'/7일'],
   ['최근 28일 일별 공부시간',(w28.seconds/3600).toFixed(1)+'h','유효한 기록 '+w28.recorded+'/28일'],
   ['최근 30일 정규 복습',r.total+'회','정답 '+r.correct+' · 오답 '+r.wrong+' · 헷갈림 '+r.unsure],
   ['복습 정답 비율',r.total>=10?r.rate.toFixed(1)+'%':'표본 부족','정규 복습만 · '+r.total+'회']
  ];
  $('cpaV126Kpis').replaceChildren(...data.map(x=>{const c=document.createElement('div');c.className='cpa-v126-kpi';for(let i=0;i<3;i++){const el=document.createElement(i===1?'strong':'small');el.textContent=x[i];c.append(el)}return c}));
 }
 window.CPA_V126_RENDER=render;
 $('cpaV126Core')?.addEventListener('toggle',e=>{if(e.target.open)render()});
 $('v76RefreshAnalytics')?.addEventListener('click',render);
 $('tabs')?.addEventListener('click',e=>{if(e.target?.closest('[data-tab="analytics"]'))requestAnimationFrame(render)});
 if(document.querySelector('#tabs button[data-tab="analytics"].active'))render();
})();