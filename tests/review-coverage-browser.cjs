'use strict';
// Serve the repository on localhost:8765. Only local synthetic state is permitted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:8765';
async function coverageSmoke(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CPA_CHROMIUM||undefined});
 try{
 for(const width of [320,390,1440]){
  const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',timezoneId:'Asia/Seoul',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('저장 후 화면 갱신 오류'))errors.push(m.text().slice(0,120))});
  page.setDefaultTimeout(6500);
  await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.clock.setFixedTime(new Date('2026-12-22T01:00:00Z'));
  const open=async()=>{
   await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
   await page.click(width<780?'[data-mobile-tab="mistakes"]':'#tabs button[data-tab="mistakes"]');
   await page.click('#cpaV123OpenArchive');
   await page.waitForSelector('#coverageShelf');
  };
  await open();
  const seed=await page.evaluate(()=>{
   const today=isoToday();
   const fixture=(id,wrong=false)=>({id,subject:'세법',subsubject:'합성',statement:'합성 '+id,oxMode:true,actualJudgment:'O',correctAnswer:'O',finalNote:true,
    sample:'아니오',createdAt:'2026-12-01',lastReview:'2026-12-16',nextReview:today,status:'유지 복습',reviewCount:5,lastResult:'정답',
    memoryPlan:{kind:'spaced5-v72',active:true,anchorDate:'2026-12-01',phase:'maintenance',maintenanceLevel:0,recovery:false},
    reviewHistory:[2,5,8,11,16].map(d=>({date:'2026-12-'+String(d).padStart(2,'0'),result:wrong&&d===5?'오답':'정답',schedule:'v72'}))});
   state.mistakes=[fixture('M-SEED'),fixture('M-FAIL',true)];
   if(!save())throw Error('fixture save');
   renderMistakes();
   return {target:v82Target(),queue:v82DueQueue().queue.map(m=>m.id),history:JSON.stringify(state.mistakes[0].reviewHistory)};
  });
  assert.equal(seed.target,300);assert.deepEqual(seed.queue,['M-FAIL']);
  await page.click('#coverageShelf');
  const checkbox=page.locator('[data-review-keep="M-SEED"]');
  await checkbox.waitFor({state:'visible'});
  assert.equal(await page.locator('#mistakeList .mistake-item').count(),1);
  assert.ok((await page.locator('#coverageShelf').innerText()).includes('1'));
  for(const selector of ['#coverageAll','#coverageShelf','#coverageKept','[data-review-keep]']){
   const b=await page.locator(selector).boundingBox();
   assert.ok(b&&b.x>=-1&&b.x+b.width<=width+1,selector+' bounds '+JSON.stringify(b));
  }
  await checkbox.click();
  assert.equal(await checkbox.isChecked(),true);
  assert.deepEqual(await page.evaluate(()=>v82DueQueue().queue.map(m=>m.id).sort()),['M-FAIL','M-SEED']);
  await open();
  await page.click('#coverageKept');
  assert.equal(await checkbox.isChecked(),true);
  await page.click('#coverageShelf');assert.equal(await checkbox.isChecked(),true);
  await page.locator('#mistakeSearch').fill('M-FAIL');
  // The search handler debounces rendering. Check the actual empty result, not the old DOM.
  await page.locator('#mistakeList').getByText('조건에 맞는 오답이 없습니다.',{exact:true}).waitFor();
  assert.equal(await page.locator('#mistakeList .mistake-item').count(),0);
  await page.locator('#mistakeSearch').fill('');
  await checkbox.waitFor({state:'visible'});
  await checkbox.click();
  assert.equal(await checkbox.isChecked(),false);
  const result=await page.evaluate(()=>{
   const m=JSON.parse(cpaV85DecodeState(localStorage.getItem('cpaPassTrackerLocalV1'))).mistakes.find(x=>x.id==='M-SEED');
   return {enabled:m.keepInReview===true,history:JSON.stringify(m.reviewHistory),final:m.finalNote,queue:v82DueQueue().queue.map(m=>m.id)};
  });
  assert.deepEqual(result,{enabled:false,history:seed.history,final:true,queue:['M-FAIL']});
  await page.evaluate(()=>{document.getElementById('mistakeEditor').open=true});
  const statement=page.locator('#mistakeStatement'),explanation=page.locator('#mistakeExplanation');
  const paste=async(text)=>page.evaluate(text=>{
   const data=new DataTransfer();data.setData('text/plain',text);
   document.getElementById('mistakeStatement').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  },text);
  await statement.fill('  ');await explanation.fill(' ');
  await page.click('[data-v73-answer="O"]');
  await paste('[지문] 합성 새 문항\n[정답] X\n[해설] 합성 해설');
  assert.equal(await statement.inputValue(),'합성 새 문항');
  assert.equal(await page.locator('#v73OXAnswer').inputValue(),'X');
  page.once('dialog',d=>d.dismiss());
  await paste('[지문] 다른 문항\n[정답] O\n[해설] 다른 해설');
  assert.equal(await statement.inputValue(),'합성 새 문항');
  page.once('dialog',d=>d.accept());
  await page.click('#resetMistakeInput');
  assert.equal(await statement.inputValue(),'');
  assert.equal(await explanation.inputValue(),'');
  assert.equal(await page.locator('#v73OXAnswer').inputValue(),'');
  await paste('[지문] 연속 새 문항\n[정답] O\n[해설] 연속 해설');
  assert.equal(await statement.inputValue(),'연속 새 문항');
  assert.equal(await page.locator('#v73OXAnswer').inputValue(),'O');
  assert.equal(await page.evaluate(()=>state.mistakes.length),2);
  assert.deepEqual(errors,[]);
  console.log('PASS',width);
  await page.close();
 }
 }finally{await browser.close()}
}
module.exports=coverageSmoke;
if(require.main===module)coverageSmoke().catch(e=>{console.error(e);process.exitCode=1});
