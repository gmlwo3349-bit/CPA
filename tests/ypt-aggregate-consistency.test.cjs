'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const start=html.indexOf('function subjectLogSecondsForDate('),end=html.indexOf('function cpaRenderYptWeeklyArchive()',start);
assert.ok(start>=0&&end>start);
const make=(state,estimates={},reconcile=0)=>new Function('state','estimates','reconcile',
 'const YPT_DAILY_AUTO_FROM="2026-11-07";const cpaYptWeeklyMonthEstimates=()=>estimates;const cpaYptHasEstimatedMonth=m=>Object.hasOwn(estimates,m);const cpaYptNovReconciliation=m=>m==="2026-11"?reconcile:0;'+html.slice(start,end)+'return {yptRecordedMonths,yptCombinedDaySeconds,yptMonthSum,yptCombinedMonthSeconds};')(state,estimates,reconcile);
test('New month with subject records only is included in every cumulative view inventory',()=>{
 const api=make({logs:[{date:'2026-12-01',minutes:120}]});
 assert.deepEqual(api.yptRecordedMonths(),['2026-12']);
 assert.equal(api.yptMonthSum('2026-12'),7200);
});
test('Manual-only month and archive-only month are included, old subject-only month excluded',()=>{
 const api=make({logs:[{date:'2026-09-10',minutes:100}],yptDaily:[{date:'2026-11-06',seconds:1000}]},{'2026-10':3600});
 assert.deepEqual(api.yptRecordedMonths(),['2026-10','2026-11']);
 assert.equal(api.yptMonthSum('2026-10'),3600);
});
test('Manual daily total wins over same-date subject rows, including explicit zero',()=>{
 const api=make({yptDaily:[{date:'2026-12-01',seconds:3600},{date:'2026-12-02',seconds:0}],logs:[{date:'2026-12-01',minutes:45},{date:'2026-12-02',minutes:90},{date:'2026-12-03',minutes:30}]});
 assert.equal(api.yptCombinedDaySeconds('2026-12-02'),0);
 assert.equal(api.yptMonthSum('2026-12'),5400);
});
test('Exact month ignores stale monthly and archive totals',()=>{
 const api=make({yptExactMonths:['2026-10'],yptMonthly:{'2026-10':10000},yptDaily:[{date:'2026-10-01',seconds:2000}]},{'2026-10':3000});
 assert.equal(api.yptMonthSum('2026-10'),2000);
});
test('November residual stays monthly only',()=>{
 const api=make({yptDaily:[{date:'2026-11-08',seconds:3600}]},{},360);
 assert.equal(api.yptCombinedDaySeconds('2026-11-08'),3600);
 assert.equal(api.yptCombinedMonthSeconds('2026-11'),3600);
 assert.equal(api.yptMonthSum('2026-11'),3960);
});
test('Month inventory deduplicates all sources and does not mutate state',()=>{
 const s={yptMonthly:{'2026-11':3600,'invalid':99},yptExactMonths:['2026-12'],yptDaily:[{date:'2026-12-01',seconds:1800}],logs:[{date:'2026-12-01',minutes:20},{date:'2026-11-06',minutes:20}]};
 const before=JSON.stringify(s),api=make(s);
 assert.deepEqual(api.yptRecordedMonths(),['2026-11','2026-12']);
 assert.equal(JSON.stringify(s),before);
});
test('Dashboard, monthly history, trend, and diagnostics share inventory',()=>{
 assert.match(html,/const months=yptRecordedMonths\(\);/);
 assert.match(html,/const recordedMonths=yptRecordedMonths\(\);/);
 assert.match(html,/const yptMonths=yptRecordedMonths\(\);/);
 assert.match(html,/const actualMonths=typeof yptRecordedMonths==='function'\?yptRecordedMonths\(\):\[\];/);
});
