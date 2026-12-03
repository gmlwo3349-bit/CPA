
/* CPA PASS TRACKER v128: interaction and layout only; no persistence mutations. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 document.body.classList.add('cpa-v128-app');
 const focus=$('cpaV128Focus'),notes=$('cpaV128FocusNote'),review=$('reviewPractice');
 if(!focus||!review)return;
 function setFocus(enabled){
  document.body.classList.toggle('cpa-v128-focus',!!enabled);
  focus.setAttribute('aria-pressed',String(!!enabled));
  focus.textContent=enabled?'집중 모드 종료':'집중 모드';
  if(notes)notes.textContent=enabled?'복습 카드에 집중합니다. Esc로도 종료할 수 있습니다.':'현재 복습 현황을 기준으로 바로 진행할 수 있습니다.';
  if(enabled)requestAnimationFrame(()=>review.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}));
 }
 focus.addEventListener('click',()=>setFocus(!document.body.classList.contains('cpa-v128-focus')));
 $('cpaV128OpenAnalytics')?.addEventListener('click',()=>{setFocus(false);document.querySelector('#tabs button[data-tab="analytics"]')?.click()});
 $('cpaV128QuickAdd')?.addEventListener('click',()=>{setFocus(false);$('v72QuickAdd')?.click()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('cpa-v128-focus'))setFocus(false)});
 $('tabs')?.addEventListener('click',e=>{const tab=e.target?.closest('button[data-tab]');if(tab&&tab.dataset.tab!=='mistakes'&&document.body.classList.contains('cpa-v128-focus'))setFocus(false)});
 const status=$('mistakeProgressText'),mirror=$('cpaV128Progress');
 if(status&&mirror){
  const update=()=>{mirror.textContent=status.textContent.trim()||'복습 진행률 확인'};
  update();new MutationObserver(update).observe(status,{childList:true,characterData:true,subtree:true});
 }
 window.CPA_V128_FOCUS={enabled:()=>document.body.classList.contains('cpa-v128-focus'),setFocus};
})();