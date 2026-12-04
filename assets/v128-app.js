/* CPA PASS TRACKER v128 + Phase 1, Phase 2 & Phase 3: interaction and layout only; no persistence or schedule mutations. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 document.body.classList.add('cpa-v128-app');

 const reducedMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scrollBehavior=()=>reducedMotion()?'auto':'smooth';

 /* Phase 2: 1-click Header Sync Status button & live visual tone (read-only) */
 const syncStack=document.querySelector('header .cpa-v107-status-stack');
 const syncPill=$('syncStatus'),saveStatus=$('cpaV79SaveStatus');
 if(syncStack){
  syncStack.setAttribute('role','button');
  syncStack.setAttribute('tabindex','0');
  syncStack.setAttribute('aria-label','클라우드 동기화 상태 확인 및 설정 열기');
  syncStack.title='클릭해 클라우드 동기화 및 백업 상태를 확인합니다.';
  const openSync=()=>{
   const util=$('cpaV107Utility');if(util)util.open=false;
   $('syncSettingsBtn')?.click();
  };
  syncStack.addEventListener('click',openSync);
  syncStack.addEventListener('keydown',e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();openSync();}
  });
  const updateSyncTone=()=>{
   const pillTxt=(syncPill?.textContent||'').trim();
   const saveTxt=(saveStatus?.textContent||'').trim();
   const combined=pillTxt+' '+saveTxt;
   let tone='local';
   if(saveStatus?.classList.contains('error')||/오류|실패|충돌|불가|경고/.test(combined))tone='error';
   else if(saveStatus?.classList.contains('ok')||/완료|동기화됨|일치|저장됨/.test(combined))tone='ok';
   else if(/확인 중|진행|대기/.test(combined))tone='checking';
   syncStack.dataset.syncTone=tone;
  };
  updateSyncTone();
  [syncPill,saveStatus].filter(Boolean).forEach(el=>{
   new MutationObserver(updateSyncTone).observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['class']});
  });
 }

 /* Phase 3: Contextual Group Sub-Tabs synced dynamically with nav#tabs */
 const p3Nav=$('tabs'),p3Bar=$('cpaP3GroupTabs');
 if(p3Nav&&p3Bar){
  const readGroups=()=>{
   const titles=Object.create(null);
   for(const h of p3Nav.querySelectorAll('.cpa-v107-group-heading[data-nav-group]')){
    titles[h.dataset.navGroup]=h.textContent.trim();
   }
   const groups=Object.create(null);
   for(const b of p3Nav.querySelectorAll('button[data-tab][data-nav-group]')){
    const g=b.dataset.navGroup;
    if(!groups[g])groups[g]=[];
    groups[g].push({tab:b.dataset.tab,label:(b.querySelector('.cpa-v107-nav-label')?.textContent||b.textContent).trim()});
   }
   return {titles,groups};
  };
  const renderGroupBar=()=>{
   const {titles,groups}=readGroups();
   const activeBtn=p3Nav.querySelector('button[data-tab].active')||p3Nav.querySelector('button[data-tab="dashboard"]');
   const current=activeBtn?.dataset.tab||'dashboard';
   const activeGroup=activeBtn?.dataset.navGroup||'home';
   const members=groups[activeGroup]||[];
   if(members.length<=1){
    p3Bar.hidden=true;
    p3Bar.replaceChildren();
    delete p3Bar.dataset.navGroup;
    return;
   }
   p3Bar.hidden=false;
   p3Bar.dataset.navGroup=activeGroup;
   const badge=document.createElement('span');
   badge.className='cpa-p3-group-badge';
   badge.textContent=titles[activeGroup]||'';
   const pills=document.createElement('div');
   pills.className='cpa-p3-group-pills';
   for(const m of members){
    const btn=document.createElement('button');
    btn.type='button';
    btn.dataset.p3Tab=m.tab;
    btn.textContent=m.label;
    if(m.tab===current){
     btn.classList.add('active');
     btn.setAttribute('aria-current','page');
    }
    pills.appendChild(btn);
   }
   p3Bar.replaceChildren(badge,pills);
  };
  p3Bar.addEventListener('click',e=>{
   const btn=e.target.closest('button[data-p3-tab]');
   if(!btn)return;
   p3Nav.querySelector('button[data-tab="'+btn.dataset.p3Tab+'"]')?.click();
  });
  renderGroupBar();
  new MutationObserver(renderGroupBar).observe(p3Nav,{attributes:true,attributeFilter:['class'],subtree:true});
 }

 const focus=$('cpaV128Focus'),notes=$('cpaV128FocusNote'),review=$('reviewPractice');
 if(!focus||!review)return;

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