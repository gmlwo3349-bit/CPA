'use strict';
// Real Chromium Service Worker on an isolated local /CPA/ scope. No credentials or study records.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=process.cwd(),prefix='/CPA/';
const worker=fs.readFileSync('sw.js','utf8');
const version=JSON.parse(fs.readFileSync('version.json','utf8')).version;
const cacheName=worker.match(/const CACHE_NAME = '([^']+)'/)[1];
const required=['index.html','assets/v126-core.css','assets/v126-core.js','assets/v127-shadow.css','assets/v127-shadow.js','assets/v128-app.css','assets/v128-app.js','assets/v1287-analytics.css','assets/v1287-analytics.js'];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const csp="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'none'; object-src 'none'";
const oldName='cpa-pass-tracker-test-old';
const oldWorker="self.addEventListener('install',e=>e.waitUntil((async()=>{await caches.open('"+oldName+"');await self.skipWaiting()})()));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));";
let serveOld=false,failShell=false,queryShell=false,versionRequests=0;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',csp);
 if(u.pathname===prefix+'__probe.html'){res.setHeader('Content-Type',mime['.html']);return res.end('<!doctype html><title>Isolated PWA probe</title>')}
 if(u.pathname===prefix+'sw.js'){res.setHeader('Content-Type',mime['.js']);return res.end(serveOld?oldWorker:worker)}
 if(u.pathname===prefix+'version.json')versionRequests++;
 if(!u.pathname.startsWith(prefix)){res.statusCode=404;return res.end('outside scope')}
 const file=u.pathname.slice(prefix.length)||'index.html';
 if(file==='index.html'&&failShell){res.statusCode=503;return res.end('synthetic outage')}
 if(file==='index.html'&&u.searchParams.has('synthetic_callback')&&queryShell){res.setHeader('Content-Type',mime['.html']);return res.end('<!doctype html><title>synthetic callback</title>')}
 if(!/^[a-zA-Z0-9_./-]+$/.test(file)||file.split('/').includes('..')){res.statusCode=400;return res.end()}
 const full=path.join(root,file);
 if(!fs.existsSync(full)||!fs.statSync(full).isFile()){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(full).pipe(res);
});
async function register(page){
 await page.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready});
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:15000});
}
async function cacheSnapshot(page){return page.evaluate(async name=>{
 const keys=await caches.keys();const cache=await caches.open(name);
 return {keys,urls:(await cache.keys()).map(r=>new URL(r.url).pathname)};
},cacheName)}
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
   const snap=await cacheSnapshot(page);
   for(const file of required)assert.ok(snap.urls.includes(prefix+file),'missing precache '+file);
   assert.ok(snap.keys.includes('unrelated-test-cache'));
   assert.ok(!snap.urls.includes(prefix+'version.json'));
   console.log('PASS install: real worker controls scope and precaches app shell and eight UI assets');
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
   await ctx.setOffline(true);
   const versionOffline=await page.evaluate(async()=>{try{await fetch('./version.json');return false}catch{return true}});
   assert.equal(versionOffline,true);
   const offline=await ctx.newPage();await offline.goto(base+'index.html',{waitUntil:'domcontentloaded'});
   await offline.waitForSelector('body.cpa-v128-app',{timeout:15000});
   assert.equal(await offline.locator('meta[name=cpa-tracker-version]').getAttribute('content'),version);
   const css=await offline.evaluate(async()=>{const r=await fetch('./assets/v128-app.css');return r.ok&&(await r.text()).length>0});assert.equal(css,true);
   await ctx.setOffline(false);
   const resumed=await page.evaluate(async()=> (await (await fetch('./version.json')).json()).version);assert.equal(resumed,version);
   console.log('PASS offline shell and UI asset load; offline version failure; online recovery');
  }finally{await ctx.close()}
  const upgrade=await browser.newContext({serviceWorkers:'allow'});
  try{
   serveOld=true;const page=await upgrade.newPage();await page.goto(base+'__probe.html');
   await register(page);await page.evaluate(async()=>{await caches.open('unrelated-test-cache')});
   assert.ok((await page.evaluate(()=>caches.keys())).includes(oldName));
   serveOld=false;
   await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update()});
   await page.waitForFunction(async ([oldName,cacheName])=>{const keys=await caches.keys();return keys.includes(cacheName)&&!keys.includes(oldName)},[oldName,cacheName],{timeout:20000});
   const snap=await cacheSnapshot(page);assert.ok(snap.keys.includes('unrelated-test-cache'));for(const file of required)assert.ok(snap.urls.includes(prefix+file));
   console.log('PASS synthetic previous worker upgrades; obsolete app cache removed and unrelated cache retained');
  }finally{await upgrade.close()}
 }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close()});
