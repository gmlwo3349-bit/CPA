'use strict';
const {readFileSync}=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..'),origin='http://127.0.0.1:47692';
async function run(type,executablePath){
 const browser=await type.launch({headless:true,...(executablePath?{executablePath}:{}),...(type===chromium?{args:['--disable-dev-shm-usage']}:{})});
 try{
 const ctx=await browser.newContext({timezoneId:'Asia/Seoul',viewport:{width:390,height:844}});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?
  r.fulfill({status:200,body:'<!doctype html><html><body><main id="mistakes"><p id="statement">Synthetic statement</p><p id="feedback">Synthetic explanation</p></main></body></html>',contentType:'text/html'}):r.abort());
 const page=await ctx.newPage();
 const boot=async()=>{for(const name of ['review-observability-timing','camo-review-timing'])
  await page.addScriptTag({content:readFileSync(path.join(root,'assets',name+'.js'),'utf8')});
 };
 await page.goto(origin);await boot();
 const pending=await page.evaluate(async()=>{
  let api=window.cpaReviewObs;
  window.sbUser={id:'fixture-a'};
  const ms=x=>new Promise(r=>setTimeout(r,x));
  const day=new Date(Date.now()+9*36e5).toISOString().slice(0,10),s=()=>new Date().toISOString(),el=document.getElementById('statement');
  // Start the synthetic reading interval after the initial intersection,
  // so WebKit's first paint does not consume the CAMO decision interval.
  api.regularShown('legacy',el);
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>{observer.disconnect();reject(Error('statement not visible'))},5000);
   const observer=new IntersectionObserver(entries=>{
    if(!entries.some(e=>e.isIntersecting&&e.intersectionRect.height>0))return;
    observer.disconnect();clearTimeout(timeout);resolve();
   });
   observer.observe(el);
  });
  await ms(400);api.regularChoice('legacy');await ms(300);api.regularFinish('legacy');
  const regular={date:day,at:s(),result:'정답',schedule:'legacy'};
  api.regularSaved('legacy',regular);
  api.closingShown('late','first',el);await ms(400);api.closingChoice('late','first');
  const first={day,at:s(),choice:'X',result:'오답'};
  api.closingSaved('late','first',first);
  const items=[{id:'legacy',reviewHistory:[regular]},{id:'late',camoReviewClosingV1:{[day]:{first}}}];
  localStorage.setItem('fixture-ledger',JSON.stringify({items,day}));
  const before=await api.report(items,day);
  api.closingFeedback(document.getElementById('feedback'));await ms(400);
  window.sbUser={id:'fixture-b'};api.closingNext();
  const other=await api.report(items,day);
  window.sbUser={id:'fixture-a'};
  const after=await api.report(items,day);
  return [before.days.at(-1),other.days.at(-1),after.days.at(-1)];
 });
 assert.deepEqual(pending.map(d=>[d.expected,d.regularN,d.closingFirstN,d.interrupted,d.missing,d.complete]),
  [[2,1,0,1,1,false],[2,0,0,0,2,false],[2,1,0,1,1,false]]);
 await page.reload();await boot();
 await ctx.setOffline(true);
 const offline=await page.evaluate(async()=>{
  const {items,day}=JSON.parse(localStorage.getItem('fixture-ledger'));
  const api=window.cpaReviewObs;
  const anonymous=await api.report(items,day);
  window.sbUser={id:'fixture-a'};
  const restored=await api.report(items,day);
  api.closingFeedback(document.getElementById('feedback'));api.closingNext();
  const after=await api.report(items,day);
  return [navigator.onLine,anonymous.days.at(-1).timed,restored.days.at(-1).timed,after.days.at(-1).timed,after.days.at(-1).interrupted];
 });
 assert.deepEqual(offline,[false,0,1,1,1]);
 const fault=await page.evaluate(async()=>{
  const {items,day}=JSON.parse(localStorage.getItem('fixture-ledger'));
  const api=window.cpaReviewObs,stamp=new Date().toISOString();
  const original=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(record,...rest){
   if(this.name==='events'&&record.key[2]==='registration'){
    this.transaction.abort();return;
   }
   return original.call(this,record,...rest);
  };
  try{
   api.registered('fault',day,stamp);
   const report=await api.report(items,day);
   return [report.status,report.firstDue.fault,report.days.at(-1).timed,JSON.parse(localStorage.getItem('fixture-ledger')).items.length];
  }finally{IDBObjectStore.prototype.put=original}
 });
 assert.deepEqual(fault,['partial',undefined,1,2]);
 await ctx.setOffline(false);
 const isolated=await browser.newContext({timezoneId:'Asia/Seoul',viewport:{width:390,height:844}});
 try{
  const page=await isolated.newPage();
  await isolated.route('**/*',r=>r.fulfill({status:200,body:'<!doctype html><main id="mistakes"></main>',contentType:'text/html'}));
  await page.goto(origin);
  const before=await page.evaluate(async()=>await new Promise(resolve=>{
   const req=indexedDB.open('cpaReviewObservabilityV1',1);req.onupgradeneeded=()=>req.result.createObjectStore('events',{keyPath:'key'});
   req.onsuccess=()=>{
    const db=req.result,c=db.transaction('events').objectStore('events').count();
    c.onsuccess=()=>{db.close();resolve(c.result)};
   };
  }));
  assert.equal(before,0);
  await page.evaluate(()=>{
   const original=IDBFactory.prototype.open;
   IDBFactory.prototype.open=function(name,...rest){
    if(name==='cpaReviewObservabilityV1')throw new DOMException('test store blocked','SecurityError');
    return original.call(this,name,...rest);
   };
  });
  await page.addScriptTag({content:readFileSync(path.join(root,'assets','review-observability-timing.js'),'utf8')});
  const unavailable=await page.evaluate(async()=>{
   window.sbUser={id:'fixture-a'};
   const day=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
   return (await window.cpaReviewObs.report([],day)).status;
  });
  assert.equal(unavailable,'unavailable');
 }finally{await isolated.close();}
 await ctx.close();
 console.log('PASS',type.name(),'legacy timing, account switch, pending after reload, offline read, per-context separation, IndexedDB transaction/open failure');
 }finally{await browser.close();}
}
(async()=>{
 for(const [type,override] of [[chromium,process.env.CPA_OBS_CHROMIUM],[webkit,process.env.CPA_OBS_WEBKIT]]){
  if(!require('node:fs').existsSync(override||type.executablePath())){console.log('SKIP missing browser binary',type.name());continue;}
  await run(type,override);
 }
})().catch(error=>{console.error(error);process.exitCode=1});
