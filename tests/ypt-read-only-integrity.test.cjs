'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const marker='<script id="yptScreenshotImportModule">',start=html.indexOf(marker);
assert.ok(start>=0,'YPT module exists');
const src=html.slice(start+marker.length,html.indexOf('</script>',start));
function pick(a,b){const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,a);return src.slice(i,j)}
const logic=pick(' function yptCanonicalSubject(',' function yptImportSafety(')+
 pick(' function yptIntegrityFindings(',' function yptRenderIntegrity()');
const scan=new Function("const source='열품타 캡처';"+logic+'return yptIntegrityFindings')();
const date='2026-12-06',entry=(day,subject,minutes,source)=>({date:day,subject,minutes,source});
test('No records yields clean result',()=>{
 const r=scan([],date);assert.equal(r.count,0);assert.equal(r.minutes,0);assert.equal(r.findings.length,0);
});
test('Normal subject records sum without false positives',()=>{
 const r=scan([entry(date,'세법',160,'열품타 캡처'),entry(date,'재무관리',140,'열품타 캡처')],date);
 assert.equal(r.minutes,300);assert.equal(r.findings.length,0);
});
test('Two imported logs for one subject are flagged but not changed',()=>{
 const logs=[entry(date,'세법',35,'열품타 캡처'),entry(date,'세법',100,'열품타 캡처')];
 const before=JSON.stringify(logs);const r=scan(logs,date);
 assert.ok(r.findings.some(x=>x.kind==='duplicate'));assert.equal(JSON.stringify(logs),before);
});
test('Alias subjects count together for duplicate check',()=>{
 const r=scan([entry(date,'경영학',50,'열품타 캡처'),entry(date,'일반경영',70,'열품타 캡처')],date);
 assert.ok(r.findings.some(x=>x.kind==='duplicate'));
});
test('Manual or timer log with imported YPT signals possible overlap only',()=>{
 const r=scan([entry(date,'상법',120,'열품타 캡처'),entry(date,'기업법',90,'트래커 타이머')],date);
 assert.ok(r.findings.some(x=>x.kind==='overlap'));
 assert.ok(!r.findings.some(x=>x.kind==='duplicate'));
});
test('Multiple manual sessions are allowed',()=>{
 const r=scan([entry(date,'세법',30,'수기'),entry(date,'세법',45,'트래커 타이머')],date);
 assert.equal(r.findings.length,0);
});
test('Daily total over 1440 minutes flagged',()=>{
 const r=scan([entry(date,'세법',950,'수기'),entry(date,'경제학',600,'수기')],date);
 assert.ok(r.findings.some(x=>x.kind==='overflow'));
});
test('24h exactly is not overflow',()=>{
 const r=scan([entry(date,'세법',1000,'수기'),entry(date,'경제학',440,'수기')],date);
 assert.ok(!r.findings.some(x=>x.kind==='overflow'));
});
test('Negative, missing or nonnumeric values flagged',()=>{
 const logs=[entry(date,'세법',-10,'수기'),entry(date,'경제학',null,'수기'),entry(date,'재무관리','abc','수기')];
 const r=scan(logs,date);assert.equal(r.invalid,3);assert.equal(r.minutes,0);
});
test('Other dates excluded',()=>{
 const r=scan([entry('2026-12-05','세법',130,'열품타 캡처')],date);
 assert.equal(r.count,0);assert.equal(r.minutes,0);
});
test('Result UI uses safe textContent, no automatic repair or save call',()=>{
 const view=pick(' function yptRenderIntegrity(){',' function existing(n)');
 assert.match(view,/\.textContent=/);
 assert.ok(!view.includes('innerHTML='));
 assert.ok(!view.includes('save('));
 assert.ok(!view.includes('state.logs='));
 assert.match(html,/id="yptIntegrityScan"/);
});
test('Date change hides outdated scan',()=>{
 const listener=pick(" $('yptIntegrityScan')?.addEventListener", ' function existing(n)');
 assert.match(listener,/yptImportDate/);
 assert.match(listener,/yptIntegrityReport'\)\.hidden=true/);
});
