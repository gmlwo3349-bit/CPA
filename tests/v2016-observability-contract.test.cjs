'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8'),camo=fs.readFileSync('assets/camo-v1.js','utf8'),sw=fs.readFileSync('sw.js','utf8');
const between=(s,b,e)=>s.slice(s.indexOf(b),s.indexOf(e,s.indexOf(b)+1));
test('observer hooks capture only successful review and original registration before rebalance',()=>{
 const regular=between(html,'function recordReview(result)','function showReviewFeedback');
 const closing=between(camo,'function record(selected,choice)','window.cpaClosingSync=refresh');
 for(const [s,hook] of [[regular,'regularSaved'],[closing,'closingSaved']]){
  a.ok(s.includes('if(!save())'));
  a.ok(s.indexOf(hook)>s.indexOf('if(!save())'));
  a.ok(s.indexOf(hook)>s.indexOf('return',s.indexOf('if(!save())')));
 }
 const create=between(html,'const m={id:\'M-\'+Date.now()', 'v73RestoreDraft();');
 a.match(create,/originalDue=m\.nextReview[\s\S]*v82ScheduleOne\(m\)[\s\S]*if\(!save\(\)\)[\s\S]*registered.*originalDue/);
 a.doesNotMatch(regular+closing,/await\s+.*(?:Obs|Saved)|\.then\(.*save/);
});
test('app entry and offline shell load both read-only observability modules',()=>{
 const timing='./assets/review-observability-timing.js',stats='./assets/review-observability.js';
 a.ok(html.includes('id="reviewObservability"'));
 a.ok(html.includes("['reviewObservability','review']"));
 a.ok(html.includes(timing)&&html.includes(stats));
 a.ok(html.indexOf(timing)<html.indexOf(stats));
 a.ok(sw.includes(timing.slice(2))&&sw.includes(stats.slice(2)));
 a.ok(html.includes('content="'+JSON.parse(fs.readFileSync('version.json','utf8')).version+'" name="cpa-tracker-version"'));
});

test('Champion scheduler, priority, quotas, closing rules, and cloud save entrypoints match pinned baseline',()=>{
 const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
 // V206.0.0 updated v82Target; V206.0.3 updates pushCloudState to return metadata-only (user_id,updated_at) on conditional updates. Scheduler, quotas, storage and closing pins stay unchanged.
 const keys=[["html", "const V72_OFFSETS=", "function v72ProgressLabel", "d7ddda5d33141b60a266369f71633435576de1aa3e93827005ba65088228831f"], ["html", "function v82Target(", "function v82RefreshControls", "1ef2c694bccf5465d97f0c0151c3904f7b92a6f001ceef38f4a6c5e17a1d1df3"], ["html", "function save(){", "function esc(", "5d4d775a408bbecfeb025a565e7d91e4402c8d576c69859908bac45f10b44661"], ["html", "function mergeCloudState(", "function cpaV79SaveIndicator(", "c193108edc20f23f29184a12f56eac14cdf7a3436d123a857c0713c0c8340d23"], ["html", "async function pushCloudState(", "async function pullCloudState(", "be348d56d8e891fa1dc707bef472669698308bbde0429f67f11f3f1526e6ba00"], ["camo", "(function(){", " window.CPA_CAMO=API;", "9622b81dcd90fc0d7c78fdfc5f67b906c4a243602520213cf83c1effceb4c2a2"]];
 for(const [source,from,to,sha] of keys){
  const section=between({html,camo}[source],from,to);
  a.equal(hash(section),sha,from);
 }
});
