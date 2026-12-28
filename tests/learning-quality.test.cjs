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
test('storage estimates UTF-8, never writes or sends data',()=>{
 const map=new Map([['CPA208:run:1','한글'],['cpaPassTrackerLocalV1','원본']]),keys=[...map.keys()];
 const b=Q.storageBudget({s:'한글'},{length:keys.length,key:i=>keys[i],getItem:k=>map.get(k),setItem:()=>{throw Error('write')}});
 a.equal(b.payload,Buffer.byteLength(JSON.stringify({s:'한글'})));a.equal(b.local.practice,Buffer.byteLength(keys[0]+'한글'));a.equal(b.monthBackup,b.payload*30);
});
test('quality module shipped offline, no new persistence inside projection',()=>{
 const fs=require('node:fs'),html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),ui=fs.readFileSync('assets/practice208-ui.js','utf8'),core=fs.readFileSync('assets/learning-quality.js','utf8');
 a.ok(html.indexOf('assets/learning-quality.js')<html.indexOf('assets/practice208-ui.js'));a.match(sw,/assets\/learning-quality\.js/);a.match(ui,/회차 JSON 저장/);a.doesNotMatch(core,/setItem\(|fetch\(|indexedDB/);
});
