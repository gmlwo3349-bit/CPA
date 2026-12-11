'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html'),app=read('assets/v128-app.css'),analytics=read('assets/v1287-analytics.css');
const media=(width,selector)=>[...app.matchAll(new RegExp('^@media\\(max-width:'+width+'px\\)\\{\\r?\\n([\\s\\S]*?)^\\}', 'gm'))]
 .map(match=>match[1]).find(block=>block.includes(selector));
const mobile=media(780,'#yptFileLabel'),tiny=media(360,'#daily .ypt-final-actions');
const chart=analytics.slice(analytics.lastIndexOf('/* C3:'));
test('Mobile KPI retains all three unique metric bindings and narrow layout',()=>{
 for(const id of ['weekStudyHours','monthStudyHours','totalStudyTime'])assert.equal(html.split('id="'+id+'"').length,2);
 assert.match(mobile,/\.cpa-home-times \.metric strong\{\s*font-size:20px!important/);
 assert.match(mobile,/\.cpa-home-times \.metric:last-child strong\{\s*font-size:18px!important/);
 assert.match(mobile,/\.cpa-home-times \.metric:last-child\{\s*grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.4fr\)/);
});
test('Mobile KPI changes are scoped without modifying metric visibility or values',()=>{
 assert.match(mobile,/\.cpa-home-times \.metric strong\{[^}]*font-variant-numeric:tabular-nums;\s*overflow-wrap:anywhere/);
 for(const block of [mobile,tiny])assert.doesNotMatch(block,/(?:^|[;{\n])\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|content\s*:)/m);
});
test('OCR mobile controls use 16px input typography and 44px touch dimensions',()=>{
 assert.match(mobile,/\.ypt-import-table input\[type=number\]\)\{\s*font-size:16px!important;\s*min-height:44px/);
 assert.match(mobile,/\.ypt-final-actions\) > button\{\s*min-height:44px/);
 assert.match(mobile,/#yptReviewConfirmed\{\s*flex:0 0 auto;\s*width:20px;\s*height:20px/);
});
test('OCR confirmation controls and record safety gates retain unique DOM IDs',()=>{
 for(const id of ['yptImportDate','yptExpectedTotal','yptReviewConfirmed','yptOcrConfirm','yptImportSave','yptImportClear','yptIntegrityScan','yptOCRQualityCheck','yptOCRQualitySessionClear'])assert.equal(html.split('id="'+id+'"').length,2,id);
 assert.match(html,/id="yptReviewConfirmed"/);
 assert.match(html,/id="yptImportSave"/);
});
test('Tiny viewport keeps save/reset in separate rows and wraps long file names',()=>{
 assert.match(tiny,/\.ypt-final-actions\{\s*grid-template-columns:minmax\(0,1fr\)/);
 assert.match(mobile,/#yptFileLabel\{\s*overflow-wrap:anywhere/);
});
test('Small chart layout wraps full subject labels without changing legend data',()=>{
 assert.match(chart,/@media\(max-width:430px\)/);
 assert.match(chart,/\.cpa-viz-donut-body\{flex-direction:column;align-items:stretch\}/);
 assert.match(chart,/\.cpa-viz-legend-name\{white-space:normal;overflow-wrap:anywhere;text-overflow:clip\}/);
});
