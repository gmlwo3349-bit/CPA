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
 const visible=async selector=>assert.equal(await page.locator(selector).isVisible(),true,selector);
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
  if(width<=780){
   await page.locator('#cpaV107More').click();
   await visible('#tabs');
   const dock=page.locator('.mobile-quick-nav.cpa-v107-mobile-dock');
   assert.equal(await dock.getAttribute('aria-hidden'),'true');
   assert.equal(await dock.evaluate(el=>el.inert),true);
   assert.equal(await dock.isVisible(),false);
   const close=await bounded('#cpaV107CloseMenu');assert.ok(close.height>=43.5);
   await page.locator('#cpaV107CloseMenu').click();
   assert.equal(await dock.isVisible(),true);
   assert.equal(await dock.getAttribute('aria-hidden'),null);
   assert.equal(await page.locator('#cpaV107More').getAttribute('aria-expanded'),'false');
  }
  await go('mistakes');await bounded('#reviewCard');
  const navBeforeFilters=await page.evaluate(()=>Boolean(document.querySelector('.v80-review-nav').compareDocumentPosition(document.querySelector('.cpa-review-workspace-controls'))&Node.DOCUMENT_POSITION_FOLLOWING));
  assert.ok(navBeforeFilters);
  await go('daily');
  const details=page.locator('#yptScreenshotImport');
  if(!(await details.evaluate(el=>el.open)))await details.locator('summary').click();
  await bounded('#yptImportDate');const read=await bounded('#yptReadImage');
  if(width<=780){
   assert.ok(read.height>=43.5);
   assert.equal(await page.locator('#yptImportDate').evaluate(el=>getComputedStyle(el).fontSize),'16px');
  }
  const save=await bounded('#yptImportSave'),clear=await bounded('#yptImportClear');
  if(width<=360)assert.ok(clear.y>=save.y+save.height-1,'save/reset stack');
  await page.screenshot({path:'browser-artifacts/'+browser.browserType().name()+'-'+width+'-daily.png',fullPage:false});
  await go('dashboard');await bounded('#totalStudyTime');
  await page.screenshot({path:'browser-artifacts/'+browser.browserType().name()+'-'+width+'-home.png',fullPage:false});
  console.log('PASS '+browser.browserType().name()+' '+width+'x'+height);
 }finally{await context.close()}
}
(async()=>{
 fs.mkdirSync('browser-artifacts',{recursive:true});
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch({headless:true});
  try{for(const [w,h] of [[320,640],[390,844],[430,932],[1024,768],[1440,900]])await check(browser,w,h)}
  finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
