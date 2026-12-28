// Self-contained test server. No credentials or real records.
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 for(const engine of [chromium,webkit]){
 let down=false,failed=0;
 const server=http.createServer((req,res)=>{
  if(down){failed++;res.writeHead(503).end();return}
  const file=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!/^(assets\/)?[\w.-]+$/.test(file)||!Object.hasOwn(types,path.extname(file))||!fs.existsSync(file)){
   res.writeHead(404).end();return;
  }
  res.setHeader('Content-Type',types[path.extname(file)]);res.end(fs.readFileSync(file));
 });
 const browser=await engine.launch();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
 await context.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.setDefaultTimeout(15000);
 const fixture=()=>page.evaluate(()=>{
  state.mistakes=['경영학','재무관리','경제학','기업법','세법','재무회계','원가관리회계','정부회계'].map((subject,i)=>({
   id:'fixture'+i,subject,subsubject:'기본 이론',chapter:'적용 조건',statement:'예외 규정을 적용할 수 있다. '+i,
   actualJudgment:'X',oxMode:true,finalNote:true,explanation:'원칙을 먼저 확인한다. 다만 예외가 있다.',trap:'적용 조건 확인',
   reviewHistory:[{date:'2021-12-01',result:'오답',schedule:'v72'}],nextReview:'2030-01-01'}));
  state.mistakes.push({...state.mistakes[3],id:'pair',actualJudgment:'O',explanation:'<img src=x onerror=alert(1)> 반대 지문'});
  return JSON.stringify(state.mistakes);
 });
 const open=async()=>{
  await page.evaluate(()=>document.querySelector('#tabs [data-tab="mistakes"]').click());
  await page.waitForSelector('#fnOpen',{state:'visible'});
  const baseline=await page.evaluate(()=>JSON.stringify(state.mistakes));
  await page.click('#fnOpen');await page.waitForSelector('#fnBook[open]');return baseline;
 };
 await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
 await fixture();
 await page.evaluate(()=>{
  const day=addDaysISO(isoToday(),-1);
  state.mistakes[0].createdAt=day;
  state.mistakes[0].statement+=' \\(x^2+7\\) MARKQ';
  state.mistakes[0].explanation+=' MARKA';
  state.mistakes[0].memo='LONGSTART '+('조건 17% 미만은 제외한다. '.repeat(180))+' LONGEND';
  state.mistakes[3].reviewHistory=[{date:day,schedule:'v72',result:'헷갈림'}];
  state.mistakes[1].reviewHistory=[{date:day,schedule:'practice-v80',result:'정답',wrongAttempts:1}];
  state.mistakes[1].createdAt=day;
  state.mistakes[1].explanation='DETAILSTART '+('상세 해설을 확인한다. '.repeat(200))+'DETAILEND\n[예외] 별도조건\n신고서를 제출한 자에 한해\n30일 이내 17% 미만이면\n적용하지 않는다.\n[직전] 핵심표현\n승인 필수';
  state.mistakes[2].explanation='공제 대상이 아니다.\n[수치] 3.5%\n[조건] 사전 동의\n[직전] 공제 확인';
  state.mistakes[1].correction='교정문구';
  state.mistakes[1].exception='예외조항';
  state.mistakes[2].camoReviewClosingV1={[day]:{first:{day,result:'오답'}}};
  document.querySelector('#tabs [data-tab="mistakes"]').click();
 });
 await page.waitForSelector('#fnMorningOpen',{state:'visible'});
 // The practice tab initializes v72 plans on the next frame.
 await page.waitForFunction(()=>state.mistakes.every(m=>m.memoryPlan?.kind==='spaced5-v72'));
 const before=await page.evaluate(()=>JSON.stringify(state.mistakes));
 await page.click('#fnMorningOpen');
 if(process.env.CPA_NOTE_SHOTS)await page.screenshot({path:'/tmp/morning-'+engine.name()+'.png'});
 const morningRows=page.locator('#fnMorningList details');
 assert.equal(await page.inputValue('#fnMinutes'),'10');
 await page.selectOption('#fnMinutes','0');
 assert.equal(await morningRows.count(),3);
 assert.equal(await page.locator('#fnMorningList details[open]').count(),0);
 await page.check('#fnUnsure');assert.equal(await morningRows.count(),4);
 await page.uncheck('#fnUnsure');
 await page.click('#fnAnalysis summary');
 await page.selectOption('#fnPeriod','1');
 await page.selectOption('#fnBucket','1');
 assert.equal(await morningRows.count(),2);
 await page.selectOption('#fnBucket','');
 await page.selectOption('#fnPeriod','');
 const fileText=async selector=>{
  const pending=page.waitForEvent('download');await page.click(selector);
  return fs.readFileSync(await (await pending).path(),'utf8');
 };
 const report=JSON.parse(await fileText('#fnJson'));
 assert.equal(report.items.length,3);
 await page.selectOption('#fnRange','1');
 const ids=async()=>JSON.parse(await fileText('#fnJson')).items.map(r=>r.id).sort();
 assert.deepEqual(await ids(),['fixture0','fixture1','fixture2']);
 await page.check('#fnUnsure');
 assert.deepEqual(await ids(),['fixture0','fixture1','fixture2','fixture3']);
 await page.uncheck('#fnUnsure');
 await page.selectOption('#fnMorningScope','new');
 assert.deepEqual(await ids(),['fixture0','fixture1']);
 await page.selectOption('#fnMorningSubject','경영학');
 assert.deepEqual(await ids(),['fixture0']);
 await page.selectOption('#fnMorningScope','wrong');
 assert.ok(await page.isDisabled('#fnJson'));
 await page.selectOption('#fnRange','all');
 assert.deepEqual(await ids(),['fixture0']);
 await page.selectOption('#fnMorningSubject','');
 await page.selectOption('#fnMorningScope','all');
 await page.selectOption('#fnRange','view');
 const frozen=await fileText('#fnFreeze');
 assert.match(frozen,/MARKQ/);assert.match(frozen,/MARKA/);assert.match(frozen,/<math/);
 assert.doesNotMatch(frozen,/<script/i);
 await page.evaluate(()=>{window.print=()=>{}});
 for(const layout of ['full','split','quick','eve']){
  await page.selectOption('#fnLayout',layout);
  await page.selectOption('#fnSize',{index:Number(layout==='split')});
  await page.click('#fnPdf');
  assert.equal(await page.locator('#fnPaper .fn-row').count(),layout==='split'?6:3);
  assert.ok(await page.locator('#fnPaper math').count());
  const printed=await page.textContent('#fnPaper');
  for(const token of ['MARKA','핵심표현','교정문구','예외조항','별도조건','적용 조건 확인'])assert.ok(printed.includes(token),token);
  assert.equal(printed.includes('DETAILEND'),layout!=='quick');
  for(const token of ['신고서를 제출한 자에 한해\n30일 이내 17% 미만이면\n적용하지 않는다.','승인 필수','공제 대상이 아니다.','3.5%','사전 동의'])
   assert.ok(printed.includes(token),token);
  if(engine===chromium&&process.env.CPA_NOTE_PDF){
   await page.pdf({preferCSSPageSize:true,path:process.env.CPA_NOTE_PDF+'.'+layout+'.pdf'});
  }
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 }
 await page.click('#fnAnalysis summary');
 await morningRows.first().locator('summary').click();
 assert.match(await morningRows.first().innerText(),/정답 X/);
 await page.selectOption('#fnMorningScope','wrong');assert.equal(await morningRows.count(),2);
 await page.selectOption('#fnMorningScope','new');assert.equal(await morningRows.count(),2);
 await page.selectOption('#fnMorningSubject',{label:'재무관리'});assert.equal(await morningRows.count(),1);
 await page.click('#fnMorningReveal');
 assert.equal(await page.locator('#fnMorningList details[open]').count(),1);
 await page.click('#fnClose');
 assert.equal(await page.evaluate(()=>JSON.stringify(state.mistakes)),before);
 const initial=await open();
 if(process.env.CPA_NOTE_SHOTS)await page.screenshot({path:'/tmp/shelf.png'});
 assert.equal(await page.locator('.fn-subject').count(),8);
 const shortcut=()=>page.evaluate(()=>{
  const panel=document.getElementById('answerPanel'),button=document.getElementById('resultWrong');
  const wasHidden=panel.classList.contains('hidden'),cls=button.className,disabled=button.disabled;
  panel.classList.remove('hidden');button.classList.remove('hidden');button.disabled=false;
  let clicks=0;
  const block=e=>{e.stopImmediatePropagation();e.preventDefault();clicks++};
  button.addEventListener('click',block,true);
  document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'3',bubbles:true}));
  button.removeEventListener('click',block,true);
  panel.classList.toggle('hidden',wasHidden);button.className=cls;button.disabled=disabled;
  return clicks;
 });
 assert.equal(await shortcut(),0);
 await page.click('[data-subject="기업법"]');
 assert.equal(await page.locator('.fn-row').count(),2);
 assert.equal(await page.locator('#fnBook img').count(),0);
 await page.click('[data-mode="eve"]');
 if(process.env.CPA_NOTE_SHOTS)await page.screenshot({path:'/tmp/edition.png'});
 await page.locator('.fn-edit').first().click();
 await page.focus('#fnSave');assert.equal(await shortcut(),0);
 await page.fill('#fnCue','조건부터 확인');await page.fill('#fnSummary','예외를 주의한다.');
 await page.check('#fnPin');
 await page.evaluate(()=>{
  window.oldNotePut=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){
   if(this.transaction.db.name==='CPA_FINAL_BOOK_V1')throw Error('quota');
   return oldNotePut.apply(this,args);
  };
 });
 await page.click('#fnSave');
 await page.waitForFunction(()=>document.querySelector('#fnEditStatus').textContent.includes('저장하지 못'));
 await page.evaluate(()=>{IDBObjectStore.prototype.put=window.oldNotePut});
 await page.click('#fnSave');
 await page.waitForSelector('#fnEditor',{state:'hidden'});
 assert.equal(await page.evaluate(()=>localStorage.getItem('CPA_FINAL_BOOK_V1')),null);
 await page.click('[data-mode="quick"]');await page.selectOption('#fnScope','pins');
 assert.equal(await page.locator('.fn-row').count(),1);
 assert.match(await page.innerText('#fnList'),/조건부터 확인/);
 await page.click('#fnAnalysis summary');
 await page.selectOption('#fnRange','all');
 const pinned=await ids();
 assert.equal(pinned.length,1);
 await page.selectOption('#fnScope','all');
 assert.deepEqual(await ids(),['fixture3','pair']);
 await page.fill('#fnSearch','반대 지문');
 assert.deepEqual(await ids(),['pair']);
 await page.selectOption('#fnRange','1');
 assert.ok(await page.isDisabled('#fnJson'));
 await page.fill('#fnSearch','');
 await page.selectOption('#fnScope','pins');
 await page.selectOption('#fnRange','view');
 await page.click('#fnAnalysis summary');
 assert.equal(await page.evaluate(()=>JSON.stringify(state.mistakes)),initial);
 await page.locator('#fnTools').evaluate(el=>el.open=true);
 const pending=page.waitForEvent('download');await page.click('#fnExport');
 const path=await (await pending).path();
 page.on('dialog',d=>d.accept());
 await page.setInputFiles('#fnImport',path);await page.waitForFunction(()=>document.querySelector('#fnStatus').textContent.includes('가져왔습니다'));
 await page.selectOption('#fnScope','book');
 await page.selectOption('#fnSubject','p2');
 assert.equal(await page.locator('.fn-row').count(),3);
 for(const width of [320,390,1024]){
  await page.setViewportSize({width,height:844});
  assert.ok(await page.evaluate(()=>document.querySelector('#fnBook').scrollWidth<=document.querySelector('#fnBook').clientWidth+1));
 }
 await page.evaluate(()=>{window.print=()=>{};document.documentElement.dataset.cpaTheme='dark'});
 await page.click('#fnPrint');
 assert.equal(await page.locator('#fnPaper .fn-row').count(),3);
 assert.equal(await page.locator('#fnPaper button').count(),0);
 if(engine===chromium){
 const pdf=await page.pdf({preferCSSPageSize:true,path:process.env.CPA_NOTE_PDF});
 assert.ok(pdf.length>5000);
 }
 await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 assert.equal(await page.evaluate(()=>JSON.stringify(state.mistakes)),initial);
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 down=true;await page.reload({waitUntil:'domcontentloaded',timeout:45000});
 await fixture();await open();
 await page.click('#fnMorningShelf');
 await page.waitForSelector('#fnMorningList p');
 await page.click('#fnBack');await page.click('[data-subject="기업법"]');
 await page.click('[data-mode="quick"]');assert.match(await page.innerText('#fnList'),/조건부터 확인/);
 assert.ok(failed>0);assert.deepEqual(errors,[]);console.log(engine.name(),'PASS: morning list, book, safe text, pins, JSON, period, layouts, print, offline, learning integrity');
 }finally{server.close();await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
