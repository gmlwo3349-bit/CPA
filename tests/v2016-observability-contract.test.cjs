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
 const keys=[["html", "const V72_OFFSETS=", "function v72ProgressLabel", "06974e6daff25f0408229497758a708871ada31738a3bb2916edb43a5b4cbef6"], ["html", "function v82Target(", "function v82RefreshControls", "f1f998e3430a6a42963c1c7eaffde3b819b200057d7d6dca3a563e7641e30519"], ["html", "function save(){", "function esc(", "5d4d775a408bbecfeb025a565e7d91e4402c8d576c69859908bac45f10b44661"], ["html", "function mergeCloudState(", "function cpaV79SaveIndicator(", "c193108edc20f23f29184a12f56eac14cdf7a3436d123a857c0713c0c8340d23"], ["html", "async function pushCloudState(", "async function pullCloudState(", "f833313686dded98e5852332dcd7bde498bb332373c17fa71c3be8aff0c311c0"], ["camo", "(function(){", " window.CPA_CAMO=API;", "9622b81dcd90fc0d7c78fdfc5f67b906c4a243602520213cf83c1effceb4c2a2"]];
 for(const [source,from,to,sha] of keys){
  let section=between({html,camo}[source],from,to);
  if(from==='function v82Target('){
   // V201.6.2: permit only the approved importance-neutral scoring and matching explanation edits.
   a.equal(hash(section),'7c116748d2084e6a19ac70aff08378232d96e292f60cbad733ef6ccc2040d4fb');
   const restore=[
  [
    "   +(m.memoryPlan?.recovery?8:0);",
    "   +(m.importance==='상'?10:m.importance==='중'?5:0)\n   +(m.memoryPlan?.recovery?8:0);"
  ],
  [
    " if(h.unsure30)parts.push('헷갈림 '+h.unsure30+'회');",
    " if(h.unsure30)parts.push('헷갈림 '+h.unsure30+'회');if(m.importance==='상')parts.push('중요도 상');"
  ],
  [
    " · 예정일·복습 결과 기준",
    " · 예정일·중요도 기준"
  ]
];
   for(const [after,before] of restore){
    a.equal(section.split(after).length,2,'expected exactly one approved edit');
    section=section.replace(after,before);
   }
  }
  a.equal(hash(section),sha,from);
 }
});
