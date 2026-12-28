'use strict';
// Real Chromium Service Worker on an isolated local /CPA/ scope with synthetic records.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=process.cwd(),prefix='/CPA/';
const worker=fs.readFileSync('sw.js','utf8');
const version=JSON.parse(fs.readFileSync('version.json','utf8')).version;
const cacheName=worker.match(/const CACHE_NAME = '([^']+)'/)[1];
const required=['index.html','assets/review-coverage.js','assets/practice208.css','assets/practice208.js','assets/practice208-ui.js','assets/final-note.css','assets/final-note.js','assets/final-note-ui.js','assets/v126-core.css','assets/v126-core.js','assets/v127-shadow.css','assets/v127-shadow.js','assets/v128-app.css','assets/v128-app.js','assets/v1287-analytics.css','assets/v1287-analytics.js','assets/v1289-evidence-core.js','assets/camo-v1.js','assets/v2012-topics.js','assets/v2043-similar.js','assets/camo-research-statistics.js','assets/v2013-allocator.js','assets/v2013-allocator-ui.js','assets/v2014-prediction.js','assets/v2014-prediction-ui.js','assets/v2015-strategy.js','assets/v2015-study.js','assets/v2015-strategy-ui.js'];
const priorDir=process.env.CPA_PWA_PRIOR_DIR;
const priorVersion='v201.1.0';
const priorWorker=priorDir&&fs.readFileSync(path.join(priorDir,'sw.js'),'utf8');
if(priorDir)assert.equal(JSON.parse(fs.readFileSync(path.join(priorDir,'version.json'),'utf8')).version,priorVersion);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const csp="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'none'; object-src 'none'";
const oldName='cpa-pass-tracker-test-old';
const oldWorker="self.addEventListener('install',e=>e.waitUntil((async()=>{await caches.open('"+oldName+"');await self.skipWaiting()})()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));";
let failShell=false,queryShell=false,versionRequests=0,failTransport=false,transportFailures=0,failAsset='',assetFailures=0;
let servePrior=false,priorFile='';
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 // Browser offline emulation can leave worker-originated requests online. Fail at the origin instead.
 if(failTransport){transportFailures++;req.socket.destroy();return}
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',csp);
 if(u.pathname===prefix+'__probe.html'){res.setHeader('Content-Type',mime['.html']);return res.end('<!doctype html><title>Isolated PWA probe</title>')}
 if(u.pathname===prefix+'sw.js'){
  res.setHeader('Content-Type',mime['.js']);
  const tracker=u.searchParams.get('tracker');
  if(tracker==='synthetic-old')return res.end(oldWorker);
  if(priorWorker&&tracker===priorVersion)return res.end(priorWorker);
  return res.end(worker);
 }
 if(u.pathname===prefix+'version.json')versionRequests++;
 if(!u.pathname.startsWith(prefix)){res.statusCode=404;return res.end('outside scope')}
 const file=u.pathname.slice(prefix.length)||'index.html';
 if(file===failAsset){assetFailures++;res.statusCode=503;return res.end('synthetic asset outage')}
 if(file==='index.html'&&failShell){res.statusCode=503;return res.end('synthetic outage')}
 if(file==='index.html'&&u.searchParams.has('synthetic_callback')&&queryShell){res.setHeader('Content-Type',mime['.html']);return res.end('<!doctype html><title>synthetic callback</title>')}
 if(!/^[a-zA-Z0-9_./-]+$/.test(file)||file.split('/').includes('..')){res.statusCode=400;return res.end()}
 const full=path.join(servePrior||file===priorFile?priorDir:root,file);
 if(!fs.existsSync(full)||!fs.statSync(full).isFile()){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(full).pipe(res);
});
async function register(page,build=version){
 await page.evaluate(async build=>{await navigator.serviceWorker.register('./sw.js?tracker='+encodeURIComponent(build),{scope:'./'});await navigator.serviceWorker.ready},build);
 await page.waitForFunction(build=>navigator.serviceWorker.controller?.state==='activated'&&new URL(navigator.serviceWorker.controller.scriptURL).searchParams.get('tracker')===build,build,{timeout:15000});
}
async function cacheSnapshot(page){return page.evaluate(async name=>{
 const keys=await caches.keys();const cache=keys.includes(name)?await caches.open(name):null;
 return {keys,urls:cache?(await cache.keys()).map(r=>new URL(r.url).pathname):[],controller:navigator.serviceWorker.controller?.scriptURL||null};
},cacheName)}
async function assertComplete(page,label){
 const snap=await cacheSnapshot(page);
 const missing=required.filter(file=>!snap.urls.includes(prefix+file));
 assert.deepEqual(missing,[],label+' '+JSON.stringify(snap));
 return snap;
}
// The app registers version-qualified script URLs. Keep the synthetic prior
// script immutable at its own URL instead of changing one URL behind the browser.
async function transition(page){
 const state=await page.evaluate(async version=>{
  const old=await navigator.serviceWorker.getRegistration();
  const target=new URL('./sw.js?tracker='+encodeURIComponent(version),location.href).href;
  return new Promise((resolve,reject)=>{
   let settled=false;
   const timer=setTimeout(()=>finish(new Error('candidate terminal timeout '+target)),20000);
   function finish(err,value){if(settled)return;settled=true;clearTimeout(timer);old.removeEventListener('updatefound',inspect);err?reject(err):resolve(value)}
   function observe(w){
    if(!w||w.scriptURL!==target)return;
    const check=()=>{if(['redundant','activated'].includes(w.state))finish(null,w.state)};
    w.addEventListener('statechange',check);check();
   }
   function inspect(){observe(old.installing);observe(old.waiting);observe(old.active)}
   old.addEventListener('updatefound',inspect);
   navigator.serviceWorker.register(target,{scope:'./'}).then(reg=>{observe(reg.installing);observe(reg.waiting);observe(reg.active)},err=>finish(err));
  });
 },version);
 if(state==='activated')await page.waitForFunction(version=>navigator.serviceWorker.controller?.state==='activated'&&new URL(navigator.serviceWorker.controller.scriptURL).searchParams.get('tracker')===version,version,{timeout:15000});
 return state;
}
async function checkForecast(browser,base){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:720}});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'index.html');
  const before=await page.evaluate(()=>{
   const today=new Date();
   state.scores=Array.from({length:9},(_,i)=>{
    const d=new Date(today);d.setDate(d.getDate()+i-8);
    const date=[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
    return {date,subject:'경영학',kind:'기출',examRound:'r'+i,max:80,score:40+4*i};
   });
   state.examTargets={경영학:70};
   return JSON.stringify([state.scores,state.examTargets]);
  });
  await page.locator('#tabs button[data-tab="analytics"]').evaluate(button=>button.click());
  await page.locator('#cpaV110AnalyticsNav button[data-mode="scores"]').click();
  await page.locator('#v76ScoreDetail').evaluate(el=>{el.open=true});
  await page.locator('#cpaOpenEvidence').click({timeout:5000});
  const panel=page.locator('#cpaDEvidenceResults');
  await panel.getByText('M1 예상 66.0 / 80점',{exact:true}).waitFor({timeout:5000});
  assert.match(await panel.textContent(),/4.0점 부족 · 과거 평균 절대오차 10.0점 \(12.5%p\)/);
  await panel.getByText('M0·M1·M2 오차 비교',{exact:true}).click();
  assert.ok(await panel.getByText('RMSE 12.5%p · 10.0점',{exact:true}).isVisible());
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.equal(await page.evaluate(()=>JSON.stringify([state.scores,state.examTargets])),before);
  assert.deepEqual(errors,[]);
  console.log('PASS D forecast navigation, goals, units and immutable inputs at 320px');
 }finally{await context.close()}
}
async function checkTopics(browser,base){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:320,height:720}});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'index.html');
  await page.locator('#tabs button[data-tab="analytics"]').evaluate(button=>button.click());
  await page.locator('#cpaV110AnalyticsNav button[data-mode="review"]').click();
  const before=await page.evaluate(()=>{
   const history=['오답','헷갈림','오답','정답','정답'].map((result,i)=>{
    const d=new Date();d.setDate(d.getDate()+i-4);
    return {date:window.CPA_CAMO.localDay(d),result,schedule:'v72'};
   });
   state.mistakes=[1,2,3].map(id=>({id,subject:'세법',chapter:'공제',createdAt:history[0].date,reviewHistory:history}));
   // The app initializes legacy OX and scheduling fields on the first render.
   // Complete that step before comparing the full records across topic analysis.
   renderAll();
   const baseline=JSON.stringify(state.mistakes);
   renderAll();
   if(JSON.stringify(state.mistakes)!==baseline)throw Error('Unstable synthetic review baseline');
   return baseline;
  });
  for(const id of ['v76ReviewDetail','cpaV63ReviewMore']){
   const more=page.locator('#'+id);
   if(!await more.evaluate(el=>el.open))await more.locator(':scope > summary').click({timeout:5000});
  }
  await page.locator('#cpaTopicDetail > summary').click({timeout:5000});
  const out=page.locator('#cpaTopicResults');
  await out.locator('summary').click({timeout:5000});
  assert.match(await out.textContent(),/지속 취약 .*66\.7% · 해당 \/ 해당 \/ 미달/);
  assert.ok(await out.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.equal(await page.evaluate(()=>JSON.stringify(state.mistakes)),before);
  assert.deepEqual(errors,[]);
  console.log('PASS regular topic transitions and sensitivity at 320px');
 }finally{await context.close()}
}
async function checkAllocator(browser,base){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 const storageKey='cpaPassTrackerLocalV1';
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'index.html');
  await page.waitForSelector('body.cpa-v128-app');
  const rawBefore=await page.evaluate(k=>localStorage.getItem(k),storageKey);
  const stateBefore=await page.evaluate(()=>JSON.stringify(state));
  await page.locator('#tabs button[data-tab="analytics"]').evaluate(b=>b.click());
  for(const id of ['cpa130AdvancedAnalysis','cpaV2013Allocator']){
   const det=page.locator('#'+id);
   if(!await det.evaluate(el=>el.open))await det.locator(':scope > summary').click({timeout:5000});
  }
  const out=page.locator('#cpaV2013Results');
  await page.waitForFunction(()=>document.getElementById('cpaV2013Results')?.textContent.includes('제약 근거'));
  const text=await out.textContent();
  assert.match(text,/현재 주간 계획/);
  assert.match(text,/제약 근거/);
  assert.match(text,/보류:/);
  assert.ok(await out.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),rawBefore,'allocator UI must not write localStorage');
  assert.equal(await page.evaluate(()=>JSON.stringify(state)),stateBefore,'allocator UI must not mutate global state');
  assert.deepEqual(errors,[]);
  console.log('PASS V201.3 allocator panel rendering, hold reasons, and full state immutability');
  const panel=page.locator('#cpaV2014Prediction');
  assert.ok(await panel.evaluate(el=>!!el.closest('#cpa130AdvancedAnalysis')));
  await panel.locator(':scope > summary').click({timeout:5000});
  await page.waitForFunction(()=>document.getElementById('cpaV2014Results')?.textContent.includes('6개 모델 공통 검증'),null,{timeout:5000});
  await page.selectOption('#cpaV2014Subject',{label:'세법개론'});
  await page.selectOption('#cpaV2014Kind',{label:'모의고사'});
  await page.click('#cpaV2014Refresh');
  const report=page.locator('#cpaV2014Results');
  assert.match(await report.textContent(),/세법개론 모의고사.*예측 보류/);
  assert.ok(await report.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),rawBefore);
  assert.equal(await page.evaluate(()=>JSON.stringify(state)),stateBefore);
  assert.deepEqual(errors,[]);
  console.log('PASS V201.4 prediction panel, selectors, hold and immutability at 390px');
  const synthetic=await page.evaluate(()=>{
   const day=n=>new Date(Date.parse(dateISO()+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
   state.logs=Array.from({length:64},(_,i)=>({date:day(i+1),subject:'세법',minutes:30+i%5}));
   state.scores=Array.from({length:36},(_,i)=>({date:day(i+1),subject:'세법개론',kind:'모의고사',score:60,max:100,examRound:'E'+i}));
   return JSON.stringify(state);
  });
  await page.click('#cpaV2014Refresh');
  assert.match(await report.textContent(),/M360.00.*동일 시험 20회.*미충족/);
  await report.locator('details > summary').first().click({timeout:5000});
  assert.ok(await report.getByText('28일 시간',{exact:true}).isVisible());
  assert.ok(await report.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.equal(await page.evaluate(()=>JSON.stringify(state)),synthetic);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),rawBefore);
  assert.deepEqual(errors,[]);
  console.log('PASS V201.4 score, 20 paired folds and sensitivity with isolated synthetic data');
 }finally{await context.close()}
}
async function checkMixedAnalysis(browser,base){
 for(const file of ['index.html','assets/v1289-evidence-core.js']){
  const context=await browser.newContext({serviceWorkers:'block'});
  try{
   priorFile=file;
   const page=await context.newPage(),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(base+'index.html');
   await page.locator('#tabs button[data-tab="analytics"]').evaluate(button=>button.click());
   await page.evaluate(()=>{document.getElementById('cpaV1241Science').open=true;window.cpaV1241Render()});
   const status=await page.locator('#cpaV1241ScienceAsOf').textContent();
   assert.match(status,/저장 없이 계산/);
   assert.equal(await page.evaluate(()=>window.CPA_D_EVIDENCE.analyze({},'2026-12-09').valid),0);
   assert.deepEqual(errors,[]);
   console.log('PASS mixed analysis with previous',file);
  }finally{priorFile='';await context.close()}
 }
}
async function checkReleaseUpgrade(browser,base){
 const context=await browser.newContext({serviceWorkers:'allow'});
 const marker='synthetic offline upgrade';
 const storageKey='cpaPassTrackerLocalV1';
 try{
  servePrior=true;
  let page=await context.newPage();
  const assertBuild=async build=>{
   await page.waitForSelector('body.cpa-v128-app');
   assert.equal(await page.locator('meta[name=cpa-tracker-version]').getAttribute('content'),build);
  };
  const raw=()=>page.evaluate(key=>localStorage.getItem(key),storageKey);
  await page.goto(base+'__probe.html');
  await register(page,priorVersion);
  failTransport=true;
  await page.goto(base+'index.html');
  await assertBuild(priorVersion);
  await page.locator('#tabs button[data-tab="daily"]').evaluate(button=>button.click());
  await page.locator('#logMinutes').fill('27');
  await page.locator('#logMemo').fill(marker);
  await page.locator('#addLog').click();
  const before=await raw();
  assert.ok(before,'prior release saved the offline edit');
  const findLog=()=>page.evaluate(({marker,storageKey})=>{
   const decoded=JSON.parse(cpaV85DecodeState(localStorage.getItem(storageKey)));
   return decoded.logs.find(log=>log.memo===marker);
  },{marker,storageKey});
  const log=await findLog();
  assert.equal(log.minutes,27);
  assert.ok(log.id);
  failTransport=false;
  servePrior=false;
  assert.equal(await transition(page),'activated');
  const snapshot=await assertComplete(page,'upgrade from '+priorVersion);
  const priorCache=priorWorker.match(/const CACHE_NAME = '([^']+)'/)[1];
  assert.ok(!snapshot.keys.includes(priorCache));
  failTransport=true;
  await page.close();
  page=await context.newPage();
  await page.goto(base+'index.html');
  await assertBuild(version);
  await page.evaluate(()=>{document.getElementById('cpaTopicDetail').open=true});
  await page.waitForFunction(()=>document.getElementById('cpaTopicResults').textContent.includes('문항별 동일 가중'));
  assert.ok(await page.evaluate(()=>window.cpaV1241Render()?.today));
  assert.deepEqual(await findLog(),log);
  assert.equal(await raw(),before);
  failTransport=false;
  assert.equal(await page.evaluate(async()=> (await (await fetch('./version.json')).json()).version),version);
  assert.equal(await raw(),before);
  console.log('PASS',priorVersion,'offline edit survives upgrade, offline reopen and reconnect');
 }finally{servePrior=false;failTransport=false;await context.close()}
}
async function checkStrategy(browser,base){
 for(const [width,colorScheme] of [[320,'light'],[390,'dark'],[1366,'light'],[1280,'dark']]){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900},colorScheme});
  try{
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'index.html');
   await page.waitForSelector('body.cpa-v128-app');
   const snapshot=()=>page.evaluate(()=>JSON.stringify([state,...['cpaPassTrackerLocalV1','cpa_timer_results_v1','cpa_timer_deleted_v1'].map(k=>localStorage.getItem(k))]));
   await page.evaluate(()=>{
    const day=n=>new Date(Date.parse(dateISO()+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
    Object.assign(state,{scores:[],logs:[],yptDaily:[],yptMonthly:{'2026-01':3600},yptExactMonths:[],yptWeeklyArchive:[['2026-02-02',7200]],mistakes:[],examTargets:{}});
    for(const s of examSubjects){
     state.examTargets[s]=examMax[s]*.8;
     for(let j=0;j<10;j++)state.scores.push({subject:s,date:day(j+1),kind:'기출',examRound:'S'+j,max:examMax[s],score:examMax[s]*(.5+j/50)});
    }
    for(let j=0;j<28;j++)state.logs.push({date:day(j),minutes:60,subject:'세법'});
    localStorage.setItem('cpa_timer_results_v1',JSON.stringify([{id:'fixture',kind:'exam',subject:'1교시 (경영학 / 경제원론)',plannedSeconds:7200,elapsedSeconds:6100,solved:40,correct:32,createdAt:new Date().toISOString()}]));
   });
   const before=await snapshot();
   await page.locator('#tabs [data-tab="analytics"]').first().evaluate(b=>b.click());
   await page.waitForFunction(()=>document.querySelector('#stReport')?.textContent.length>0,null,{timeout:5000});
   const report=page.locator('#stReport');
   assert.match(await report.textContent(),/완전한 회차 10회/);
   assert.equal(await page.locator('html').getAttribute('data-cpa-theme'),colorScheme);
   await report.getByRole('button',{name:'주간',exact:true}).click();
   await report.locator('details').evaluateAll(nodes=>nodes.forEach(d=>d.open=true));
   assert.match(await report.textContent(),/100분 기준 1회/);
   const overflow=()=>page.evaluate(()=>[...document.querySelectorAll('#cpaStrategy, #stReport, #cpaV110AnalyticsNav, #stReport .st-block')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className));
   assert.deepEqual(await overflow(),[]);
   await page.selectOption('#stKind',{label:'모의고사'});
   assert.match(await report.textContent(),/완전한 회차 0회/);
   await page.locator('#cpaV110AnalyticsNav [data-mode="subjects"]').click();
   await page.waitForFunction(()=>document.querySelector('#stReport').dataset.view==='false',null,{timeout:5000});
   assert.deepEqual(await overflow(),[]);
   assert.equal(await snapshot(),before);
   const labels=await page.evaluate(()=>[...document.querySelectorAll('body :is(h1,h2,h3,h4,summary,button,label,legend,option,th,.dash-section-kicker)')]
    .filter(e=>/(?:^|[\s(·])v\d{2,3}(?:\.\d+)*(?=[\s)·]|$)/i.test(e.textContent)).map(e=>e.textContent.trim().slice(0,90)));
   assert.deepEqual(labels,[]);
   assert.deepEqual(errors,[]);
   console.log('PASS integrated analysis, visible labels and immutable state',width,colorScheme);
  }finally{await context.close()}
 }
}
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+prefix;
 const browser=await chromium.launch({headless:true});
 try{
  const ctx=await browser.newContext({serviceWorkers:'allow'});
  try{
   const page=await ctx.newPage();await page.goto(base+'__probe.html');
   await page.evaluate(async()=>{await caches.open('unrelated-test-cache')});
   await register(page);
   const snap=await assertComplete(page,'initial install');
   assert.ok(snap.keys.includes('unrelated-test-cache'));
   assert.ok(!snap.urls.includes(prefix+'version.json'));
   console.log('PASS install: real worker controls scope and precaches the app shell and required assets');
   const before=versionRequests;
   const online=await page.evaluate(async()=>{const a=await fetch('./version.json');const b=await fetch('./version.json');return [(await a.json()).version,(await b.json()).version]});
   assert.deepEqual(online,[version,version]);assert.equal(versionRequests-before,2);
   console.log('PASS version descriptor always fetched from network');
   queryShell=true;
   const callback=await ctx.newPage();await callback.goto(base+'index.html?synthetic_callback=1');assert.equal(await callback.title(),'synthetic callback');await callback.close();
   const cached=await page.evaluate(async name=>{const c=await caches.open(name);return (await c.match('./index.html')).text()},cacheName);
   assert.ok(cached.includes('cpa-tracker-version'));assert.ok(!cached.includes('<title>synthetic callback</title>'));queryShell=false;
   console.log('PASS callback query never overwrites public shell');
   failShell=true;
   const outage=await ctx.newPage();const nav=await outage.goto(base+'index.html',{waitUntil:'domcontentloaded'});assert.equal(nav.status(),200);
   assert.equal(await outage.locator('meta[name=cpa-tracker-version]').getAttribute('content'),version);await outage.close();failShell=false;
   console.log('PASS HTTP 503 navigation uses cached shell');
   const offline=await ctx.newPage();await offline.goto(base+'__probe.html');
   await offline.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:15000});
   const failuresBefore=transportFailures;
   failTransport=true;
   const directOffline=await page.evaluate(async()=>{try{await fetch('./__probe.html',{cache:'no-store'});return false}catch{return true}});
   assert.equal(directOffline,true,'origin transport failure control');
   const versionOffline=await page.evaluate(async()=>{try{await fetch('./version.json');return false}catch{return true}});
   assert.equal(versionOffline,true);
   await offline.goto(base+'index.html',{waitUntil:'domcontentloaded'});
   await offline.waitForSelector('body.cpa-v128-app',{timeout:15000});
   assert.equal(await offline.locator('meta[name=cpa-tracker-version]').getAttribute('content'),version);
   const css=await offline.evaluate(async()=>{const r=await fetch('./assets/v128-app.css');return r.ok&&(await r.text()).length>0});assert.equal(css,true);
   await offline.locator('#tabs [data-tab="analytics"]').first().evaluate(b=>b.click());
   await offline.waitForSelector('#stReport .st-kpis',{timeout:5000});
   assert.ok(transportFailures>failuresBefore,'origin observed failed requests');
   failTransport=false;
   const resumed=await page.evaluate(async()=> (await (await fetch('./version.json')).json()).version);assert.equal(resumed,version);
   console.log('PASS offline shell and UI asset load; offline version failure; online recovery');
   await offline.close();
   // Simulate a same-build registration URL change while a required asset is unavailable.
   failAsset='assets/v128-app.js';
   await page.evaluate(async version=>{await navigator.serviceWorker.register('./sw.js?tracker='+encodeURIComponent(version)+'&repeat=1',{scope:'./'})},version);
   await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.includes('repeat=1'),null,{timeout:20000});
   await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:15000});
   await assertComplete(page,'same-build cache');
   failAsset='';
   console.log('PASS same-build registration preserves complete active cache');
  }finally{failTransport=false;failAsset='';await ctx.close()}
  const upgrade=await browser.newContext({serviceWorkers:'allow'});
  try{
   const page=await upgrade.newPage();await page.goto(base+'__probe.html');
   await register(page,'synthetic-old');await page.evaluate(async()=>{await caches.open('unrelated-test-cache')});
   assert.ok((await page.evaluate(()=>caches.keys())).includes(oldName));
   assert.equal(await transition(page),'activated');
   const snap=await assertComplete(page,'upgrade after actual activation');assert.ok(snap.keys.includes('unrelated-test-cache'));assert.ok(!snap.keys.includes(oldName));
   console.log('PASS synthetic previous worker upgrades; obsolete app cache removed and unrelated cache retained');
  }finally{await upgrade.close()}
  // Negative install scenario: a failed shell must not evict the prior cache.
  const failed=await browser.newContext({serviceWorkers:'allow'});
  try{
   const page=await failed.newPage();await page.goto(base+'__probe.html');await register(page,'synthetic-old');
   await page.evaluate(async oldName=>{const c=await caches.open(oldName);await c.put('./index.html',new Response('old synthetic shell'))},oldName);
   failShell=true;
   const state=await transition(page);
   assert.equal(state,'redundant','failed shell install must reject');
   const oldBody=await page.evaluate(async oldName=>{const c=await caches.open(oldName);const r=await c.match('./index.html');return r?await r.text():null},oldName);
   assert.equal(oldBody,'old synthetic shell');assert.equal(await page.evaluate(()=>new URL(navigator.serviceWorker.controller.scriptURL).searchParams.get('tracker')),'synthetic-old');
   console.log('PASS shell install failure: previous cache and controller retained');
  }finally{failShell=false;await failed.close()}
  // Required asset failure must reject the candidate; retry after network recovery.
  const partial=await browser.newContext({serviceWorkers:'allow'});
  try{
   const page=await partial.newPage();await page.goto(base+'__probe.html');await register(page,'synthetic-old');
   await page.evaluate(async oldName=>{const c=await caches.open(oldName);await c.put('./index.html',new Response('old synthetic shell'))},oldName);
   failAsset='assets/v128-app.js';const before=assetFailures;
   const state=await transition(page);
   assert.ok(assetFailures>before,'asset failure was actually injected');
   const result=await page.evaluate(async ([oldName,cacheName])=>{
    const keys=await caches.keys();const c=keys.includes(cacheName)?await caches.open(cacheName):null;
    return {oldRetained:keys.includes(oldName),assetPresent:!!(c&&await c.match('./assets/v128-app.js'))};
   },[oldName,cacheName]);
   assert.equal(state,'redundant','incomplete required asset install must reject');
   assert.equal(result.oldRetained,true,'previous cache must survive');
   assert.equal(result.assetPresent,false);
   assert.equal(await page.evaluate(async name=>(await caches.keys()).includes(name),cacheName),false,'failed candidate cache removed');
   const oldBody=await page.evaluate(async name=>{const c=await caches.open(name);return (await c.match('./index.html')).text()},oldName);
   assert.equal(oldBody,'old synthetic shell');
   console.log('PASS required asset failure rejects update and preserves previous cache');
   failAsset='';
   assert.equal(await transition(page),'activated');
   const recovered=await assertComplete(page,'retry after actual activation');assert.ok(!recovered.keys.includes(oldName));
   console.log('PASS failed update retries and completes after origin recovery');
  }finally{failAsset='';await partial.close()}
  await checkForecast(browser,base);
  await checkTopics(browser,base);
  await checkAllocator(browser,base);
  await checkStrategy(browser,base);
  if(priorDir){await checkReleaseUpgrade(browser,base);await checkMixedAnalysis(browser,base)}
 }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close()});
