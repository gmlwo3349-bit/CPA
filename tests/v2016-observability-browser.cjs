'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'), baseline=process.env.CPA_OBS_BASELINE;
const version=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8')).version;
if(!baseline)throw Error('CPA_OBS_BASELINE must point at pinned V201.5 source');
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),parts=url.pathname.split('/'),variant=parts[1],dir=variant==='before'?baseline:variant==='after'?root:null;
 if(!dir){res.writeHead(404).end();return;}
 const target=path.resolve(dir,parts.slice(2).join('/')||'index.html');
 if(!target.startsWith(path.resolve(dir)+path.sep)){res.writeHead(404).end();return;}
 const s=fs.createReadStream(target);s.on('error',()=>res.writeHead(404).end());s.on('open',()=>{res.setHeader('Content-Type',mime[path.extname(target)]||'application/octet-stream');s.pipe(res);});
});
const now='2026-12-16T01:00:00Z',day='2026-12-16';
async function run(browser,variant,width,options={}){
 const base='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500,timezoneId:'Asia/Seoul',serviceWorkers:'block'});
 const ctx=page.context(),errors=[],scope='reviewObservability';
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.clock.install({time:new Date(now)});
  await page.goto(base+'/'+variant+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('body.cpa-v128-app');
  if(options.failure&&variant==='after')await page.evaluate(()=>{
   window.cpaReviewObs=new Proxy({}, {get(){return ()=>{throw new Error('observability disabled test');};}});
  });
  const initial=await page.evaluate(d=>{
    const make=(i,done)=>({id:'fixture-'+i,subject:'세법',subsubject:'테스트',statement:'검증용 문항 '+i,explanation:'합성 테스트 해설',why:'회귀 시험 근거',
      oxMode:true,actualJudgment:'O',correctAnswer:'O',importance:i===249?'상':'중',status:'집중 복습',sample:'아니오',createdAt:'2026-12-01',
      camoRegisteredAt:'2026-11-30T16:00:00Z',nextReview:done?'2026-12-17':d,reviewCount:done?1:0,
      lastResult:done?'정답':'',lastReview:done?d:'',memoryPlan:{kind:'spaced5-v72',anchorDate:'2026-12-01',activatedAt:'2026-12-01',active:true,target:5,recovery:false,originalNextReview:'2026-12-02'},
      reviewHistory:done?[{date:d,schedule:'v72',result:'정답'}]:[]});
    state.mistakes=Array.from({length:250},(_,i)=>make(i,i<249));
    cpaV80ResetReviewSession();
    document.querySelector('#tabs button[data-tab="mistakes"]').click();
    document.getElementById('reviewFilter').value='due';
    document.getElementById('reviewSubject').value='';
    renderReviewCard();
    const q=v82DueQueue();
    return {done:v125DailyStats().mandatoryDone,queue:q.queue.map(m=>m.id),next:state.mistakes[249].nextReview};
  },day);
  assert.deepEqual(initial,{done:249,queue:['fixture-249'],next:day});
  await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'center',behavior:'instant'}),'#reviewCard .review-statement');
  await page.waitForTimeout(700);
  await page.locator('#v73OXReview [data-v73-review-ox="X"][data-v73-confidence="high"]').click();
  await page.waitForTimeout(600);
  await page.locator('#resultWrong').click();
  await page.locator('#camoClosingPanel .review-statement').waitFor({timeout:5000});
  await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'center',behavior:'instant'}),'#camoClosingPanel .review-statement');
  await page.waitForTimeout(650);
  await page.locator('#camoClosingPanel button').filter({hasText:/^X$/}).click();
  await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'center',behavior:'instant'}),'#camoClosingPanel .camo-closing-verdict');
  await page.waitForTimeout(600);
  await page.locator('#camoClosingPanel').getByRole('button',{name:'다음 문항',exact:true}).click();
  await page.clock.fastForward(601000);
  await page.evaluate(()=>window.cpaClosingSync());
  await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'center',behavior:'instant'}),'#camoClosingPanel .review-statement');
  await page.waitForTimeout(650);
  await page.locator('#camoClosingPanel').getByRole('button',{name:'O',exact:true}).click();
  await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'center',behavior:'instant'}),'#camoClosingPanel .camo-closing-verdict');
  await page.waitForTimeout(600);
  await page.locator('#camoClosingPanel').getByRole('button',{name:'다음 문항',exact:true}).click();
  const verified=await page.evaluate(d=>{
   const m=state.mistakes.find(x=>x.id==='fixture-249'),success=v125DailyStats();
   const raw=JSON.parse(cpaV85ReadState()).mistakes.find(x=>x.id===m.id);
   const a=m.camoReviewClosingV1[d];
   const stable={...m,reviewHistory:m.reviewHistory.map(({at,camoTimingV1,...row})=>row),camoReviewClosingV1:{[d]:{first:{...a.first,at:null},retry:{...a.retry,at:null}}}};
   return {done:success.mandatoryDone,regular:success.regularDone,stable,persisted:JSON.stringify(raw)===JSON.stringify(m),next:m.nextReview};
  },day);
  assert.equal(verified.done,250);assert.equal(verified.regular,250);assert.equal(verified.persisted,true);
  assert.equal(verified.stable.camoReviewClosingV1[day].first.result,'오답');assert.equal(verified.stable.camoReviewClosingV1[day].retry.result,'정답');
  if(variant==='after'&&!options.failure){
   const report=await page.evaluate(async d=>await window.cpaReviewObs.report(state.mistakes,d),day);
   assert.equal(report.status,'ok');
   const coverage=report.days.at(-1);
   assert.deepEqual([coverage.expected,coverage.regularN,coverage.closingFirstN,coverage.closingRetryN,coverage.missing],[252,1,1,1,249],JSON.stringify(coverage));
   assert.equal(coverage.complete,false);
   assert.ok(coverage.totalMs>0&&coverage.totalMs<20000);
   if(!process.env.CPA_OBS_TIMING_ONLY){
   await page.evaluate(()=>document.querySelector('#tabs button[data-tab="analytics"]').click());
   const panel=page.locator('#'+scope);await panel.waitFor({state:'visible'});
   await panel.locator('summary small').filter({hasText:'첫 기한 초과'}).waitFor({timeout:7500});
   await panel.locator('summary').first().click();
   await panel.getByRole('heading',{name:'고유 지문 도달률'}).waitFor({timeout:5000});
   for(const w of ['7일 · 조기 경보','14일 · 조기 경보','28일 · 핵심'])assert.equal(await panel.getByText(w,{exact:true}).count(),1);
   assert.match(await panel.innerText(),/복습.*기기/s);
   const box=await panel.boundingBox();assert.ok(box.x>=-1&&box.x+box.width<=width+1);
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',browser.browserType().name(),width,variant,options.failure?'observer-throws':'');
  return verified;
 }finally{await ctx.close();}
}
async function offline(browser){
 const base='http://127.0.0.1:'+server.address().port,ctx=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Seoul'});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const page=await ctx.newPage();
 try{
  await page.goto(base+'/after/index.html',{waitUntil:'load'});
  await page.waitForFunction(v=>navigator.serviceWorker.controller?.scriptURL.includes(v),version,{timeout:10000});
  await ctx.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.cpaReviewObs?.report&&!!window.CPA_REVIEW_OBSERVABILITY?.analyze);
  await page.evaluate(()=>document.querySelector('#tabs button[data-tab="analytics"]').click());
  await page.locator('#reviewObservability summary').first().waitFor({state:'visible',timeout:5000});
  console.log('PASS chromium 390 candidate offline');
  // Synthetic scale, actual settings navigation, no external traffic or real records.
  const times=await page.evaluate(async()=>{
   const today=isoToday();
   const rel=n=>addDaysISO(today,n);
   const data=Array.from({length:1637},(_,i)=>({
    id:'perf-'+i,subject:['세법','재무회계','상법','경제학','경영학'][i%5],subsubject:'단원 '+i%25,
    status:'집중 복습',actualJudgment:'O',oxMode:true,importance:'중',createdAt:rel(-20),nextReview:rel(-1),
    reviewHistory:i<1281?Array.from({length:i<1028?4:3},(_,j)=>({date:rel(-16+j*3),schedule:'v72',result:'정답',oxChoice:'O'})):[],
   }));
   let records=[];
   for(let i=0;i<9;i++){
    document.querySelector('#tabs button[data-tab="dashboard"]').click();
    // Use current source data and ensure the previous optional observation panel was cleared.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    state.mistakes=data;
    const t=performance.now(),mount=document.getElementById('reviewObservability');
    const result=await new Promise((resolve,reject)=>{
     let shell;
     const ob=new MutationObserver(()=>{
      if(!shell&&mount.querySelector('summary'))shell=performance.now()-t;
      if(shell&&mount.querySelector('summary small')?.textContent.includes('첫 기한 초과')){
       ob.disconnect();clearTimeout(limit);resolve([shell,performance.now()-t]);
      }
     });
     const limit=setTimeout(()=>{ob.disconnect();reject(new Error('observation performance timeout'));},5000);
     ob.observe(mount,{subtree:true,childList:true,characterData:true});
     document.querySelector('#tabs button[data-tab="analytics"]').click();
    });
    records.push(result);
   }
   const quant=i=>records.map(r=>r[i]).sort((a,b)=>a-b)[Math.ceil(.95*records.length)-1];
   return {sample:records.length,cards:data.length,rows:data.reduce((n,m)=>n+m.reviewHistory.length,0),shellP95Ms:+quant(0).toFixed(1),summaryP95Ms:+quant(1).toFixed(1)};
  });
  console.log('PERF synthetic Chromium mobile, empty historic timing store',JSON.stringify(times));
 }finally{await ctx.close();}
}
(async()=>{
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  for(const [type,widths] of [[chromium,[1280,390]],[webkit,[390]]]){
   const override=type===chromium?process.env.CPA_OBS_CHROMIUM:process.env.CPA_OBS_WEBKIT;
   if(!fs.existsSync(override||type.executablePath())){console.log('SKIP missing browser binary',type.name());continue;}
   const b=await type.launch({headless:true,...(override?{executablePath:override}:{}),...(type===chromium?{args:['--disable-dev-shm-usage']}: {})});
   try{
    for(const w of widths){const x=await run(b,'before',w);if(!process.env.CPA_OBS_BASELINE_ONLY){const y=await run(b,'after',w);assert.deepEqual(x,y);}}
    if(type===chromium&&!process.env.CPA_OBS_BASELINE_ONLY){const x=await run(b,'before',390);const z=await run(b,'after',390,{failure:true});assert.deepEqual(x,z);if(!process.env.CPA_OBS_TIMING_ONLY)await offline(b);}
   }finally{await b.close();}
  }
 }catch(e){console.error(e);process.exitCode=1;}
 finally{server.close();}
})();
