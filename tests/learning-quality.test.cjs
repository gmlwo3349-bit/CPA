const test=require('node:test'),a=require('node:assert/strict'),Q=require('../assets/learning-quality'),C=require('../assets/review-coverage');
const day='2026-12-29',row=(date,result,extra={})=>({date,result,schedule:'v72',...extra});
const m=(id,h,extra={})=>({id,subject:'세법',statement:'원문 '+id,explanation:'근거',oxMode:true,actualJudgment:'X',correctAnswer:'X',createdAt:'2026-12-01',nextReview:day,reviewCount:h.length,reviewHistory:h,...extra});
test('read-only repeat selection, conflict exclusion, distinct days',()=>{
 const items=[m('a',[row('2026-12-24','오답'),row('2026-12-28','오답')]),m('b',[row('2026-12-24','오답'),row('2026-12-24','오답')]),m('c',[row('2026-12-24','오답'),row('2026-12-28','오답')],{correctAnswer:'O'}),m('sample',[],{sample:'예'})];
 const original=JSON.stringify(items);const q=Q.inspect(items,day,C);
 a.deepEqual(q.repeated.map(x=>x.id),['a']);a.equal(q.metrics.total,3);a.ok(q.findings.some(x=>x.id==='c'&&x.flags.includes('정답 필드 불일치')));a.equal(JSON.stringify(items),original);
});
test('confidence result and historical answer conflicts separate; long gap excludes ambiguous day',()=>{
 const q=Q.inspect([m('a',[row('2026-12-01','정답'),row('2026-12-17','정답',{oxChoice:'O',camoConfidenceV1:{level:'high',correct:true}})]),m('b',[row('2026-12-01','정답'),row('2026-12-17','오답'),row('2026-12-17','정답')])],day,C);
 a.equal(q.long.events,1);a.equal(q.long.correct,1);a.ok(q.findings[0].flags.includes('현재 정답과 과거 채점 차이'));a.ok(!q.findings[0].flags.includes('확신도 저장 불일치'));
});
test('reject invalid, ambiguous and supplementary attempts without changing FINAL NOTE or original history',()=>{
 const high={oxChoice:'O',camoConfidenceV1:{level:'high',correct:false}};
 const h=[row('2026-12-23','오답',high),row('2026-12-24','오답',high),row('2026-12-24','오답',high),
  row('2026-12-25','오답',{...high,schedule:'practice-v80'}),row('2026-12-26','오답',{...high,oxChoice:null}),
  row('2026-12-27','기타'),row('2026-12-30','오답',high),null];
 const items=[m('a',h,{reviewCount:'bad',finalNote:true}),m('b',[h[0],h[1]],{actualJudgment:' x ',finalNote:true,lastResult:'정답'}),
  m(' c ',[h[0],h[1]]),m('c',[]),m('d',[h[0],h[1]],{statement:' '})];
 const before=structuredClone(items),q=Q.inspect(items,day,C);
 a.deepEqual(q.repeated.map(r=>[r.id,r.selected]),[['b',true]]);
 a.equal(q.confidence.highWrong,7);
 for(const flag of ['복습 날짜 오류','복습 결과 오류','같은 날 정규 복습 중복','확신도 저장 불일치','복습 횟수 불일치','복습 이력 형식 오류'])a.ok(q.findings[0].flags.includes(flag));
 a.ok(q.findings[1].flags.includes('최근 복습 정보 불일치'));
 a.deepEqual(items,before);
});
test('historical grade changes and incorrect practice totals are diagnostic only',()=>{
 const h=[row('2026-12-24','오답',{oxChoice:'X'}),row('2026-12-25','오답'),
  row(day,'오답',{schedule:'practice-v80',attempts:2,correctAttempts:1,wrongAttempts:0,unsureAttempts:1})];
 const q=Q.inspect([m('a',h,{reviewCount:2})],day,C);
 a.deepEqual(q.repeated,[]);
 a.deepEqual(q.findings[0].flags,['현재 정답과 과거 채점 차이','보충 복습 횟수 불일치']);
 a.equal(q.metrics.firstReviews+q.metrics.returnReviews,2);
});
test('storage estimates UTF-8, never writes or sends data',()=>{
 const map=new Map([['CPA208:run:1','한글'],['cpaPassTrackerLocalV1','원본']]),keys=[...map.keys()];
 const b=Q.storageBudget({s:'한글'},{length:keys.length,key:i=>keys[i],getItem:k=>map.get(k),setItem:()=>{throw Error('write')}});
 a.equal(b.payload,Buffer.byteLength(JSON.stringify({s:'한글'})));a.equal(b.local.practice,Buffer.byteLength(keys[0]+'한글'));a.equal(b.monthBackup,b.payload*30);
});
test('quality module shipped offline, no new persistence inside projection',()=>{
 const fs=require('node:fs'),html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),ui=fs.readFileSync('assets/practice208-ui.js','utf8'),core=fs.readFileSync('assets/learning-quality.js','utf8');
 a.ok(html.indexOf('assets/learning-quality.js')<html.indexOf('assets/practice208-ui.js'));a.match(sw,/assets\/learning-quality\.js/);a.match(ui,/회차 JSON 저장/);a.doesNotMatch(core,/setItem\(|fetch\(|indexedDB/);
});
