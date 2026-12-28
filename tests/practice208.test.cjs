const test=require('node:test'),a=require('node:assert/strict'),P=require('../assets/practice208');
const day='2026-12-28',m={id:'a',statement:'틀린 원문',subject:'세법',actualJudgment:'X',oxMode:true,
 explanation:'30일 이내 15% 공제한다.',practiceKeywords:'30일 | 15% | 30일',createdAt:day,reviewHistory:[{date:day,result:'오답',schedule:'v72'}]};
const rows=P.bank([m,{...m,id:'b'},{...m,id:'c',subject:'기업법',statement:'기타 조건'}],day),r=rows[0];
const opts={mode:'exam',min:0,max:5,count:10,mix:'even'};
const item={...P.source(r),basis:P.stamp(r),evidence:'근거',keywords:['공제'],variant:{statement:'변형',answer:'O',explanation:'확인'}};
const parse=(...items)=>P.preview({format:'cpa208-v1',items},rows);
test('V208 optional paste fields and legacy input',()=>{
 const src=require('fs').readFileSync('index.html','utf8'),parse=Function(src.slice(src.indexOf('function cpa204Parse'),src.indexOf("document.getElementById('mistakeStatement').addEventListener('paste'"))+';return cpa204Parse')();
 const s='[지문] 가\n[정답] X\n[해설] 나';
 a.equal(parse(s).해설,'나');a.equal(parse(s+'\n[핵심어] a | b\n[함정] 다').핵심어,'a | b');
 a.equal(parse(s+'\n[핵심어]\n[함정] 다').함정,'다');
});
test('V208 eligibility, dedup, filters, no source mutation',()=>{
 const initial=JSON.stringify(m);
 for(const mix of ['random','weak','even']){
  const draw=o=>P.draw(rows,{...opts,mix,...o},new Map());
  a.equal(draw({}).length,2);a.equal(draw({subject:'세법',min:1,from:day}).length,1);
  a.equal(draw({max:0}).length,0);a.equal(draw({to:'2026-12-27'}).length,0);
 }
 a.equal(P.bank([m,m],day).length,0);a.equal(JSON.stringify(m),initial);
});
test('V208 strict import and invalidation',()=>{
 for(const change of [{statement:'다름'},{basis:'x'},{id:'unknown'},{variant:{}},{evidence:''}])a.throws(()=>parse({...item,...change}));
 a.throws(()=>parse(item,item));
 const saved=new Map([['a',parse(item)[0]]]);
 const draw=q=>P.draw([q],{...opts,variants:true},saved)[0];
 a.equal(draw(r).prompt,'변형');a.equal(draw(P.bank([{...m,explanation:'변경'}],day)[0]).prompt,m.statement);
});
test('V208 recall never completes a wrong statement',()=>{
 for(const mode of ['blank','free','fix']){
  const q=P.question(r,mode);
  a.ok(!q.answer.includes(m.statement));a.equal(P.question({...r,source:{...m,explanation:''}},mode),null);
 }
 a.deepEqual(P.question(r,'blank').options.slice(0,2),['30일','15%']);
 a.equal(P.question(r,'blank',parse(item)[0]).answer,'공제');
 a.ok(P.candidates('공식 A = B + C\n추가 설명',[])[0].includes('='));
});
test('V208 scoring separates confidence, unanswered and elapsed time',()=>{
 const s=P.report([{answer:'X',choice:'O',sure:true,ms:3000},{answer:'O'}],'exam',5);
 a.equal(s.score,0);a.equal(s.confident,1);a.equal(s.details[0].seconds,3);
});
