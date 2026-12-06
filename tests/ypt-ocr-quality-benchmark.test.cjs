'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const marker='<script id="yptScreenshotImportModule">';
const at=html.indexOf(marker);
assert.ok(at>=0,'OCR module exists');
const code=html.slice(at+marker.length,html.indexOf('</script>',at));
const first=code.indexOf(' function yptCompareOCR(');
const end=code.indexOf(' function yptRenderOCRQuality()',first);
assert.ok(first>=0&&end>first,'OCR comparison helper exists');
const compare=new Function(code.slice(first,end)+'return yptCompareOCR')();
const subjects=['세법','경제학','경영학','원가관리회계'];

test('Accurately matching studied subjects yields 100 percent',()=>{
 const x=compare({세법:125,경제학:60},{세법:125,경제학:60},subjects);
 assert.deepEqual([x.reference,x.exact,x.accuracy,x.mae],[2,2,100,0]);
});
test('Omitted subject is a false negative, zero entries excluded from denominator',()=>{
 const x=compare({세법:90},{세법:90,경제학:50},subjects);
 assert.deepEqual([x.reference,x.exact,x.missed,x.accuracy,x.mae],[2,1,1,50,25]);
});
test('Incorrect duration counts as mismatch with absolute-minute deviation',()=>{
 const x=compare({세법:90,경제학:70},{세법:100,경제학:45},subjects);
 assert.deepEqual([x.reference,x.exact,x.mismatched,x.mae],[2,0,2,17.5]);
});
test('Unexpected OCR subject appears as separate extra candidate',()=>{
 const x=compare({세법:60,원가관리회계:40},{세법:60},subjects);
 assert.deepEqual([x.reference,x.exact,x.unexpected,x.accuracy],[1,1,1,100]);
});
test('No reference study subjects returns unavailable accuracy rather than 100%',()=>{
 const x=compare({세법:90},{},subjects);
 assert.deepEqual([x.reference,x.accuracy,x.mae],[0,null,null]);
});
test('All reference subjects missing produces zero percent',()=>{
 const x=compare({}, {세법:30,경제학:50},subjects);
 assert.deepEqual([x.reference,x.exact,x.missed,x.accuracy,x.mae],[2,0,2,0,40]);
});
test('Computed comparison does not mutate baseline or verified values',()=>{
 const baseline={세법:80,경영학:20}, verified={세법:90,경제학:50};
 const b=JSON.stringify(baseline),v=JSON.stringify(verified);
 compare(baseline,verified,subjects);
 assert.equal(JSON.stringify(baseline),b);assert.equal(JSON.stringify(verified),v);
});
test('Quality score requires snapshot from an OCR image, not typed text',()=>{
 const reader=code.slice(code.indexOf(" $('yptReadImage').onclick="),code.indexOf(" $('yptImportClear').onclick="));
 assert.ok(reader.indexOf('ocrBaseline={version:currentVersion,values:{...parsed}};')>reader.indexOf('parse();'));
 assert.match(code,/captureVersion\+\+;ocrBaseline=null;/);
 assert.match(code,/\$\('yptImportClear'\)\.onclick=\(\)=>\{captureVersion\+\+;ocrBaseline=null;/);
});
test('Comparison requires explicit original-image review',()=>{
 const render=code.slice(code.indexOf(' function yptRenderOCRQuality()'),code.indexOf(" $('yptOCRQualityCheck')?.addEventListener"));
 assert.ok(render.includes("if(!$('yptReviewConfirmed').checked)"));
 assert.ok(render.includes("if(textDirty)"));
 assert.ok(render.includes("!ocrBaseline||ocrBaseline.version!==captureVersion"));
});
test('Read-only comparison does not persist reports or modify study logs',()=>{
 const render=code.slice(code.indexOf(' function yptRenderOCRQuality()'),code.indexOf(" $('yptOCRQualityCheck')?.addEventListener"));
 assert.ok(!render.includes("save("));
 assert.ok(!render.includes("state.logs="));
 assert.ok(!render.includes("queueCloudSave("));
 assert.ok(!render.includes("fetch("));
 assert.ok(!render.includes("innerHTML"));
 assert.ok(render.includes("textContent="));
});
test('Comparison UI is accessible and mounted in the review section',()=>{
 assert.match(html,/id="yptOCRQualityCheck"[^>]*aria-controls="yptOCRQualityReport"/);
 assert.match(html,/id="yptOCRQualityReport"[^>]*aria-live="polite"/);
});
test('Manual correction invalidates previously displayed measurement',()=>{
 assert.match(code,/function yptResetReview\(\)[\s\S]*?report\.hidden=true;/);
 assert.match(code,/parsed\[name\]=input\.value\.trim\(\)===''[^;]+;yptResetReview\(\);summary\(\)/);
});


// Exercise the real async handler, with synthetic deferred OCR promises and DOM stubs.
function deferred(){
 let resolve,reject;
 const promise=new Promise((a,b)=>{resolve=a;reject=b});
 return {promise,resolve,reject};
}
function raceHarness({load=async()=>{},recognize=async()=>({data:{text:'세법 02:00'}}),numeric=async()=>[]}={}){
 const nodes=new Map(),messages=[];
 const $=id=>{
  if(!nodes.has(id))nodes.set(id,{value:'',disabled:false,files:[{}],textContent:''});
  return nodes.get(id);
 };
 let workerLogger,reads=0,terminated=0,shows=0;
 const window={Tesseract:{createWorker:async(_l,_o,opts)=>{
  workerLogger=opts.logger;
  return {recognize:async()=>{reads++;return recognize()},terminate:async()=>{terminated++}};
 }}};
 const begin=code.indexOf(" $('yptReadImage').onclick=");
 const finish=code.indexOf(' // Local, temporary quality comparison',begin);
 const clearStart=code.indexOf(" $('yptImportClear').onclick=");
 const clearEnd=code.indexOf(" $('yptImportSave').onclick=",clearStart);
 const handlers=code.slice(begin,finish)+code.slice(clearStart,clearEnd);
 const api=new Function('$','window','loadOCR','yptNumericRecheck','status','yptShowNumericSuggestions', 
  'let captureVersion=0,parsed={},ocrBaseline=null,ocrCorrections=[],ocrWarnings=[],lastParsedText="",textDirty=false;'+
  'const yptPrepareCapture=async()=>({width:400,height:600}),yptBestText=r=>r.data.text,yptCaptureScore=()=>100;'+
  'const parse=()=>{parsed={세법:120}},yptClearNumericSuggestions=()=>{},showCorrections=()=>{},yptShowWarnings=()=>{},yptResetReview=()=>{},step=()=>{},render=()=>{};'+
  handlers+'return {replace:()=>{captureVersion++;},snapshot:()=>({captureVersion,parsed,ocrBaseline})};'
 )($,window,load,numeric,m=>messages.push(m),()=>{shows++});
 return {$,api,messages,run:()=>$('yptReadImage').onclick(),clear:()=>$('yptImportClear').onclick(),
  stats:()=>({reads,terminated,shows}),log:()=>workerLogger?.({status:'recognizing',progress:.5})};
}
test('Reset during OCR model loading cancels before recognition',async()=>{
 const gate=deferred(),h=raceHarness({load:()=>gate.promise});
 const run=h.run();h.clear();const n=h.messages.length;gate.resolve();await run;
 assert.equal(h.stats().reads,0);assert.equal(h.messages.length,n);
 assert.deepEqual(h.api.snapshot().parsed,{});
 assert.equal(h.$('yptReadImage').disabled,false);
});
test('Reset during full-page recognition discards late text and progress',async()=>{
 const gate=deferred(),started=deferred(),h=raceHarness({recognize:()=>{started.resolve();return gate.promise}});
 const run=h.run();await started.promise;h.clear();const n=h.messages.length;h.log();
 gate.resolve({data:{text:'세법 02:00',confidence:99}});await run;
 assert.equal(h.$('yptOcrText').value,'');assert.equal(h.api.snapshot().ocrBaseline,null);
 assert.deepEqual(h.api.snapshot().parsed,{});assert.equal(h.messages.length,n);
 assert.equal(h.stats().terminated,1);assert.equal(h.$('yptReadImage').disabled,false);
});
test('Reset while numeric OCR is pending suppresses stale suggestions',async()=>{
 const gate=deferred(),started=deferred(),h=raceHarness({numeric:()=>{started.resolve();return gate.promise}});
 const run=h.run();await started.promise;h.clear();const n=h.messages.length;
 gate.resolve([{subject:'세법',minutes:180}]);await run;
 assert.equal(h.stats().shows,0);assert.equal(h.api.snapshot().ocrBaseline,null);
 assert.equal(h.messages.length,n);assert.equal(h.stats().terminated,1);
});
test('Late failure after screenshot replacement cannot overwrite new status',async()=>{
 const gate=deferred(),started=deferred(),h=raceHarness({recognize:()=>{started.resolve();return gate.promise}});
 const run=h.run();await started.promise;h.api.replace();const n=h.messages.length;
 h.log();gate.reject(new Error('old image failed'));await run;
 assert.equal(h.messages.length,n);assert.equal(h.stats().terminated,1);
 assert.equal(h.$('yptReadImage').disabled,false);
});
test('Uninterrupted OCR still populates text and comparison baseline',async()=>{
 const h=raceHarness();await h.run();
 assert.equal(h.$('yptOcrText').value,'세법 02:00');
 assert.deepEqual(h.api.snapshot().ocrBaseline.values,{세법:120});
 assert.equal(h.stats().terminated,1);assert.equal(h.$('yptReadImage').disabled,false);
});


const sessionApi=new Function(code.slice(first,end)+'return {yptQualitySessionRecord,yptQualitySessionSummary}')();
const add=(samples,key,observed,verified)=>sessionApi.yptQualitySessionRecord(samples,key,compare(observed,verified,subjects));
test('Session accuracy and absolute error are weighted by reviewed subject count',()=>{
 const m=new Map();
 add(m,'2026-12-01',{세법:90},{세법:100});
 add(m,'2026-12-02',{세법:60,경제학:50,경영학:30},{세법:60,경제학:50,경영학:30});
 const x=sessionApi.yptQualitySessionSummary(m);
 assert.deepEqual([x.count,x.reference,x.exact,x.accuracy,x.mae],[2,4,3,75,2.5]);
});
test('Repeating a selected date replaces the earlier session sample',()=>{
 const m=new Map();
 add(m,'2026-12-01',{세법:60},{세법:90});
 add(m,'2026-12-01',{세법:90},{세법:90});
 const x=sessionApi.yptQualitySessionSummary(m);
 assert.deepEqual([x.count,x.reference,x.exact,x.mae],[1,1,1,0]);
});
test('Extra subject counts stay separate from reference error denominator',()=>{
 const m=new Map();
 add(m,'2026-12-01',{세법:50,경영학:99},{세법:60,경제학:30});
 const x=sessionApi.yptQualitySessionSummary(m);
 assert.deepEqual([x.unexpected,x.missed,x.mismatched,x.mae],[1,1,1,20]);
});
test('Empty or cleared session has unavailable accuracy',()=>{
 const m=new Map();
 add(m,'2026-12-01',{세법:60},{세법:60});m.clear();
 const x=sessionApi.yptQualitySessionSummary(m);
 assert.deepEqual([x.count,x.accuracy,x.mae],[0,null,null]);
});
test('Unreviewable samples do not enter session',()=>{
 const m=new Map();
 assert.equal(add(m,'invalid',{세법:60},{세법:60}),false);
 assert.equal(add(m,'2026-12-01',{세법:60},{}),false);
 assert.equal(m.size,0);
});
test('Session retains only per-date summary counts, not raw subject values',()=>{
 const m=new Map();
 add(m,'2026-12-01',{세법:60},{세법:75});
 assert.deepEqual(Object.keys(m.get('2026-12-01')).sort(),['reference','exact','missed','mismatched','unexpected','error'].sort());
});
test('Session aggregate UI is accessible and uses in-memory state only',()=>{
 assert.match(html,/id="yptOCRQualitySessionClear"[^>]*aria-controls="yptOCRQualitySessionReport"/);
 assert.match(html,/id="yptOCRQualitySessionReport"[^>]*aria-live="polite"/);
 const section=code.slice(code.indexOf(' const yptQualitySamples='),code.indexOf(" $('yptImportClear').onclick="));
 assert.ok(section.includes('yptQualitySamples.clear()'));
 assert.ok(section.includes('yptQualitySessionRecord(yptQualitySamples,date(),result)'));
 assert.doesNotMatch(section,/localStorage|sessionStorage|state\.logs\s*=|queueCloudSave\(|\bfetch\(/);
});
