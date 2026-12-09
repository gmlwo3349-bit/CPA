'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-transfer.js');
const items=[{id:'a',statement:'원본 선지',subject:'세법',subsubject:'기타',reviewHistory:[{date:'2026-01-01',result:'정답'}]}];
const v={id:'v',sourceId:'a',sourceStatement:'원본 선지',statement:'변형 선지',answer:'X',explanation:'합성 근거',verified:true,reviewer:'fixture',reference:'synthetic',revision:'r1',verifiedOn:'2026-01-02',effectiveFrom:'2026-01-01',effectiveThrough:'2026-12-31'};
const a={variantId:'v',day:'2026-01-03',revision:'r1',statement:'변형 선지',choice:'X',feedbackBefore:false};
test('requires caller-reviewed exact source, evidence, revision and validity window; no mutation',()=>{
 const before=JSON.stringify({items,v}),day='2026-01-04';
 assert.equal(api.eligible(items,[v],day).length,1);
 for(const patch of [{verified:false},{reviewer:''},{reference:''},{explanation:''},{revision:''},{answer:'?'},{sourceStatement:'changed'},{verifiedOn:'2026-01-05'},{effectiveThrough:'2026-01-03'},{effectiveFrom:'2026-02-30'}])assert.equal(api.eligible(items,[{...v,...patch}],day).length,0);
 assert.equal(JSON.stringify({items,v}),before);
});
test('rejects normalized duplicates and duplicate ids, including parent collisions',()=>{
 const day='2026-01-04';
 assert.equal(api.eligible(items,[{...v,statement:'원 본 선 지'}],day).length,0);
 assert.equal(api.eligible(items,[v,{...v,id:'v2',statement:'변형선지'}],day).length,0);
 assert.equal(api.eligible(items,[v,{...v,statement:'다른 문장'}],day).length,0);
 assert.equal(api.eligible(items,[{...v,id:'a'}],day).length,0);
 assert.equal(api.eligible([...items,...items],[v],day).length,0);
});
test('scores first logged attempt only after earlier correct regular source review',()=>{
 const r=api.assess(items,[v],[a,{...a,day:'2026-01-04',choice:'O'}],'2026-01-04');
 assert.equal(r.n,1);assert.equal(r.correct,1);assert.equal(r.displayRate,null);
 assert.equal(api.assess(items,[v],[{...a,choice:'?'}],'2026-01-04').unsure,1);
 assert.equal(api.assess(items,[v],[{...a,feedbackBefore:true},{...a,day:'2026-01-04'}],'2026-01-04').n,0);
 assert.equal(api.assess(items,[v],[a,{...a,choice:'O'}],'2026-01-04').n,0);
 assert.equal(api.assess(items,[v],[{...a,revision:'r2'}],'2026-01-04').n,0);
 assert.equal(api.assess(items,[v],[{...a,day:'2026-01-05'}],'2026-01-04').n,0);
 assert.equal(api.assess([{...items[0],reviewHistory:[{date:'2026-01-03',result:'정답'}]}],[v],[a],'2026-01-04').n,0);
 assert.equal(api.assess([{...items[0],reviewHistory:[{date:'2026-01-01',result:'정답',schedule:'practice-v80'}]}],[v],[a],'2026-01-04').n,0);
});
