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
 assert.match(code,/\$\('yptImportClear'\)\.onclick=\(\)=>\{ocrBaseline=null;/);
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
