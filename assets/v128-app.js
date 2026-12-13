/* CPA PASS TRACKER v128 + Phase 1, Phase 2 & Phase 3: interaction and layout only; no persistence or schedule mutations. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 document.body.classList.add('cpa-v128-app');
 const themeControls=[$('cpaTheme'),$('cpaThemeSettings')].filter(Boolean);
 if(themeControls.length){
  const themeKey='cpa-pass-tracker-theme';
  const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
  const normalizeTheme=value=>value==='dark'||value==='light'?value:'system';
  let choice='system';
  try{choice=normalizeTheme(localStorage.getItem(themeKey));}catch(_){}
  const applyTheme=()=>{
   themeControls.forEach(control=>{control.value=choice;});
   document.documentElement.dataset.cpaTheme=choice==='system'?(systemTheme.matches?'dark':'light'):choice;
  };
  applyTheme();
  themeControls.forEach(control=>control.addEventListener('change',()=>{
   choice=normalizeTheme(control.value);
   applyTheme();
   try{localStorage.setItem(themeKey,choice);}catch(_){}
  }));
  if(systemTheme.addEventListener)systemTheme.addEventListener('change',applyTheme);
  else systemTheme.addListener(applyTheme);
 }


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
   if(syncStack.dataset.syncTone!==tone)syncStack.dataset.syncTone=tone;
  };
  updateSyncTone();
  const syncObserver=new MutationObserver(updateSyncTone);
  [syncPill,saveStatus].filter(Boolean).forEach(el=>{
   syncObserver.observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['class']});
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
    const labels={daily:'일일 기록',yptTotal:'누적시간',timer:'문제풀이 타이머',analytics:'통합 분석',scores:'성적 기록'};
    groups[g].push({tab:b.dataset.tab,label:labels[b.dataset.tab]||(b.querySelector('.cpa-v107-nav-label')?.textContent||b.textContent).trim()});
   }
   return {titles,groups};
  };
  let groupKey=null,renderedPills=null;
  const renderGroupBar=()=>{
   const {titles,groups}=readGroups();
   const activeBtn=p3Nav.querySelector('button[data-tab].active')||p3Nav.querySelector('button[data-tab="dashboard"]');
   const current=activeBtn?.dataset.tab||'dashboard';
   const activeGroup=activeBtn?.dataset.navGroup||'home';
   const members=groups[activeGroup]||[];
   const key=JSON.stringify([activeGroup,titles[activeGroup]||'',members]);
   if(members.length<=1){
    if(!p3Bar.hidden||p3Bar.childNodes.length)p3Bar.replaceChildren();
    p3Bar.hidden=true;
    delete p3Bar.dataset.navGroup;
    groupKey=key;renderedPills=null;
    return;
   }
   p3Bar.hidden=false;
   p3Bar.dataset.navGroup=activeGroup;
   if(key===groupKey&&renderedPills&&renderedPills.parentNode===p3Bar){
    for(const btn of renderedPills.children){
     const selected=btn.dataset.p3Tab===current;
     if(btn.classList.contains('active')!==selected)btn.classList.toggle('active',selected);
     if(selected){if(btn.getAttribute('aria-current')!=='page')btn.setAttribute('aria-current','page');}
     else if(btn.hasAttribute('aria-current'))btn.removeAttribute('aria-current');
    }
    return;
   }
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
   const focusedTab=document.activeElement?.dataset.p3Tab;
   p3Bar.replaceChildren(badge,pills);
   groupKey=key;renderedPills=pills;
   if(focusedTab){
    [...pills.children].find(button=>button.dataset.p3Tab===focusedTab)?.focus({preventScroll:true});
   }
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
  focus.title=enabled?'집중 종료':'집중 모드';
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
 const status=$('mistakeProgressText'),badge=$('cpaP1ModeBadge'),queueInfo=$('v82QueueInfo');
 function updateStatus(){
  const txt=(status?.textContent||'').trim();
  const qTxt=(queueInfo?.textContent||'').trim();
  if(!badge)return;
  const goal=typeof v82Target==='function'?v82Target():250;
  let mode='mandatory',label='오늘 필수 '+goal;
  if(window.cpaV101Focus&&window.cpaV101Focus.active){
   mode='focus';label='집중 복습 · 일정 무변경';
  }else if(qTxt.includes('자유 추가 복습 중')){
   mode='extra';label='자유 추가 복습';
  }else if(txt.includes('달성')){
   mode='extra';label='필수 '+goal+' 달성 · 추가 가능';
  }else if(/\+\d+개/.test(qTxt)){
   mode='extra';label='필수 '+goal+' + 선택 추가';
  }
  if(badge.dataset.mode!==mode)badge.dataset.mode=mode;
  if(badge.textContent!==label)badge.textContent=label;
 }
 updateStatus();
 const statusObserver=new MutationObserver(updateStatus);
 [status,queueInfo,$('cpaV101Status')].filter(Boolean).forEach(el=>{
  statusObserver.observe(el,{childList:true,characterData:true,subtree:true});
 });

 /* Phase 1: Auto-collapse safe delete menu whenever question card changes */
 const dangerMenu=$('cpaP1DangerMenu'),reviewCard=$('reviewCard');
 if(dangerMenu&&reviewCard){
  new MutationObserver(()=>{if(dangerMenu.open)dangerMenu.open=false;}).observe(reviewCard,{childList:true});
 }

 /* v200.8: Reflect active review filter state in the collapsed filter summary (read-only). */
 const filterSummary=document.querySelector('#mistakes .cpa130-review-filters > summary');
 const filterSubject=$('reviewSubject'),filterState=$('reviewFilter');
 if(filterSummary&&filterSubject&&filterState){
  const updateFilterSummary=()=>{
   const subj=filterSubject.value;
   const stateVal=filterState.value;
   const parts=[];
   if(subj)parts.push(subj);
   if(stateVal&&stateVal!=='due'){
    const opt=filterState.options[filterState.selectedIndex];
    parts.push((opt?.textContent||stateVal).trim());
   }
   const active=parts.length>0;
   const label=active?'과목·복습 상태 필터 ('+parts.join(' · ')+')':'과목·복습 상태 필터';
   if(filterSummary.textContent!==label)filterSummary.textContent=label;
   if(filterSummary.dataset.filterActive!==String(active))filterSummary.dataset.filterActive=String(active);
  };
  updateFilterSummary();
  filterSubject.addEventListener('change',updateFilterSummary);
  filterState.addEventListener('change',updateFilterSummary);
 }

 window.CPA_V128_FOCUS={enabled:()=>document.body.classList.contains('cpa-v128-focus'),setFocus};
})();
/* v128.8.0 — unified 1.75px line icons. Text labels remain available to assistive tech. */
(() => {
 'use strict';
 const icon = (name, size=18) => {
  const common='xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
  const paths={
   check:'<path d="M20 6 9 17l-5-5"/>',
   clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
   timer:'<circle cx="12" cy="13" r="8"/><path d="M12 13V9m-3-6h6m-3 2v-2m7 3 1.5-1.5"/>',
   search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
   settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
   sliders:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="16" cy="17" r="2" fill="currentColor" stroke="none"/>',
   chart:'<path d="M3 19h18M5 16l5-5 4 3 5-8"/>',
   chevronRight:'<path d="m9 18 6-6-6-6"/>'
  };
  return '<svg '+common+'>'+paths[name]+'</svg>';
 };
 function decorate(){
  const icons={mistakes:'check',daily:'clock',timer:'timer'};
  for(const [tab,name] of Object.entries(icons)){
   const button=document.querySelector('#cpaV108Launcher button[data-v108-go="'+tab+'"]');
   const holder=button?.querySelector('.cpa-v108-icon');
   if(holder&&!holder.querySelector('svg'))holder.innerHTML=icon(name);
   const chev=button?.querySelector('.cpa-v108-chevron');
   if(chev&&!chev.querySelector('svg'))chev.innerHTML=icon('chevronRight',16);
  }
  for(const [selector,name,label] of [
   ['#cpaV102OpenSearch','search','통합 검색'],
   ['#cpaP1ToolsToggle','sliders','복습 옵션 및 도구'],
   ['#cpaV107Utility>summary','settings','데이터 및 동기화 관리']
  ]){
   const target=document.querySelector(selector);
   if(!target||target.querySelector('svg'))continue;
   target.setAttribute('aria-label',label);
   target.setAttribute('title',label);
   const visible=selector.includes('cpaV107Utility')?'관리':selector.includes('cpaP1ToolsToggle')?'옵션·도구':label;
   target.innerHTML=icon(name)+'<span class="cpa-v128-icon-label">'+visible+'</span>';
  }
  const detail=document.querySelector('#cpaVizHome .cpa-viz-detail-link');
  if(detail&&!detail.querySelector('svg')){
   detail.insertAdjacentHTML('afterbegin',icon('chart',16));
   detail.setAttribute('aria-label','통계 자세히');
  }
 }
 // Launcher is inserted by a separate DOMContentLoaded initializer; decorate after insertion.
 function initializeIcons(){
  decorate();
  if(document.querySelector('#cpaV108Launcher'))return;
  const observer=new MutationObserver(()=>{
   if(!document.querySelector('#cpaV108Launcher'))return;
   observer.disconnect();decorate();
  });
  observer.observe(document.getElementById('dashboard')||document.body,{childList:true,subtree:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initializeIcons,{once:true});
 else initializeIcons();
})();
