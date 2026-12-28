'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const F=require('../assets/final-note.js');
const day='2026-12-28';
const row=(id,seq='',extra={})=>({id,subject:'기업법',subsubject:'회사',chapter:'총회',statement:'정기총회에 관한 지문 '+id,
 actualJudgment:'O',explanation:'원칙이다. 다만 예외가 있다.',reviewHistory:[...seq].map((c,i)=>({
 date:'2026-12-'+(21+i),schedule:'v72',result:{C:'정답',W:'오답',U:'헷갈림'}[c]})),...extra});
const make=(a,edits)=>F.build(a,day,edits);
const ids=a=>a.map(x=>x.id);
test('keeps archived selections and all original fields, ignores sample, practice and future',()=>{
 const a=[row('a','CCCCC',{finalNote:true,other:42}),row('b','WW',{sample:'예'}),row('c',''),row('d','WW')];
 a[2].reviewHistory=['2026-12-23','2026-12-31','2026-11-31'].map((date,i)=>({date,result:'오답',schedule:i?'v72':'practice-v80'}));
 const before=JSON.stringify(a),bank=make(a);
 for(const mode of ['full','eve','quick'])assert.deepEqual(ids(F.select(bank,{mode})),['a','d']);
 assert.equal(JSON.stringify(a),before);
});
test('distinct days, relapse, unstable, recovery and stale evidence',()=>{
 const r=row('r','CW');r.reviewHistory.push(r.reviewHistory[1]);
 const [a,b,c,d]=make([r,row('b','UU'),row('c','WWCCC'),row('d','W',{reviewHistory:[{date:'2025-09-01',result:'오답',schedule:'legacy'}]})]);
 assert.equal(a.wrong,1);assert.match(a.reason,/재오답/);assert.ok(b.level>=2);
 assert.ok(c.level<a.level);assert.ok(d.level<a.level);
});
test('time cap keeps pins and each non-empty session is isolated',()=>{
 const a=make([row('1','WW'),row('2','CW',{subject:'경제원론'}),row('3','U',{subject:'고급회계'}),row('4','CW',{subject:'감사'})]);
 const edits=[F.edit(a[0],{pin:true,summary:'핵심',cue:'한 줄'})];
 const b=make(a.map(x=>x.source),edits);
 assert.deepEqual(ids(F.select(b,{mode:'quick',limit:1})),['1']);
 assert.deepEqual(ids(F.select(b,{period:1})),['2']);
 assert.deepEqual(ids(F.select(b,{period:3,scope:'all'})),['3']);
 assert.deepEqual(ids(F.select(b,{scope:'pins'})),['1']);
 assert.equal(b[0].cue,'한 줄');
});
test('groups similar O/X for comparison without mixing chapters and retains both',()=>{
 const m=row('1','WW'),n=row('2','WW',{statement:m.statement,actualJudgment:'X'});
 const bank=make([m,n,{...m,id:'3',chapter:'다른 단원'}]);
 const g=F.group(bank);
 assert.equal(g.length,2);assert.equal(g[0].conflict,true);assert.deepEqual(ids(g[0].rows),['1','2']);
 assert.match(bank[0].summary,/다만 예외/);
});
test('portable edits require unique, unchanged sources, strict types and known format',()=>{
 const m=row('x','WW'),bank=make([m]),file=F.exportBook(bank);
 file.items[0].summary='정리';const edits=F.parse(file,bank);
 assert.equal(make([m],edits)[0].summary,'정리');
 const changed=make([{...m,actualJudgment:'X'}],edits);
 assert.notEqual(changed[0].summary,'정리');
 for(const a of [changed,[],make([m,m])])assert.throws(()=>F.parse(file,a));
 for(const bad of [{...file,format:'unknown'},{...file,items:file.items.concat(file.items)},
  {...file,items:[{...file.items[0],pin:'false'}]}])assert.throws(()=>F.parse(bad,bank));
});
test('estimated minutes cap applies before chapter sorting and cannot displace pins',()=>{
 const a=[row('a','WW',{explanation:'가'.repeat(330)}),row('b','WW',{explanation:'나'.repeat(400)}),row('c','WW')];
 const bank=make(a);
 assert.deepEqual(ids(F.select(bank,{minutes:1})),['a']);
 const pinned=make(a,bank.slice(0,2).map(r=>F.edit(r,{pin:true})));
 assert.deepEqual(ids(F.select(pinned,{minutes:1})),['a','b']);
});
test('legacy law and combined accounting appear in the correct exam sessions',()=>{
 const bank=make([row('law','WW',{subject:'상법'}),row('acc','WU',{subject:'회계학'})]);
 assert.equal(F.select(bank,{period:2})[0]?.subject,'기업법');
 assert.deepEqual(ids(F.select(bank,{period:3})),['acc']);
});
test('use marked rules and exam cues, preserve exceptions and prefer personal edits',()=>{
 const a=row('a','WW',{explanation:'정답 해설\n[핵심] 원칙 A\n[예외] 조건 B\n[직전] B를 먼저 점검'});
 const b=make([a]);
 assert.equal(b[0].summary,'원칙 A\n[예외] 조건 B');
 assert.equal(b[0].cue,'B를 먼저 점검');
 assert.equal(make([a],[F.edit(b[0],{summary:'직접 작성'})])[0].cue,'직접 작성');
 const c=make([row('b','WW',{explanation:'핵심: 원칙\n다만, 예외 있음.\n추가 규정.'})]);
 assert.ok(c[0].summary.includes('다만, 예외 있음.'));
});
