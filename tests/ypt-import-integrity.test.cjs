'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const marker='<script id="yptScreenshotImportModule">';
const start=html.indexOf(marker);
assert.ok(start>=0,'YPT screenshot import module exists');
const sourceCode=html.slice(start+marker.length,html.indexOf('</script>',start));
const h0=sourceCode.indexOf(' function yptCanonicalSubject(');
const h1=sourceCode.indexOf(' function existing(n)',h0);
assert.ok(h0>=0&&h1>h0,'Safety helpers exist');
const helperCode=sourceCode.slice(h0,h1);
const api=new Function("const source='열품타 캡처';const $=()=>({checked:false});"+helperCode+
 'return {yptImportSafety,yptCanonicalSubject}')();
const day='2026-12-06';
const row=(name,minutes)=>({name,minutes});
const log=(date,subject,minutes,source='열품타 캡처')=>({date,subject,minutes,source});
const audit=(logs,selected,date=day)=>api.yptImportSafety(logs,date,selected);

test('New capture adds minutes without touching prior logs',()=>{
 const logs=[log('2026-12-05','세법',90,'수기')];
 const before=JSON.stringify(logs);
 const result=audit(logs,[row('재무관리',200)]);
 assert.equal(result.projectedDaily,200);
 assert.deepEqual(result.duplicatedImports,[]);
 assert.equal(JSON.stringify(logs),before);
});
test('Single existing capture is replaced, not accumulated',()=>{
 const result=audit([log(day,'세법',150)],[row('세법',180)]);
 assert.equal(result.projectedDaily,180);
 assert.equal(result.existingMinutes,0);
});
test('Manual entry for same subject must block capture import',()=>{
 const result=audit([log(day,'세법',90,'수기')],[row('세법',210)]);
 assert.deepEqual(result.blocked,['세법']);
 assert.equal(result.projectedDaily,90);
});
test('Timer data for same subject must block capture import',()=>{
 const result=audit([log(day,'경제학',125,'트래커 타이머')],[row('경제학',130)]);
 assert.deepEqual(result.blocked,['경제학']);
 assert.equal(result.incomingMinutes,0);
});
test('Two existing capture logs cannot be silently overwritten',()=>{
 const result=audit([log(day,'세법',40),log(day,'세법',110)],[row('세법',160)]);
 assert.deepEqual(result.duplicatedImports,['세법']);
 assert.equal(result.projectedDaily,150);
});
test('Old 일반경영 entry conflicts with 경영학 import',()=>{
 const result=audit([log(day,'일반경영',100,'수기')],[row('경영학',105)]);
 assert.deepEqual(result.blocked,['경영학']);
 assert.equal(api.yptCanonicalSubject('일반경영'),'경영학');
});
test('One 기업법 capture can be recognized as 상법 for replacement',()=>{
 const result=audit([log(day,'기업법',90)],[row('상법',110)]);
 assert.equal(result.projectedDaily,110);
});
test('A projected day over 24h is detected',()=>{
 const result=audit([log(day,'재무회계',950,'수기')],[row('세법',600)]);
 assert.equal(result.projectedDaily,1550);
 assert.ok(result.projectedDaily>1440);
});
test('Exactly 24h is not mistaken for an overflow',()=>{
 const result=audit([log(day,'재무회계',1000,'수기')],[row('세법',440)]);
 assert.equal(result.projectedDaily,1440);
});
test('Existing records for a different date stay untouched',()=>{
 const result=audit([log('2026-12-05','세법',400)],[row('세법',180)]);
 assert.equal(result.projectedDaily,180);
});
test('One blocked subject and one new subject are accounted separately',()=>{
 const result=audit([log(day,'세법',60,'수기')],[row('세법',180),row('경제학',100)]);
 assert.deepEqual(result.blocked,['세법']);
 assert.equal(result.projectedDaily,160);
});
test('Review checkbox is mandatory before any log mutation',()=>{
 assert.match(html,/id="yptReviewConfirmed"/);
 const save=sourceCode.slice(sourceCode.indexOf(" $('yptImportSave').onclick="));
 const gate=save.indexOf("if(!$('yptReviewConfirmed').checked)");
 const mutate=save.indexOf('const priorLogs=');
 assert.ok(gate>=0&&mutate>gate);
 assert.ok(save.indexOf('safety.duplicatedImports.length')<mutate);
 assert.ok(save.indexOf('safety.projectedDaily>1440')<mutate);
});
test('Changing an input resets the acknowledgement',()=>{
 assert.match(sourceCode,/input\.addEventListener\('input',\(\)=>\{parsed\[name\]=[^;]+;yptResetReview\(\);summary\(\)/);
 assert.match(sourceCode,/yptImportDate'\)\.addEventListener\('change',\(\)=>\{yptResetReview\(\);summary\(\)/);
});
test('Clearing the photo discards provisional OCR results',()=>{
 assert.match(sourceCode,/else\{parsed=\{\};ocrCorrections=\[\];ocrWarnings=\[\];showCorrections\(\);yptShowWarnings\(\);yptResetReview\(\);lastParsedText='';textDirty=false;/);
});

test('Stale OCR results are discarded when another screenshot is selected',()=>{
 assert.match(sourceCode,/captureVersion\+\+;/);
 const read=sourceCode.slice(sourceCode.indexOf(" $('yptReadImage').onclick="),sourceCode.indexOf(" $('yptImportClear').onclick="));
 assert.ok(read.includes('const currentVersion=captureVersion'));
 assert.ok(read.includes('if(currentVersion!==captureVersion)'));
 const beforeWrite=read.slice(0,read.indexOf("$('yptOcrText').value=chosen"));
 assert.ok(beforeWrite.includes('if(currentVersion!==captureVersion)'));
 assert.ok(read.includes('yptNumericRecheck(ocrWorker,prepared,first?.data,currentVersion)'));
});
