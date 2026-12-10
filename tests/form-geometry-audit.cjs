'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base='http://127.0.0.1:8765';
async function check(browser,width,height){
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<=780,serviceWorkers:'block',reducedMotion:'reduce'});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const page=await ctx.newPage(),caseName=browser.browserType().name()+'-'+width;
 const results=[],errors=[];
 try{
  await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('body.cpa-v128-app');
  const tabs=await page.locator('#tabs button[data-tab]').evaluateAll(a=>a.map(e=>e.dataset.tab));
  assert.ok(tabs.length>=10,'missing main navigation');
  const measure=async(tab,view)=>{
   // Open only visible, collapsed native details; never click save, restore or study controls.
   for(let depth=0;depth<8;depth++){
    const n=await page.evaluate(t=>{const root=document.getElementById(t);let count=0;
     for(const el of root.querySelectorAll('details:not([open])')){
      const sum=el.querySelector(':scope > summary');
      if(sum&&sum.getClientRects().length&&getComputedStyle(sum).visibility==='visible'){el.open=true;count++}
     }return count},tab);
    if(!n)break;
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   }
   const data=await page.evaluate(({tab,view})=>{
    const root=document.getElementById(tab);
    const selector='input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),select,textarea';
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
    const shown=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility==='visible'&&!e.closest('[hidden],.hidden')};
    const name=e=>e.id||e.getAttribute('name')||e.getAttribute('aria-label')||e.tagName.toLowerCase();
    const fields=[...root.querySelectorAll(selector)].filter(shown),buttons=[...root.querySelectorAll('button')].filter(shown);
    const findings=[],seen=new Set();
    const push=(type,ids,metrics)=>{const key=type+':'+ids.join(',');if(!seen.has(key)){seen.add(key);findings.push({type,ids,metrics})}};
    const outside=e=>{const r=rect(e);return r.x< -2||r.x+r.w>innerWidth+2};
    for(const el of [...fields,...buttons])if(outside(el)&&!el.closest('.table-wrap,[role=table],table'))push('viewport-overflow',[name(el)],rect(el));
    let pairs=0;
    // Compare only one-field peer cells in the same visual row. Mixed textarea height is intentional.
    const parents=new Set();
    for(const field of fields){let cell=field.parentElement;for(let i=0;i<3&&cell&&cell!==root;i++,cell=cell.parentElement){const group=cell.parentElement;if(group&&/grid|flex/.test(getComputedStyle(group).display))parents.add(group)}}
    for(const group of parents){
     const cells=[...group.children].map(cell=>{
      const controls=(cell.matches(selector)?[cell]:[...cell.querySelectorAll(selector)]).filter(shown);
      if(controls.length!==1)return null;
      const el=controls[0],label=el.labels?.[0]||[...cell.querySelectorAll('label')].find(shown)||(cell.matches('label')?cell:null);
      if(!label||!shown(label))return null;
      return {el,field:rect(el),cell:rect(cell),label:rect(label)};
     }).filter(Boolean);
     for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){
      const a=cells[i],b=cells[j];if(Math.abs(a.cell.y-b.cell.y)>2||Math.abs(a.cell.x-b.cell.x)<2)continue;
      const ids=[name(a.el),name(b.el)],dy=Math.abs(a.field.y-b.field.y),dh=Math.abs(a.field.h-b.field.h);
      pairs++;
      if(dy>2)push('field-top-offset',ids,{dy:Math.round(dy*10)/10,a:a.field,b:b.field});
      if(dh>2&&a.el.tagName!=='TEXTAREA'&&b.el.tagName!=='TEXTAREA')push('single-line-height',ids,{dh:Math.round(dh*10)/10,a:a.field,b:b.field});
     }
    }
    return {tab,view,fields:fields.length,buttons:buttons.length,pairs,findings};
   },{tab,view});
   results.push(data);
   // A viewport screenshot plus computed geometry, with no real user state.
   await page.evaluate(()=>scrollTo(0,0));
   await page.screenshot({path:'browser-artifacts/form-audit-'+caseName+'-'+tab+'-'+view+'.png',fullPage:false,timeout:8000});
  };
  for(const tab of tabs){
   try{
    // Use actual navigation handler, not direct class manipulation.
    await page.locator('#tabs button[data-tab="'+tab+'"]').evaluate(el=>el.click());
    await page.waitForFunction(t=>!document.getElementById(t).classList.contains('hidden'),tab,{timeout:5000});
    await measure(tab,'default');
    // Explicit non-mutating subnavigation only, not arbitrary role=button.
    const subSelectors=tab==='aiQuestions'?['[data-bank-tab]']:tab==='analytics'?['[data-v76-open]']:[];
    for(const sel of subSelectors){
     const n=await page.locator('#'+tab+' '+sel).count();
     for(let i=0;i<n;i++){
      const el=page.locator('#'+tab+' '+sel).nth(i);if(!await el.isVisible())continue;
      await el.evaluate(e=>e.click());await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      await measure(tab,'sub-'+i);
     }
    }
   }catch(e){errors.push({tab,error:String(e).slice(0,300)})}
  }
  const fields=results.reduce((s,x)=>s+x.fields,0),pairs=results.reduce((s,x)=>s+x.pairs,0),findings=results.flatMap(x=>x.findings.map(f=>({...f,tab:x.tab,view:x.view})));
  const report={caseName,tabs,views:results,errors};
  fs.writeFileSync('browser-artifacts/form-audit-'+caseName+'.json',JSON.stringify(report,null,2));
  console.log('FORM AUDIT '+JSON.stringify({caseName,tabs:tabs.length,views:results.length,fields,pairs,findings:findings.length,errors}));
  for(const f of findings)console.log('FORM FINDING '+JSON.stringify({caseName,tab:f.tab,view:f.view,type:f.type,ids:f.ids,metrics:f.metrics}));
  assert.equal(errors.length,0,JSON.stringify(errors));
  assert.equal(new Set(results.map(x=>x.tab)).size,tabs.length,'all top-level tabs must be visited');
  assert.ok(fields>0,'no visible fields measured');
  // Final v130 gate: do not merely report remaining geometry issues.
  assert.equal(findings.length,0,JSON.stringify(findings));
 }finally{await ctx.close()}
}
(async()=>{
 fs.mkdirSync('browser-artifacts',{recursive:true});
 const failures=[];
 for(const engine of [chromium,webkit]){
  const b=await engine.launch({headless:true});try{
   for(const [w,h] of [[320,640],[390,844],[430,932],[1024,768],[1440,900]])try{await check(b,w,h)}catch(e){failures.push(engine.name()+'-'+w+': '+String(e))}
  }finally{await b.close()}
 }
 assert.deepEqual(failures,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
