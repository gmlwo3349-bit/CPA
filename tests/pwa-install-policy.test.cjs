'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
const name=source.match(/const CACHE_NAME = '([^']+)'/)[1];
const scope='https://example.test/CPA/',old='cpa-pass-tracker-test-prior',other='unrelated-cache';
const required=['index.html','assets/review-coverage.js','assets/practice208.css','assets/practice208.js','assets/practice208-ui.js','assets/learning-quality.js','assets/final-note.css','assets/final-note.js','assets/final-note-ui.js','assets/v126-core.css','assets/v126-core.js','assets/v127-shadow.css','assets/v127-shadow.js','assets/v128-app.css','assets/v128-app.js','assets/v1287-analytics.css','assets/v1287-analytics.js','assets/v1289-evidence-core.js','assets/camo-v1.js','assets/v2012-topics.js','assets/v2043-similar.js','assets/camo-review-timing.js','assets/camo-calibration.js','assets/camo-uncertainty.js','assets/camo-knowledge.js','assets/camo-review-cost.js','assets/camo-research-statistics.js','assets/camo-research-dashboard.js','assets/camo-exam-optimization.js','assets/camo-shadow-compare.js','assets/v2013-allocator.js','assets/v2013-allocator-ui.js','assets/v2014-prediction.js','assets/v2014-prediction-ui.js','assets/v2015-strategy.js','assets/v2015-study.js','assets/v2015-strategy-ui.js','assets/review-observability-timing.js','assets/review-observability.js','assets/review-observability.css'];
const abs=x=>new URL(x,scope).href;
function harness({active=true,fail='',mode='http',existing=false,incomplete=false}={}){
 const buckets=new Map([[old,new Map([[abs('index.html'),{old:true}]])],[other,new Map()]]);
 if(existing)buckets.set(name,new Map(required.filter(x=>!incomplete||x!=='assets/v128-app.js').map(x=>[abs(x),{prior:true}])));
 const handlers={},requests=[],deleted=[];let skipped=0,claimed=0,writes=0;
 const caches={
  has:async n=>buckets.has(n),keys:async()=>[...buckets.keys()],
  delete:async n=>{deleted.push(n);return buckets.delete(n)},
  open:async n=>{
   if(!buckets.has(n))buckets.set(n,new Map());
   const bucket=buckets.get(n);
   return {match:async k=>bucket.get(k),put:async(k,v)=>{
    if(k===abs(fail)&&mode==='put')throw Error('synthetic quota failure');
    writes++;bucket.set(k,v);
   }};
  }
 };
 const self={registration:{scope,active:active?{}:null},clients:{claim:async()=>{claimed++}},skipWaiting:async()=>{skipped++},addEventListener:(k,f)=>handlers[k]=f};
 const fetch=async url=>{
  requests.push(url);
  const p=new URL(url).pathname.split('/CPA/')[1];
  if(p===fail&&mode==='network')throw Error('synthetic network failure');
  const type=p.endsWith('.html')?'text/html':p.endsWith('.css')?'text/css':p.endsWith('.js')?'application/javascript':'application/octet-stream';
  return {ok:!(p===fail&&mode==='http'),headers:{get:()=>p===fail&&mode==='mime'?'text/html':type}};
 };
 vm.runInNewContext(source,{self,caches,fetch,URL,Response});
 async function run(event){let promise;handlers[event]({waitUntil:p=>{promise=p}});assert.ok(promise);return promise}
 return {buckets,requests,deleted,run,stats:()=>({skipped,claimed,writes})};
}
test('complete install caches every required resource before skipWaiting; activate alone removes old release',async()=>{
 const h=harness();await h.run('install');
 for(const p of required)assert.ok(h.buckets.get(name).has(abs(p)),p);
 assert.equal(h.stats().skipped,1);assert.ok(h.buckets.has(old));
 await h.run('activate');assert.ok(!h.buckets.has(old));assert.ok(h.buckets.has(other));assert.equal(h.stats().claimed,1);
});
for(const [mode,fail] of [['http','index.html'],['http','assets/v128-app.js'],['http','assets/camo-review-timing.js'],['http','assets/review-observability-timing.js'],['mime','assets/review-observability.css'],['network','assets/practice208-ui.js'],['network','assets/learning-quality.js'],['network','assets/final-note.css'],['http','assets/final-note.js'],['mime','assets/final-note-ui.js'],['network','assets/v126-core.css'],['mime','assets/v1287-analytics.js'],['put','assets/v128-app.css']]){
 test('required '+mode+' failure at '+fail+' rejects candidate and keeps old release',async()=>{
  const h=harness({mode,fail});await assert.rejects(h.run('install'));
  assert.equal(h.stats().skipped,0);assert.ok(!h.buckets.has(name));assert.ok(h.buckets.has(old));assert.ok(h.buckets.has(other));
  assert.deepEqual(h.deleted,[name]);
 });
}
test('optional icon failure does not reject complete executable shell',async()=>{
 const h=harness({fail:'icon.svg'});await h.run('install');
 assert.equal(h.stats().skipped,1);for(const p of required)assert.ok(h.buckets.get(name).has(abs(p)));
});
test('same-namespace reinstallation leaves complete active cache unchanged without fetching',async()=>{
 const h=harness({existing:true,fail:'assets/v128-app.js'});await h.run('install');
 assert.equal(h.requests.length,0);assert.equal(h.stats().writes,0);assert.equal(h.stats().skipped,1);assert.ok(h.buckets.get(name).get(abs('index.html')).prior);
});
test('same-namespace incomplete active cache rejects without deleting or rewriting it',async()=>{
 const h=harness({existing:true,incomplete:true});await assert.rejects(h.run('install'));
 assert.equal(h.requests.length,0);assert.equal(h.stats().writes,0);assert.equal(h.stats().skipped,0);assert.ok(h.buckets.has(name));assert.ok(h.buckets.has(old));assert.deepEqual(h.deleted,[]);
});
