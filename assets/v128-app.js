/* CPA PASS TRACKER v128 + Phase 1: interaction and layout only; no persistence or schedule mutations. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 document.body.classList.add('cpa-v128-app');
 const focus=$('cpaV128Focus'),notes=$('cpaV128FocusNote'),review=$('reviewPractice');
 if(!focus||!review)return;

 const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scrollBehavior=()=>reducedMotion()?'auto':'smooth';

 function setFocus(enabled){
  document.body.classList.toggle('cpa-v128-focus',!!enabled);
  focus.setAttribute('aria-pressed',String(!!enabled));
  focus.textContent=enabled?'집중 종료':'집중 모드';
  if(notes)notes.textContent=enabled?'복습 카드에 집중합니다. Esc로도 종료할 수 있습니다.':'현재 복습 현황을 기준으로 바로 진행할 수 있습니다.';
  if(enabled)requestAnimationFrame(()=>review.scrollIntoView({behavior:scrollBehavior(),block:'start'}));
 }
 focus.addEventListener('click',()=>setFocus(!document.body.classList.contains('cpa-v128-focus')));
 $('cpaV128OpenAnalytics')?.addEventListener('click',()=>{setFocus(false);document.querySelector('#tabs button[data-tab="analytics"]')?.click()});
 $('cpaV128QuickAdd')?.addEventListener('click',()=>{setFocus(false);$('v72QuickAdd')?.click()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('cpa-v128-focus'))setFocus(false)});
 $('tabs')?.addEventListener('click',e=>{const tab=e.target?.closest('button[data-tab]');if(tab&&tab.dataset.tab!=='mistakes'&&document.body.classList.contains('cpa-v128-focus'))setFocus(false)});

 /* Phase 1: Consolidated tools drawer toggle & 1-click extra review jump */
 const toolsDrawer=$('cpaP1ToolsDrawer'),toolsToggle=$('cpaP1ToolsToggle');
 function syncToolsToggle(){
  if(!toolsDrawer||!toolsToggle)return;
  toolsToggle.setAttribute('aria-expanded',String(!!toolsDrawer.open));
 }
 if(toolsDrawer&&toolsToggle){
  syncToolsToggle();
  toolsDrawer.addEventListener('toggle',syncToolsToggle);
  toolsToggle.addEventListener('click',()=>{
   setFocus(false);
   toolsDrawer.open=!toolsDrawer.open;
   syncToolsToggle();
   if(toolsDrawer.open)requestAnimationFrame(()=>toolsDrawer.scrollIntoView({behavior:scrollBehavior(),block:'nearest'}));
  });
 }
 $('cpaP1ExtraQuick')?.addEventListener('click',()=>{
  setFocus(false);
  if(toolsDrawer){toolsDrawer.open=true;syncToolsToggle();}
  const target=$('v82MoreReview')||$('v80ExtraReview')||toolsDrawer;
  if(target)requestAnimationFrame(()=>target.scrollIntoView({behavior:scrollBehavior(),block:'center'}));
 });

 /* Phase 1: Live mirror for mandatory 200 vs extra review badge (read-only) */
 const status=$('mistakeProgressText'),mirror=$('cpaV128Progress'),badge=$('cpaP1ModeBadge'),queueInfo=$('v82QueueInfo');
 function updateStatus(){
  const txt=(status?.textContent||'').trim();
  const qTxt=(queueInfo?.textContent||'').trim();
  if(mirror)mirror.textContent=txt||'복습 진행률 확인';
  if(!badge)return;
  if(window.cpaV101Focus&&window.cpaV101Focus.active){
   badge.dataset.mode='focus';badge.textContent='집중 복습 · 일정 무변경';
  }else if(qTxt.includes('자유 추가 복습 중')){
   badge.dataset.mode='extra';badge.textContent='자유 추가 복습';
  }else if(txt.includes('달성')){
   badge.dataset.mode='extra';badge.textContent='필수 200 달성 · 추가 가능';
  }else if(/\+\d+개/.test(qTxt)){
   badge.dataset.mode='extra';badge.textContent='필수 200 + 선택 추가';
  }else{
   badge.dataset.mode='mandatory';badge.textContent='오늘 필수 200';
  }
 }
 updateStatus();
 [status,queueInfo,$('cpaV101Status')].filter(Boolean).forEach(el=>{
  new MutationObserver(updateStatus).observe(el,{childList:true,characterData:true,subtree:true});
 });

 /* Phase 1: Auto-collapse safe delete menu whenever question card changes */
 const dangerMenu=$('cpaP1DangerMenu'),reviewCard=$('reviewCard');
 if(dangerMenu&&reviewCard){
  new MutationObserver(()=>{if(dangerMenu.open)dangerMenu.open=false;}).observe(reviewCard,{childList:true});
 }

 window.CPA_V128_FOCUS={enabled:()=>document.body.classList.contains('cpa-v128-focus'),setFocus};
})();