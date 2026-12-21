'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base='http://127.0.0.1:8765';
const version=JSON.parse(fs.readFileSync('version.json','utf8')).version;
async function check(browser,width,height){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<=780,serviceWorkers:'block',reducedMotion:'reduce'});
 // Never use a real account or reach external services.
 await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 const page=await context.newPage();
 const caseName=browser.browserType().name()+'-'+width;
 const pageErrors=[];
 page.on('pageerror',error=>pageErrors.push(String(error).slice(0,300)));
 console.log('START '+caseName+' '+width+'x'+height);
 const visible=async selector=>{await page.locator(selector).waitFor({state:'visible',timeout:5000});assert.equal(await page.locator(selector).isVisible(),true,selector)};
 const box=async selector=>{await visible(selector);const b=await page.locator(selector).boundingBox();assert.ok(b,selector);return b};
 const bounded=async selector=>{const b=await box(selector);assert.ok(b.x>=-1&&b.x+b.width<=width+1,selector+' horizontal bounds '+JSON.stringify(b));return b};
 const active=async tab=>{await page.waitForFunction(t=>!document.getElementById(t).classList.contains('hidden'),tab);};
 const go=async tab=>{
  const selector=width<=780?'[data-mobile-tab="'+tab+'"]':'#tabs button[data-tab="'+tab+'"]';
  await page.locator(selector).click();await active(tab);
 };
 try{
  await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('body.cpa-v128-app');
  assert.equal(await page.locator('meta[name=cpa-tracker-version]').getAttribute('content'),version);
  await active('dashboard');
  for(const id of ['weekStudyHours','monthStudyHours','totalStudyTime'])await bounded('#'+id);
  // v130.1 home: review-first hierarchy, live quota and secondary detail.
  await bounded('#dashboardMistakesPanel');await bounded('#cpa130ReviewRing');await bounded('#cpa130ScoreTitle');
  const homeState=await page.evaluate(()=>{
   const stats=v125DailyStats(),review=document.getElementById('dashboardMistakesPanel'),chart=document.getElementById('cpaVizHome');
   return {target:stats.target,done:stats.mandatoryDone,text:document.getElementById('cpa130ReviewCount').textContent,pct:document.getElementById('cpa130ReviewPct').textContent,
    reviewFirst:!!(review.compareDocumentPosition(chart)&Node.DOCUMENT_POSITION_FOLLOWING),
    details:review.querySelector('details').open,notices:!!document.getElementById('dashOfficialNotices')};
  });
  assert.equal(homeState.text,homeState.done+' / '+homeState.target);
  assert.equal(homeState.pct,Math.min(100,Math.round(homeState.done/Math.max(1,homeState.target)*100))+'%');
  assert.ok(homeState.reviewFirst&&homeState.notices);assert.equal(homeState.details,false);
  await page.locator('#dashboardMistakesPanel .dash-review-details > summary').click();
  await visible('#dashMistakeProgress');
  await page.locator('#dashboardMistakesPanel .dash-review-details > summary').click();
  await visible('#cpaFocusPanel');
  assert.equal(await page.locator('#dashboard #cpa130HomeAdvanced').count(),0);
  assert.equal((await page.locator('#cpaFcAggregate').textContent()).trim(),'');
  await page.screenshot({path:'browser-artifacts/'+caseName+'-home-v130.png',fullPage:false});
  if(width<=780){
   await page.locator('#cpaV107More').click();
   await page.waitForFunction(()=>document.body.classList.contains('cpa-v107-drawer-open')&&document.getElementById('cpaV107More').getAttribute('aria-expanded')==='true',null,{timeout:5000});
   await visible('#tabs');
   await visible('#cpaV107Scrim');
   const dock=page.locator('.mobile-quick-nav.cpa-v107-mobile-dock');
   assert.equal(await dock.getAttribute('aria-hidden'),'true');
   assert.equal(await dock.evaluate(el=>el.inert),true);
   await dock.waitFor({state:'hidden',timeout:5000});
   assert.equal(await dock.isVisible(),false);
   const close=await bounded('#cpaV107CloseMenu');assert.ok(close.height>=43.5);
   await page.locator('#cpaV107CloseMenu').click();
   await page.waitForFunction(()=>!document.body.classList.contains('cpa-v107-drawer-open'),null,{timeout:5000});
   await dock.waitFor({state:'visible',timeout:5000});
   await page.locator('#tabs').waitFor({state:'hidden',timeout:5000});
   assert.equal(await dock.isVisible(),true);
   assert.equal(await dock.getAttribute('aria-hidden'),null);
   assert.equal(await page.locator('#cpaV107More').getAttribute('aria-expanded'),'false');
  }
  // v130.2: preserve ten legacy routes but expose six primary destinations plus settings.
  assert.equal(await page.locator('#tabs button[data-tab]').count(),11);
  assert.equal(await page.locator('#tabs button[data-cpa130-secondary]').count(),4);
  if(width<=780){await page.locator('#cpaV107More').click();await visible('#tabs');}
  await page.waitForFunction(()=>[...document.querySelectorAll('#tabs button[data-tab]')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility==='visible').length===7);
  assert.equal(await page.locator('#tabs button[data-tab]:visible').count(),7);
  await page.locator('#tabs button[data-tab="daily"]').click();await active('daily');
  await visible('#cpaP3GroupTabs');
  assert.equal(await page.locator('#cpaP3GroupTabs button[data-p3-tab]').count(),4);
  for(const tab of ['timer','yptTotal','bookCatalog','daily']){
   await page.locator('#cpaP3GroupTabs button[data-p3-tab="'+tab+'"]').click();await active(tab);
   assert.equal(await page.locator('#cpaP3GroupTabs button[data-p3-tab="'+tab+'"]').getAttribute('aria-current'),'page');
   if(tab!=='daily')assert.equal(await page.locator('#tabs button[data-tab="daily"]').getAttribute('aria-current'),'location');
  }
  await go('analytics');await visible('#cpaP3GroupTabs');
  await page.waitForFunction(()=>document.getElementById('cpaFcAggregate').textContent.trim()!=='');
  await page.locator('#cpaP3GroupTabs button[data-p3-tab="scores"]').click();await active('scores');
  assert.equal(await page.locator('#tabs button[data-tab="analytics"]').getAttribute('aria-current'),'location');
  await page.locator('#cpaP3GroupTabs button[data-p3-tab="analytics"]').click();await active('analytics');
  if(width<=780)await page.locator('#cpaV107More').click();
  await page.locator('#tabs button[data-tab="aiQuestions"]').click();await active('aiQuestions');
  assert.equal(await page.locator('#cpaP3GroupTabs').isVisible(),false);
  // v130.3: every bank mode remains reachable, including the narrowest viewport.
  for(const id of ['bankTabSolve','bankTabGenerate','bankTabManage','bankTabAnalytics']){
   const bounds=await bounded('#'+id);assert.ok(bounds.height>=43.5);
   await page.locator('#'+id).click();
   assert.equal(await page.locator('#'+id).getAttribute('aria-selected'),'true');
  }
  await page.locator('#bankTabSolve').click();
  assert.equal(await page.locator('#aiQuestions .cpa130-bank-help').evaluate(el=>el.open),false);
  await bounded('#pastBankStart');
  await page.screenshot({path:'browser-artifacts/'+caseName+'-bank-v130.png',fullPage:false});
  if(width<=780)await page.locator('#cpaV107More').click();
  await page.locator('#tabs button[data-tab="calendar"]').click();await active('calendar');
  // v130.6: schedule entry and secondary calendar data tools stay reachable.
  const composer=page.locator('#calendarComposer');
  if(!(await composer.evaluate(el=>el.open)))await composer.locator(':scope > summary').click();
  const calFields=['#calEventCategory','#calEventDate','#calEventStart','#calEventEnd','#calEventTitle'];
  for(const id of calFields)await bounded(id);
  const calGeometry=await page.evaluate(ids=>ids.map(id=>{const r=document.querySelector(id).getBoundingClientRect();return {x:r.x,y:r.y,h:r.height}}),calFields);
  for(const r of calGeometry)assert.ok(Math.abs(r.h-48)<=1,'calendar field height');
  if(Math.abs(calGeometry[0].x-calGeometry[1].x)>1)assert.ok(Math.abs(calGeometry[0].y-calGeometry[1].y)<=1,'calendar category/date alignment');
  const calData=page.locator('.cpa130-calendar-data');
  assert.equal(await calData.evaluate(el=>el.open),false);
  await bounded('#calEventSave');await bounded('#calEventReset');
  await calData.locator('summary').click();await bounded('#calEventExport');
  await visible('label[for=calEventImport]');
  await calData.locator('summary').click();
  await page.screenshot({path:'browser-artifacts/'+caseName+'-calendar-v130.png',fullPage:false});
  await composer.locator(':scope > summary').click();
  await page.screenshot({path:'browser-artifacts/'+caseName+'-navigation-v130.png',fullPage:false});
  await go('mistakes');await bounded('#reviewCard');
  const filters=page.locator('#mistakes .cpa130-review-filters');
  assert.equal(await filters.evaluate(el=>el.open),false);
  await filters.locator('summary').click();await bounded('#reviewSubject');await bounded('#reviewFilter');
  await filters.locator('summary').click();
  // User-reported desktop overlap: check actual button content, dimensions and neighboring boxes.
  const reviewActionIds=['cpaV128Focus','cpaP1ToolsToggle','v72QuickAdd','cpaV123OpenArchive','cpaP1ExtraQuick'];
  const reviewActionBoxes=[];
  for(const id of reviewActionIds){
   const button=page.locator('#'+id),r=await bounded('#'+id);
   assert.ok(Math.abs(r.width-44)<=1&&Math.abs(r.height-44)<=1,'review action square '+id);
   assert.equal((await button.innerText()).trim(),'','review action must be icon only '+id);
   assert.ok(await button.getAttribute('aria-label'),'accessible review action '+id);
   assert.ok(await button.getAttribute('title'),'review action tooltip '+id);
   const svg=await button.locator('svg').boundingBox();
   assert.ok(svg&&Math.abs(svg.x+svg.width/2-r.x-r.width/2)<=1&&Math.abs(svg.y+svg.height/2-r.y-r.height/2)<=1,'centered review icon '+id);
   for(const p of reviewActionBoxes)assert.ok(r.x>=p.x+p.width-1||p.x>=r.x+r.width-1||r.y>=p.y+p.height-1||p.y>=r.y+r.height-1,'review actions overlap '+id);
   reviewActionBoxes.push(r);
  }
  await page.locator('#cpaV123OpenArchive').click();await bounded('#mistakeSearch');
  assert.equal(await page.locator('.cpa130-note-tools').evaluate(el=>el.open),false);
  const noteGap=await page.evaluate(()=>{
   const note=document.querySelector('#mistakeArchiveDisclosure .cpa130-note-tools');
   const prev=note.previousElementSibling;
   return note.getBoundingClientRect().top-prev.getBoundingClientRect().bottom;
  });
  assert.ok(noteGap>=(width<=430?11:15),'FINAL NOTE top gap: '+noteGap);
  await page.locator('.cpa130-note-tools > summary').click();await visible('#v122NoteAll');
  await page.locator('.cpa130-note-tools > summary').click();
  await page.screenshot({path:'browser-artifacts/'+caseName+'-review-v130.png',fullPage:false});
  const navBeforeFilters=await page.evaluate(()=>Boolean(document.querySelector('.v80-review-nav').compareDocumentPosition(document.querySelector('.cpa-review-workspace-controls'))&Node.DOCUMENT_POSITION_FOLLOWING));
  assert.ok(navBeforeFilters);
  const editor=page.locator('#mistakeEditor');
  if(!(await editor.evaluate(el=>el.open)))await editor.locator(':scope > summary').click();
  // Measure all four boxes in the same layout frame after fonts settle.
  // Independent Playwright calls can otherwise mix coordinates across reflows.
  for(const selector of ['#mistakeSubject','#mistakeSubsubject','label[for=mistakeSubject]','label[for=mistakeSubsubject]'])await visible(selector);
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))});
  const [subject,unit,subjectLabel,unitLabel]=await page.evaluate(()=>{
   return ['#mistakeSubject','#mistakeSubsubject','label[for=mistakeSubject]','label[for=mistakeSubsubject]'].map(selector=>{
    const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};
   });
  });
  for(const r of [subject,unit])assert.ok(r.x>=-1&&r.x+r.width<=width+1,'OX horizontal bounds '+JSON.stringify(r));
  console.log('OX geometry '+caseName+' '+JSON.stringify({subject,unit,subjectLabel,unitLabel}));
  assert.ok(Math.abs(subject.height-unit.height)<=1,'OX control heights differ');
  assert.ok(subject.height>=43.5&&unit.height>=43.5,'OX touch target');
  assert.ok(Math.abs((subject.y-subjectLabel.y)-(unit.y-unitLabel.y))<=1,'OX label/control rhythm differs');
  if(Math.abs(subject.x-unit.x)>1){
   assert.ok(Math.abs(subject.y-unit.y)<=1,'OX controls must align horizontally');
   assert.ok(Math.abs(subjectLabel.y-unitLabel.y)<=1,'OX labels must align horizontally');
  }else assert.ok(unitLabel.y>=subject.y+subject.height-1,'OX stacked controls overlap');
  await page.locator('#mistakeSubject').scrollIntoViewIfNeeded();
  await page.screenshot({path:'browser-artifacts/'+caseName+'-ox-fields.png',fullPage:false});
  // Exercise the actual regular OX path on one viewport per browser.
  // Use real clocks; this precedes the fixed-clock closing fixture below.
  if(width===390){
   await page.evaluate(()=>{
    const item={id:'synthetic-camo-timing',subject:'세법',subsubject:'synthetic',statement:'Timing synthetic question',actualJudgment:'O',correctAnswer:'O',oxMode:true,explanation:'Timing synthetic explanation',createdAt:isoToday(),nextReview:isoToday(),reviewHistory:[],reviewCount:0,sample:'아니오'};
    v72EnablePlan(item,isoToday());item.nextReview=isoToday();state.mistakes.unshift(item);
    cpaV80ResetReviewSession();document.getElementById('reviewSubject').value='';document.getElementById('reviewFilter').value='all';
    activeReviewId=item.id;renderReviewCard();
   });
   const statement=page.locator('#reviewCard .review-statement');
   await statement.waitFor({state:'visible'});assert.ok((await statement.textContent()).includes('Timing synthetic question'));
   await statement.scrollIntoViewIfNeeded();await page.waitForTimeout(650);
   assert.equal(await page.locator('#v73OXReview [data-v73-confidence]').count(),4);
   await page.locator('[data-v73-review-ox="O"][data-v73-confidence="high"]').click();
   await visible('#answerPanel');await page.waitForTimeout(350);
   await page.locator('#resultCorrect').click();
   const saved=await page.evaluate(()=>{
    const item=state.mistakes.find(x=>x.id==='synthetic-camo-timing');
    const disk=JSON.parse(cpaV85DecodeState(localStorage.getItem('cpaPassTrackerLocalV1'))).mistakes.find(x=>x.id===item.id);
    return {history:item.reviewHistory,disk:disk.reviewHistory};
   });
   assert.deepEqual(saved.history,saved.disk);
   assert.equal(saved.history.length,1);
   assert.equal(saved.history[0].schedule,'v72');assert.equal(saved.history[0].result,'정답');assert.deepEqual(saved.history[0].camoConfidenceV1,{version:1,level:'high',correct:true});
   const timing=saved.history[0].camoTimingV1;assert.ok(timing,'valid foreground OX measurement missing');
   assert.equal(timing.version,1);assert.ok(timing.decisionMs>=250);assert.ok(timing.totalMs>=500);assert.equal(timing.totalMs,timing.decisionMs+timing.reviewMs);
   for(const [choice,level,expected,buttonId] of [['O','low','헷갈림','resultUnsure'],['X','high','오답','resultWrong'],['X','low','오답','resultWrong']]){
    const id='synthetic-confidence-'+choice+'-'+level;
    await page.evaluate(id=>{
     const item={id,subject:'세법',statement:'Confidence synthetic '+id,actualJudgment:'O',correctAnswer:'O',oxMode:true,explanation:'Synthetic explanation',createdAt:isoToday(),nextReview:isoToday(),reviewHistory:[],reviewCount:0,sample:'아니오'};
     v72EnablePlan(item,isoToday());item.nextReview=isoToday();state.mistakes.unshift(item);cpaV80ResetReviewSession();activeReviewId=id;renderReviewCard();
    },id);
    await page.locator('[data-v73-review-ox="'+choice+'"][data-v73-confidence="'+level+'"]').click();
    await visible('#answerPanel');
    assert.equal(await page.locator('#answerPanel .grid3 button:visible').count(),1);
    await page.locator('#'+buttonId).click();
    const saved=await page.evaluate(id=>{const m=state.mistakes.find(x=>x.id===id),d=JSON.parse(cpaV85DecodeState(localStorage.getItem('cpaPassTrackerLocalV1'))).mistakes.find(x=>x.id===id);return {history:m.reviewHistory,disk:d.reviewHistory,next:m.nextReview,today:isoToday(),count:m.reviewCount}},id);
    assert.deepEqual(saved.history,saved.disk);assert.equal(saved.history.length,1);assert.equal(saved.count,1);
    assert.equal(saved.history[0].result,expected);assert.equal(saved.history[0].oxChoice,choice);
    assert.deepEqual(saved.history[0].camoConfidenceV1,{version:1,level,correct:choice==='O'});
   }
   await page.evaluate(()=>{document.getElementById('reviewFilter').value='due';cpaV80ResetReviewSession();renderReviewCard()});
  }
  // Synthetic closing item, fixed local time and real local save path (no account).
  await page.clock.setFixedTime(new Date(2026,11,10,8,30));
  await page.evaluate(()=>{
   const item={id:'synthetic-camo-closing',subject:'세법',statement:String.raw`CAMO synthetic question [[frac(a,b)]] \(\beta_i\) <b>literal</b>`,actualJudgment:'O',correctAnswer:'O',oxMode:true,explanation:String.raw`CAMO synthetic explanation \[\frac{1}{2}\] $$x^2$$`,createdAt:'2026-12-01',nextReview:'2026-12-11',reviewHistory:[{date:'2026-12-10',result:'오답',schedule:'v72'}],reviewCount:1,sample:'아니오'};
   v72EnablePlan(item,'2026-12-01');item.nextReview='2026-12-11';
   state.mistakes.unshift(item);
   state.mistakes.push({id:'synthetic-closing-new-only',subject:'세법',statement:'New only must not close',actualJudgment:'O',correctAnswer:'O',oxMode:true,createdAt:'2026-12-10',nextReview:'2026-12-11',reviewHistory:[],sample:'아니오'});
  });
  const closing=page.locator('#camoClosingPanel');
  await page.evaluate(()=>{document.getElementById('reviewFilter').value='due';document.getElementById('reviewSubject').value='';cpaV80ResetReviewSession();renderReviewCard()});
  assert.equal(await closing.isVisible(),false,'closing must not interrupt unfinished daily reviews');
  // Synthetic completed daily quota, not real user records. Future dates prevent due re-entry.
  await page.evaluate(()=>{
   const day=isoToday(),remaining=v125DailyStats().mandatoryRemaining;
   for(let i=0;i<remaining;i++)state.mistakes.push({id:'synthetic-camo-quota-'+i,subject:'세법',statement:'Synthetic completed quota',actualJudgment:'O',correctAnswer:'O',oxMode:true,createdAt:'2026-12-01',nextReview:'2026-12-15',reviewHistory:[{date:day,result:'정답',schedule:'practice-v80'}],sample:'아니오'});
   cpaV80ResetReviewSession();renderReviewCard();
  });
  await visible('#camoClosingPanel');assert.equal(await closing.evaluate(el=>el.open),true);
  assert.equal(await page.locator('#reviewCard').isVisible(),false);
  assert.equal(await page.evaluate(()=>document.getElementById('reviewPractice').contains(document.getElementById('camoClosingPanel'))),true);
  await page.evaluate(()=>{document.getElementById('reviewFilter').value='all';renderReviewCard()});
  assert.equal(await closing.isVisible(),false);
  await page.evaluate(()=>{document.getElementById('reviewFilter').value='due';renderReviewCard()});
  await visible('#camoClosingPanel');
  await bounded('#camoClosingBody');
  await page.waitForFunction(()=>document.getElementById('camoClosingBody')?.textContent.includes('CAMO synthetic question'));
  assert.ok(!(await page.locator('#camoClosingBody').textContent()).includes('CAMO synthetic explanation'));
  await closing.locator('.review-statement math mfrac').waitFor();
  assert.equal(await closing.locator('.review-statement math').count(),2);
  assert.equal(await closing.locator('.review-statement b').count(),0,'HTML-like source must remain text');
  assert.ok((await closing.locator('.review-statement').textContent()).includes('<b>literal</b>'));
  assert.ok(!(await closing.locator('.review-statement').textContent()).includes('[[frac('));
  await page.evaluate(()=>{window.cpaV122MathRefresh();window.cpaV122MathRefresh()});
  await page.waitForFunction(()=>document.querySelectorAll('#camoClosingBody .review-statement math').length===2);
  const before=await page.evaluate(()=>{const m=state.mistakes.find(x=>x.id==='synthetic-camo-closing');return {target:v82Target(),stats:v125DailyStats(),next:m.nextReview,count:m.reviewCount,history:JSON.stringify(m.reviewHistory)}});
  assert.equal(before.target,250);
  await closing.getByRole('button',{name:'O',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('camoClosingBody')?.textContent.includes('CAMO synthetic explanation'));
  await closing.locator('math mfrac').waitFor();
  assert.equal(await closing.locator('math').count(),2);
  assert.equal(await closing.locator('math[display="block"]').count(),2);
  await bounded('#camoClosingBody');
  const after=await page.evaluate(()=>{const m=state.mistakes.find(x=>x.id==='synthetic-camo-closing');return {stats:v125DailyStats(),next:m.nextReview,count:m.reviewCount,history:JSON.stringify(m.reviewHistory),closing:m.camoReviewClosingV1?.[isoToday()],local:JSON.parse(cpaV85DecodeState(localStorage.getItem('cpaPassTrackerLocalV1'))).mistakes.find(x=>x.id===m.id)?.camoReviewClosingV1?.[isoToday()]}});
  assert.deepEqual(after.stats,before.stats);assert.equal(after.next,before.next);assert.equal(after.count,before.count);assert.equal(after.history,before.history);assert.equal(after.closing.first.result,'정답');assert.deepEqual(after.closing,after.local);
  const verdict=closing.locator('.camo-closing-verdict');assert.equal(await verdict.getAttribute('data-result'),'정답');assert.match(await verdict.textContent(),/✓ 정답/);assert.equal(await verdict.getAttribute('role'),'status');
  await closing.scrollIntoViewIfNeeded();
  await page.screenshot({path:'browser-artifacts/'+caseName+'-camo-closing.png',fullPage:false});
  await closing.getByRole('button',{name:'다음 문항',exact:true}).click();
  // Timing is loaded and uses the same app shell in both engines.
  assert.equal(await page.evaluate(()=>typeof window.cpaReviewTimingV1?.prepare),'function');
  await go('daily');
  const details=page.locator('#yptScreenshotImport');
  const yptSummary=details.locator(':scope > summary');
  await visible('#yptScreenshotImport > summary');
  if(!(await details.evaluate(el=>el.open))){
   await yptSummary.evaluate(element=>element.scrollIntoView({block:'center',behavior:'instant'}));
   await yptSummary.click();
  }
  await page.waitForFunction(()=>document.getElementById('yptScreenshotImport').open===true,null,{timeout:5000});
  assert.equal(await details.evaluate(el=>el.open),true,'YPT disclosure must open after actual navigation and click');
  await bounded('#yptImportDate');const read=await bounded('#yptReadImage');
  if(width<=780){
   assert.ok(read.height>=43.5);
   assert.equal(await page.locator('#yptImportDate').evaluate(el=>getComputedStyle(el).fontSize),'16px');
  }
  const save=await bounded('#yptImportSave'),clear=await bounded('#yptImportClear');
  if(width<=360)assert.ok(clear.y>=save.y+save.height-1,'save/reset stack');
  await page.screenshot({path:'browser-artifacts/'+browser.browserType().name()+'-'+width+'-daily.png',fullPage:false});
  await go('analytics');
  // v130.5: default summary with focused categories and research behind one disclosure.
  await visible('#cpaVizOverview');await visible('#cpa130AnalyticsScore');
  assert.equal(await page.locator('#cpa130AdvancedAnalysis').evaluate(el=>el.open),false);
  assert.equal(await page.locator('#analytics > #cpa130AdvancedAnalysis').count(),1);
  assert.equal(await page.locator('#analytics #camoResearchDashboard').count(),1);
  assert.equal(await page.locator('#analytics #cpaDEvidence').count(),1);
  assert.equal(await page.locator('#v76StudyGroup').evaluate(el=>el.open),false);
  for(const [mode,id] of [['scores','v76ScoresGroup'],['study','v76StudyGroup'],['review','v76ReviewGroup'],['practice','v76PracticeGroup']]){
   await page.locator('#cpaV110AnalyticsNav button[data-mode="'+mode+'"]').click();await visible('#'+id);
   assert.equal(await page.locator('#'+id).evaluate(el=>el.open),true);
   assert.equal(await page.locator('#cpaVizOverview').isVisible(),false);
  }
  await page.locator('#cpaV110AnalyticsNav button[data-mode="all"]').click();await visible('#cpaVizOverview');
  await page.waitForFunction(()=>document.getElementById('cpa130AnalyticsScoreBody')?.textContent.includes('510점'));
  await bounded('#cpa130AnalyticsScore');
  await page.screenshot({path:'browser-artifacts/'+caseName+'-analysis-v130.png',fullPage:false});
  await page.locator('#cpaV110AnalyticsNav button[data-mode="advanced"]').click();await visible('#camoResearchDashboard');
  assert.equal(await page.locator('#cpa130AdvancedAnalysis').evaluate(el=>el.open),true);
  if(width===390){
   const camo=page.locator('#camoResearchDashboard');
   if(!(await camo.evaluate(el=>el.open)))await camo.locator('summary').click();
   await camo.getByRole('button',{name:'CAMO 분석 실행',exact:true}).click();
   await page.waitForFunction(()=>document.getElementById('camoResearchResults')?.textContent.includes('오늘 과목별 복습 분포'));
   await bounded('#camoResearchDashboard');
   assert.ok((await camo.textContent()).includes('시험일 기억 개선 참고'));
   const shadowBefore=await page.evaluate(()=>JSON.stringify(state.mistakes));
   await camo.getByRole('button',{name:'Shadow 비교 실행',exact:true}).click();
   assert.ok(!(await page.locator('#camoShadowResults').textContent()).includes('실행할 수 없습니다'));
   assert.equal(await page.evaluate(()=>JSON.stringify(state.mistakes)),shadowBefore);
   await camo.locator('summary').click();
  }
  await bounded('#cpaDEvidence');
  const evidence=page.locator('#cpaDEvidence');
  if(!(await evidence.evaluate(el=>el.open)))await evidence.locator('summary').click();
  await visible('#cpaDEvidenceResults');
  await page.waitForFunction(()=>document.getElementById('cpaDEvidenceResults')?.textContent.includes('510점'));
  await bounded('#cpaDEvidenceResults');
  assert.ok(await page.locator('#cpaDEvidenceResults').getByText('회차별 입력 보완',{exact:true}).isVisible());
  await page.locator('#cpaDEvidenceResults').getByRole('button',{name:'성적 기록 열기',exact:true}).click();
  await active('scores');await bounded('#v61ExamRound');
  // Book-card regression: long and short descriptions, with and without round history.
  if(width<=780)await page.locator('#cpaV107More').click();
  await page.locator('#tabs button[data-tab="books"]').click();await active('books');
  assert.equal(await page.locator('#books #booksTable').count(),0);
  assert.equal(await page.locator('#books #v76BackupGroup').count(),1);
  assert.equal(await page.locator('#v76BackupGroup #cpaV86Health').count(),1);
  const settingsNav=page.locator('#cpaV110SettingsNav');
  for(const mode of ['safety','alerts','display','all'])await bounded('#cpaV110SettingsNav button[data-mode="'+mode+'"]');
  await settingsNav.locator('button[data-mode="safety"]').click();
  await visible('#cpaV86Inspect');await visible('#cpaV86Export');
  assert.equal(await page.locator('#v76AlertsGroup').isVisible(),false);
  await settingsNav.locator('button[data-mode="alerts"]').click();
  await visible('#cpaReviewPushSettings');
  await settingsNav.locator('button[data-mode="display"]').click();
  await visible('#cpaV49DisplaySettings');
  await settingsNav.locator('button[data-mode="all"]').click();
  await visible('#v76BackupGroup');
  await page.screenshot({path:'browser-artifacts/'+caseName+'-settings-v130.png',fullPage:false});
  await go('daily');
  await page.locator('#cpaP3GroupTabs button[data-p3-tab="bookCatalog"]').click();await active('bookCatalog');
  assert.equal(await page.locator('#bookCatalog #booksTable').count(),1);
  assert.equal(await page.locator('#bookCatalog #bookEditor').count(),1);
  await bounded('#bookSubject');await bounded('#bookTitle');
  const originalBooks=await page.evaluate(()=>JSON.stringify(state.books));
  try{
   await page.evaluate(()=>{
    state.books=[
     {subject:'경영학',book:'Short book',round:'1회독 중',progress:'짧은 메모'},
     {subject:'경제학',book:'Long book title with multiple words and a long Korean title 객관식 경제학',round:'3회독 진행 중',progress:'긴 메모 '.repeat(24),roundHistory:[{date:'2026-12-01',round:2}]},
     {subject:'재무관리',book:'Third book',round:'4회독 중',progress:'취약 유형 복습'},
     {subject:'세법',book:'Fourth book',round:'5회독 완료',roundHistory:[{date:'2026-12-02',round:5}]}
    ];renderBooks();
   });
   await visible('#booksTable .cpa-book-item:nth-child(1)');
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))});
   const geometry=await page.evaluate(()=>{
    const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,right:r.right}};
    return [...document.querySelectorAll('#booksTable .cpa-book-item')].map(el=>{
     const [a,b]=el.querySelectorAll('.cpa-v20-book-actions button'),round=el.querySelector('.cpa-book-round'),progress=el.querySelector('.cpa-book-progress');
     return {card:rect(el),badge:rect(el.querySelector('.cpa-book-subject')),a:rect(a),b:rect(b),roundFont:getComputedStyle(round).fontSize,roundWeight:getComputedStyle(round).fontWeight,progressFont:progress?getComputedStyle(progress).fontSize:null,history:!!el.querySelector('.cpa-v20-round-history'),indices:[a.dataset.roundIndex,b.dataset.bookIndex]};
    });
   });
   assert.equal(geometry.length,4);
   for(const [i,g] of geometry.entries()){
    assert.ok(g.card.x>=-1&&g.card.right<=width+1,'book horizontal bounds');
    assert.ok(Math.abs(g.a.y-g.b.y)<=1,'book actions must stay in one row');
    assert.ok(Math.abs(g.a.w-g.b.w)<=1&&Math.abs(g.a.h-g.b.h)<=1,'book buttons equal');
    assert.ok(g.a.h>=43.5&&g.b.h>=43.5,'book touch targets');
    assert.ok(g.a.x>=g.card.x&&g.b.right<=g.card.right+1&&g.a.bottom<=g.card.bottom+1,'book actions within card');
    assert.ok(Math.abs((g.card.bottom-g.a.bottom)-(geometry[0].card.bottom-geometry[0].a.bottom))<=1,'book actions bottom alignment');
    assert.equal(g.roundFont,geometry[0].roundFont);assert.equal(g.roundWeight,geometry[0].roundWeight);
    assert.deepEqual(g.indices,[String(i),String(i)]);
   }
   assert.equal(geometry[0].progressFont,geometry[1].progressFont);
   assert.equal(geometry[0].history,false);assert.equal(geometry[1].history,true);
   if(width>900){
    for(const g of geometry)assert.ok(Math.abs(g.card.h-geometry[0].card.h)<=1,'desktop cards equal height');
    for(const [a,b] of [[geometry[0],geometry[1]],[geometry[2],geometry[3]]]){
     assert.ok(Math.abs(a.card.y-b.card.y)<=1&&Math.abs(a.badge.y-b.badge.y)<=1&&Math.abs(a.a.y-b.a.y)<=1,'desktop row alignment');
    }
   }else{
    for(let i=1;i<geometry.length;i++)assert.ok(geometry[i].card.y>=geometry[i-1].card.bottom-1,'single column cards must not overlap');
   }
   await page.locator('#booksTable .cpa-book-item').first().scrollIntoViewIfNeeded();
   await page.screenshot({path:'browser-artifacts/'+caseName+'-book-cards.png',fullPage:false});
  }finally{
   await page.evaluate(raw=>{state.books=JSON.parse(raw);renderBooks()},originalBooks);
  }
  await page.evaluate(()=>window.cpaV62OpenDestination('books:bookEditor'));await active('bookCatalog');await visible('#bookEditor');
  const cumulativeTab=page.locator('#cpaP3GroupTabs button[data-p3-tab="yptTotal"]');
  await cumulativeTab.evaluate(button=>button.scrollIntoView({block:'center'}));
  await cumulativeTab.click();await active('yptTotal');
  await bounded('#cumulativeWeekTab');await bounded('#cumulativeMonthTab');
  for(const id of ['yptTotalDate','yptImportText']){
   const target=page.locator('#'+id),panel=target.locator('xpath=ancestor::details[1]');
   assert.equal(await panel.evaluate(el=>el.open),false);
   const summary=panel.locator('summary');
   await summary.evaluate(element=>element.scrollIntoView({block:'center'}));
   await summary.click();await bounded('#'+id);
   await summary.evaluate(element=>element.scrollIntoView({block:'center'}));
   await summary.click();
  }
  await go('dashboard');await bounded('#totalStudyTime');
  await page.screenshot({path:'browser-artifacts/'+browser.browserType().name()+'-'+width+'-home.png',fullPage:false});
  console.log('PASS '+browser.browserType().name()+' '+width+'x'+height);
 }catch(error){
  // Capture the isolated synthetic page even when the first assertion fails.
  const diagnostic=await page.evaluate(()=>{
   const selectors=['#tabs','#cpaV107More','#cpaV107CloseMenu','#cpaV107Scrim','.mobile-quick-nav.cpa-v107-mobile-dock'];
   return {bodyClass:document.body.className,viewport:{width:innerWidth,height:innerHeight},mobileMedia:matchMedia('(max-width:780px)').matches,reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches,activeElement:document.activeElement?.id,els:Object.fromEntries(selectors.map(selector=>{const el=document.querySelector(selector);if(!el)return [selector,null];const style=getComputedStyle(el),r=el.getBoundingClientRect();return [selector,{display:style.display,visibility:style.visibility,opacity:style.opacity,pointerEvents:style.pointerEvents,rect:{x:r.x,y:r.y,width:r.width,height:r.height},expanded:el.getAttribute('aria-expanded'),hidden:el.getAttribute('aria-hidden'),inert:el.inert}]}))};
  }).catch(e=>({diagnosticError:String(e)}));
  fs.writeFileSync('browser-artifacts/'+caseName+'-failure.json',JSON.stringify({error:String(error),pageErrors,diagnostic},null,2));
  console.error('FAIL '+caseName,JSON.stringify(diagnostic),pageErrors);
  await page.screenshot({path:'browser-artifacts/'+caseName+'-failure.png',fullPage:false,timeout:5000}).catch(e=>console.error('Failure screenshot:',String(e)));
  throw error;
 }finally{await context.close()}
}
(async()=>{
 fs.mkdirSync('browser-artifacts',{recursive:true});
 const failures=[];
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch({headless:true});
  try{for(const [w,h] of [[320,640],[390,844],[430,932],[1024,768],[1440,900]]){
   try{await check(browser,w,h)}catch(error){failures.push(engine.name()+' '+w+'x'+h+': '+String(error))}
  }}
  finally{await browser.close()}
 }
 await require('./review-coverage-browser.cjs')();
 assert.equal(failures.length,0,failures.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1});
