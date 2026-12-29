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
   id:'fixture'+i,subject,practiceKeywords:'원칙 | 예외',subsubject:'기본 이론',chapter:'적용 조건',statement:'예외 규정을 적용할 수 있다. '+i,
   actualJudgment:'X',oxMode:true,finalNote:true,explanation:'원칙을 먼저 확인한다. 다만 예외가 있다.',trap:'적용 조건 확인',
   reviewHistory:[{date:'2021-12-01',result:'오답',schedule:'v72'}],nextReview:'2030-01-01'}));
  state.mistakes.push({...state.mistakes[3],id:'pair',actualJudgment:'O',explanation:'<img src=x onerror=alert(1)> 반대 지문'});
  return JSON.stringify(state.mistakes);
 });
 await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 down=true;await page.reload({waitUntil:'domcontentloaded'});
 await fixture();
 await page.evaluate(()=>document.querySelector('#tabs [data-tab="mistakes"]').click());
 await page.waitForFunction(()=>state.mistakes.every(m=>m.memoryPlan?.kind==='spaced5-v72'));
 await page.evaluate(()=>{
  const day=Date.parse(isoToday());
  const recent=[6,1].map(n=>({date:new Date(day-n*86400000).toISOString().slice(0,10),schedule:'v72',result:'오답'}));
  state.mistakes[0].reviewHistory.push(...recent);
  state.mistakes[1].reviewHistory.push(...recent);
  state.mistakes[1].correctAnswer='O';
 });
 const snapshot=()=>page.evaluate(()=>JSON.stringify(state.mistakes));
 const before=await snapshot();
 page.on('dialog',d=>d.accept());await page.evaluate(()=>window.print=()=>{});
 const root=page.locator('#practice208'),click=name=>root.getByRole('button',{name,exact:true}).click();
 await page.click('#open208');
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 }
 await page.setViewportSize({width:390,height:844});
 const qualityBefore=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('CPA208:'))));
 await click('학습 품질 · 용량');
 assert.match(await root.innerText(),/저장용량 · 무료 한도 관리/);
 assert.match(await root.innerText(),/추가 서버 조회나 저장을 하지 않습니다/);
 const qualityDownload=page.waitForEvent('download');await click('점검 JSON 저장');
 const qualityReport=JSON.parse(fs.readFileSync(await (await qualityDownload).path(),'utf8'));
 assert.equal(qualityReport.format,'cpa-quality-v1');
 assert.equal(qualityReport.metrics.total,9);
 assert.deepEqual(qualityReport.repeated.map(r=>[r.id,r.selected,r.wrong]),[['fixture0',true,2]]);
 assert.ok(qualityReport.findings.some(r=>r.id==='fixture1'&&r.flags.includes('정답 필드 불일치')));
 assert.equal(await snapshot(),before);
 assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('CPA208:')))),qualityBefore);
 await click('설정으로');
 await click('ChatGPT 자료');
 const dl=page.waitForEvent('download');await click('미분석·수정 JSON 저장');
 const data=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
 const first=data.items[0];data.items=[{...first,keywords:['원칙','예외'],evidence:'근거',variant:{statement:'변형 TEST',answer:'O',explanation:'해설 TEST'}}];
 await root.locator('input[type=file]').setInputFiles({name:'review.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await root.getByLabel('검토 완료').check();
 assert.equal(await page.evaluate(()=>localStorage.getItem('CPA208:reviewed')),null);
 await click('검토한 항목 활성화');await click('설정으로');
 for(const mode of ['exam','blank','fix','free']){
  await root.getByLabel('학습 방식').selectOption(mode);
  await root.getByLabel('과목',{exact:true}).selectOption('경영학');
  await root.getByLabel('문항 수').fill('1');
  if(mode==='exam')await root.getByLabel('검토한 변형 OX 사용').check();
  await click('연습 시작');
  if(mode==='exam'){
   assert.match(await root.innerText(),/변형 TEST/);
   await root.getByLabel('확신').check();await click('X');
   assert.doesNotMatch(await root.innerText(),/해설 TEST/);
  }else{
   if(mode==='blank')await click('다른 빈칸');
   await click('정답 공개');await click('성공');
  }
  await click('제출');
  if(mode==='exam')assert.match(await root.innerText(),/확신 오답 1개/);
  if(engine===chromium&&process.env.CPA_NOTE_PDF){
   for(const [i,label] of ['문제지','답안지','해설지'].entries()){
    await click(label+' PDF');
    await page.pdf({preferCSSPageSize:true,path:process.env.CPA_NOTE_PDF+'.'+mode+i+'.pdf'});
    await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
   }
  }
  await click('설정으로');
 }
 await click('회차 분석');assert.match(await root.innerText(),/4회/);
 await click('설정으로');
 await page.setViewportSize({width:320,height:740});
 await root.getByLabel('학습 방식').selectOption('blank');
 await root.getByLabel('과목',{exact:true}).selectOption('경제학');
 await root.getByLabel('빈칸 수').selectOption('2');
 await root.getByLabel('문항 수').fill('1');
 await click('연습 시작');
 assert.doesNotMatch(await root.innerText(),/원칙|예외|적용할 수/);
 await click('문제지 PDF');
 assert.doesNotMatch(await page.locator('#paper208').textContent(),/원칙|예외/);
 await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 await click('정답 공개');
 assert.ok(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await root.getByRole('button',{name:'성공',exact:true}).first().click();
 await root.getByRole('button',{name:'실패',exact:true}).last().click();
 await click('제출');await click('실패 문항 재시험');
 assert.match(await root.innerText(),/원칙/);assert.doesNotMatch(await root.innerText(),/예외/);
 await click('정답 공개');await click('성공');await click('제출');await click('핵심어 분석');
 const weakDL=page.waitForEvent('download');await click('취약 핵심어 JSON');
 const weak=JSON.parse(fs.readFileSync(await (await weakDL).path(),'utf8'));
 assert.deepEqual(weak.items.map(s=>[s.term,s.rate,s.failures,s.last]),[['예외',.5,1,'성공']]);
 await click('취약 핵심어 PDF');
 const paper=await page.locator('#paper208').textContent();
 assert.match(paper,/예외/);assert.doesNotMatch(paper,/원칙/);
 if(engine===chromium&&process.env.CPA_NOTE_PDF)await page.pdf({path:process.env.CPA_NOTE_PDF+'.weak.pdf'});
 await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 await click('설정으로');
 await page.setViewportSize({width:390,height:844});
 await root.getByLabel('문항 수').fill('1');
 await root.getByLabel('제한시간 분 · 0 무제한').fill('1');
 await root.getByLabel('즉시 해설').check();
 await click('연습 시작');await click('O');
 await root.getByText('해설 ·',{exact:false}).first().waitFor();
 await page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+61000});
 await root.getByText('회차 결과',{exact:true}).waitFor();
 assert.match(await root.innerText(),/60초/);
 await click('설정으로');
 await root.getByLabel('출제 방식').selectOption('repeat');
 await click('연습 시작');
 assert.match(await root.innerText(),/예외 규정을 적용할 수 있다\. 0/);
 await click('X');await click('제출');
 assert.equal(await snapshot(),before);assert.deepEqual(errors,[]);assert.ok(failed>0);
 console.log(engine.name(),'V208 PASS');
 }finally{server.close();await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
