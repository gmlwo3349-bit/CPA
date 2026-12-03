const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const root = require('node:path').resolve(__dirname, '..');
const fixture = Array.from({length:241}, (_,i)=>({
  id:'synthetic-'+i, subject:'재무관리', subsubject:'APT', statement:'검사 '+i+' [[beta_i]] [[frac(a,b)]] \\(x^2\\) Ω <img>',
  explanation:'합성 설명', oxMode:true, actualJudgment:'X', importance:'중',
  nextReview:'2026-12-0'+(i%3===1?'1':'2'), reviewCount:i%3===2?0:2,
  reviewHistory:i%5===0?[{date:'2026-12-01',result:'오답'}]:[],
  memoryPlan:{kind:'spaced5-v72',active:true,anchorDate:'2026-11-30'}, futureField:{value:i}
}));
async function main(){
  const origin='https://cpa-audit.invalid';
  const html=fs.readFileSync(root+'/index.html','utf8');
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.CPA_BROWSER_CHANNEL||'chrome',args:['--disable-background-networking']});
    for (const width of [1360,390]){
      const context=await browser.newContext({viewport:{width,height:850},timezoneId:'Asia/Seoul',isMobile:width===390,hasTouch:width===390,serviceWorkers:'block'});
      await context.route('**/*',route=>route.request().isNavigationRequest()&&route.request().url()===origin+'/'?route.fulfill({contentType:'text/html; charset=utf-8',body:html}):route.abort());
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('dialog',d=>d.dismiss());
      await page.clock.setFixedTime(new Date('2026-12-02T03:00:00Z'));
      await page.addInitScript(({rows,origin})=>{
        if(location.origin!==origin)return;
        if(!localStorage.getItem('cpaPassTrackerLocalV1')) localStorage.setItem('cpaPassTrackerLocalV1',JSON.stringify({mistakes:rows,logs:[],scores:[],futureTop:'ok'}));
      },{rows:fixture,origin});
      await page.goto(origin,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>typeof cpaV122MathRefresh==='function');
      assert.deepEqual(errors,[]);
      if(width===390) {
        await page.locator('[data-mobile-tab="mistakes"]:visible').first().tap();
        assert.ok(await page.locator('#mistakes').isVisible());
        await page.locator('#cpaV107More').tap();
        assert.equal(await page.locator('#cpaV107More').getAttribute('aria-expanded'),'true');
        await page.locator('#cpaV107More').tap();
      }
      const legacy=await page.evaluate(()=>{
        const records=[
          {id:'legacy',nextReview:'2026-11-19',reviewCount:3,reviewHistory:[{date:'2026-11-15',result:'정답'}]},
          {id:'paused',nextReview:'2026-12-20',memoryPlan:{kind:'spaced5-v72',active:false},reviewCount:1,reviewHistory:[]}
        ];
        const fields=m=>[m.id,m.nextReview,m.reviewCount,m.reviewHistory,m.memoryPlan?.active??null];
        return JSON.stringify(normalizeMistakeDates(records).map(fields))===JSON.stringify(records.map(fields));
      });
      assert.ok(legacy,'preserve an existing legacy schedule and an explicitly paused plan');
      const checks=await page.evaluate(()=>{
        const initial=JSON.stringify(state.mistakes.map(m=>[m.id,m.nextReview,m.reviewCount,m.reviewHistory,m.futureField]));
        const queue=cpaV1222FairQueue(state.mistakes);
        const buckets=queue.slice(0,5).map(m=>cpaV122FailStats(m).wrong30?0:m.nextReview<isoToday()?1:!m.reviewCount?2:3);
        const mode=document.getElementById('v122PriorityMode');
        mode.value='date';mode.dispatchEvent(new Event('change'));
        const dates=v82DueQueue().ready.map(m=>m.nextReview);
        const dateSorted=dates.every((d,i)=>!i||dates[i-1]<=d);
        const schedule=()=>JSON.stringify(state.mistakes.map(m=>[m.id,m.nextReview,m.reviewCount,m.reviewHistory,m.futureField]));
        const sc=()=>JSON.stringify(state.mistakes.map(m=>[m.nextReview,m.reviewCount,m.reviewHistory]));
        const before=sc();
        const wrong={lastReview:isoToday(),lastResult:'오답',memoryPlan:{recovery:true}};
        const unsure={...wrong,lastResult:'헷갈림'};
        const retry=[v82PickDate(wrong,addDaysISO(isoToday(),1),new Map([[addDaysISO(isoToday(),1),199]])),v82PickDate(unsure,addDaysISO(isoToday(),2),new Map([[addDaysISO(isoToday(),2),199]]))];
        const modern={memoryPlan:{anchorDate:isoToday()},reviewHistory:[]};const days=[];
        let date=addDaysISO(isoToday(),1);
        for(let i=0;i<5;i++){modern.reviewHistory.push({date,schedule:'v72',result:'정답'});days.push(date);v72NextReview(modern,'정답',date);date=modern.nextReview;}
        modern.reviewHistory.push({date:days[4],schedule:'practice-v80',result:'오답'});
        const count=v72Count(modern);
        const saved=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){if(k==='cpaPassTrackerLocalV1')throw new DOMException('synthetic quota','QuotaExceededError');return saved.call(this,k,v);};
        const old=localStorage.getItem(key);
        document.getElementById('v122NoteAll').click();
        const failedNotes=state.mistakes.filter(m=>m.finalNote===true).length;
        const durableUnchanged=localStorage.getItem(key)===old;
        Storage.prototype.setItem=saved;
        document.getElementById('v122NoteAll').click();
        const notes=state.mistakes.filter(m=>m.finalNote===true).length;
        const decoded=JSON.parse(cpaV85ReadState());
        const roundtrip=decoded.futureTop==='ok'&&decoded.mistakes.length===241&&initial===schedule()&&decoded.mistakes.every((m,i)=>m.id===state.mistakes[i].id&&m.futureField.value===i);
        renderReviewCard();
        const current=state.mistakes.find(m=>m.id===activeReviewId);
        document.getElementById('cpaV1222ToggleNote').click();
        const toggled=current&&state.mistakes.find(m=>m.id===current.id).finalNote===false;
        const click=id=>document.getElementById(id).click();
        document.getElementById('cpaV124ExamScope').value='all';
        click('cpaV124ExamStart');
        const hidden=document.getElementById('cpaV124ExamAnswer').hidden;
        const capped=document.getElementById('cpaV124ExamInfo').textContent.includes('1 / 12');
        click('cpaV124Reveal');
        const revealed=!document.getElementById('cpaV124ExamAnswer').hidden;
        click('cpaV124Next');
        const rehides=document.getElementById('cpaV124ExamAnswer').hidden;
        return {retry,days,count,failedNotes,durableUnchanged,notes,roundtrip,toggled,hidden,capped,revealed,rehides,
          unique:new Set(queue.map(m=>m.id)).size,buckets,dateSorted,same:before===sc(),
          badge:document.title.includes('v124.0.0'),overflow:document.documentElement.scrollWidth>innerWidth};
      });
      await page.waitForTimeout(220);
      const math=await page.evaluate(()=>{const q=document.getElementById('cpaV124ExamQuestion');return {fraction:!!q.querySelector('mfrac'),subscript:!!q.querySelector('msub'),superscript:!!q.querySelector('msup'),unicode:q.textContent.includes('Ω'),textOnly:!q.querySelector('img')};});
      // Select a filter matching 111 rows, beyond the 30 visible cards.
      const filterCount=await page.evaluate(()=>{
        state.mistakes.forEach(m=>{m.finalNote=false;});
        document.getElementById('mistakeSearch').value='검사 1';
        document.getElementById('v122NoteFiltered').click();
        return state.mistakes.filter(m=>m.finalNote).length;
      });
      assert.equal(filterCount,111);
      const popupReady=page.waitForEvent('popup');
      await page.locator('#v122NotePrint').evaluate(button=>button.click());
      const popup=await popupReady;
      assert.equal(await popup.locator('.item').count(),111);
      await popup.close();
      const downloadReady=page.waitForEvent('download');
      await page.locator('#v122NoteJSON').evaluate(button=>button.click());
      const download=await downloadReady;
      const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
      assert.equal(exported.count,111);
      assert.deepEqual(exported.items.map(m=>m.id),fixture.filter(m=>m.statement.startsWith('검사 1')).map(m=>m.id));
      const cloud=await page.evaluate(async()=>{
        const snapshot=JSON.stringify(state);
        const raw=localStorage.getItem(key);
        const testPayload=JSON.parse(snapshot);
        testPayload.mistakes[0].statement='합성 서버 문항';
        let row={payload:testPayload,updated_at:'2026-12-02T02:00:00Z'},err=null;
        const query={select(){return this;},eq(){return this;},async maybeSingle(){return {data:row,error:err};}};
        sbUser={id:'synthetic-user'};
        sbClient={from(table){if(table!=='user_data')throw Error('unexpected table');return query;}};
        try {
          err=new Error('synthetic offline');
          await pullCloudState();
          const offline=JSON.stringify(state)===snapshot&&localStorage.getItem(key)===raw;
          err=null;
          cloudSafetyConflict(row.payload,row.updated_at,'합성 충돌');
          await cloudSafetyResolve('remote');
          const consentRequired=JSON.stringify(state)===snapshot;
          document.getElementById('cloudSafetyConfirm').checked=true;
          row={...row,updated_at:'2026-12-02T02:01:00Z'};
          await cloudSafetyResolve('remote');
          const staleBlocked=cloudSafetyPending.updatedAt===row.updated_at&&JSON.stringify(state)===snapshot;
          cpaV34ClearRetry();
          return {offline,consentRequired,staleBlocked};
        } finally {sbUser=null;sbClient=null;}
      });
      console.log(JSON.stringify({width,...checks,math,cloud,errors}));
      assert.deepEqual(checks.retry,['2026-12-03','2026-12-04']);
      assert.deepEqual(checks.days,['2026-12-03','2026-12-06','2026-12-10','2026-12-16','2026-12-23']);
      assert.equal(checks.count,5);
      assert.equal(checks.failedNotes,0);
      assert.equal(checks.notes,241);
      assert.equal(checks.unique,241);
      assert.deepEqual(checks.buckets,[0,1,2,0,3]);
      for(const name of ['durableUnchanged','roundtrip','toggled','hidden','capped','revealed','rehides','dateSorted','same','badge']) assert.equal(checks[name],true,name);
      assert.equal(checks.overflow,false);
      assert.ok(Object.values(math).every(Boolean),'exam math and safe text');
      assert.ok(Object.values(cloud).every(Boolean),'mock cloud safety');
      assert.deepEqual(errors,[]);
      await context.close();
    }
  } finally {await browser?.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
