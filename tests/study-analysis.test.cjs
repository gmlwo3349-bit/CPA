'use strict';
const test=require('node:test'),a=require('node:assert/strict'),F=require('../assets/final-note.js');
const day='2026-12-28',date='2026-12-27';
const item={id:'1',subject:'세법',statement:'10%가 아니다.',explanation:'다만 5%는 제외',memo:'qa@example.org',token:'private',
 reviewHistory:[{date:'2026-12-23',result:'정답',schedule:'legacy'},
 {date:'2026-12-24',result:'오답',schedule:'v72'},
 {date:'2026-12-25',result:'오답',schedule:'v72'},
 {date:'2026-12-26',result:'헷갈림',schedule:'v72'},
 {date,schedule:'practice-v80',result:'정답',wrongAttempts:2,correctAttempts:1,attempts:3,
 camoConfidenceV1:{level:'high',extra:'private'},camoTimingV1:{totalMs:700}}],
 camoReviewClosingV1:{[day]:{first:{day,result:'오답'},retry:{day,result:'정답'}}},
 camoClosing:{first:{day,result:'오답'}}};
test('separate channels and mirrored closing, correction, rate, partial data',()=>{
 const snap=JSON.stringify(item),[r]=F.study([item,item],day);
 const s=r.stats;
 a.equal(s.wrong,5);a.equal(s.accuracy,3/9);a.equal(s.bucket,'5+');
 a.equal(s.byKind.practice.wrong,2);a.equal(s.wrongDays.length,4);
 a.ok(s.relapse&&s.corrected);a.equal(r.history.length,7);
 a.equal(F.study([item], '2026-12-25')[0].stats.streakDays,2);
 a.equal(JSON.stringify(item),snap);
 const [partial]=F.study([{...item,reviewHistory:[{date,schedule:'practice-v80',attempts:6,wrongAttempts:2}]}],date);
 a.equal(partial.stats.accuracy,null);a.equal(partial.stats.wrong,2);
 a.equal(partial.stats.corrected,null);
});
test('analysis export is independent, allowlisted, linked and bounded',()=>{
 const bank=F.study([item,{...item,id:'2'}],day);
 const data=F.analysis(bank),r=data.items[0];
 a.equal(data.format,'cpa-study-analysis-v1');a.equal(r.history.length,5);
 a.equal(r.history[2].confidence,'high');a.equal(r.history[2].totalMs,700);
 a.deepEqual(data.related[r.relatedGroup],['1','2']);
 a.equal(F.analysis(bank,true).items[0].history.length,7);
 a.doesNotMatch(JSON.stringify(data),/private|example.org/);
 a.equal(r.statement,item.statement);a.equal(r.explanation,item.explanation);
 a.throws(()=>F.parse(data,bank));
});
test('inclusive ranges, optional unsure, diverse budget and stable IDs',()=>{
 const bank=F.study([item,{...item,id:'2'},{...item,id:'3',subject:'경제학'},
  {id:'4',statement:'확인',reviewHistory:[{date,result:'헷갈림'}]}],day);
 a.equal(F.range(bank,day,day).length,3);
 a.equal(F.recall(bank,date).length,3);a.equal(F.recall(bank,date,true).length,4);
 a.deepEqual(F.session(bank,1).slice(0,2).map(r=>r.id),['1','3']);
 a.equal(F.session(bank,0).length,4);
});
test('large synthetic bank',()=>{
 const data=Array.from({length:10000},(_,i)=>({...item,id:String(i),chapter:String(i%80),statement:'기준 '+i}));
 const start=performance.now(),bank=F.study(data,day);
 a.equal(F.session(F.recall(bank,date),10).length>0,true);
 a.equal(F.analysis(bank).items.length,10000);
 console.log('10000 study, recall, JSON ms',Math.round(performance.now()-start));
});
