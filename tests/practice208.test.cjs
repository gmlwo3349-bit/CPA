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
test('208.1 independent grades, recency, source revision and weak priority',()=>{
 const q=P.question(r,'blank',null,false,{multi:true});
 a.deepEqual(q.terms,['30일','15%']);
 q.grades=['성공','실패'];
 const run=P.report([q],'blank',2);
 const progress=P.progress([run,{mode:'blank',details:[{}]}]);
 a.equal(progress.stats.size,2);
 const draw=(bank,history)=>P.draw(bank,{...opts,mode:'blank',mix:'random',progress:history},new Map())[0];
 a.equal(draw([r],progress).answer,'15%');
 const other=P.bank([{...m,id:'z',subject:'재무관리',statement:'다른 지문',explanation:'50일 내에 신고한다.'}],day)[0];
 a.equal(draw([r,other],progress).id,'z');
 const old=P.progress([{mode:'blank',details:[]},{mode:'blank',details:[]},run]);
 a.equal(draw([other,r],old).id,'a');
 q.grades=['부분','성공'];
 const stats=[...P.progress([P.report([q],'blank',1),run]).stats.values()];
 a.deepEqual(stats.map(s=>[s.rate,s.failures,s.last]),[[.5,0,'부분'],[.5,1,'성공']]);
 a.notEqual(draw([{...r,source:{...m,exception:'별도 예외'}}],progress).basis,q.basis);
});
test('208.1 repeated answers, math, exceptions and wrong text',()=>{
 const formula=String.raw`\(x=\frac{3}{4}\)`;
 const src={...m,practiceKeywords:'ABC | 30일',explanation:'ABC 및 a b c 기준\n'+formula+'\n30일 이내',exception:'다만 휴일은 제외한다.'};
 const q=P.question({...r,source:src},'blank',null,false,{multi:true});
 a.deepEqual(q.terms,['ABC','30일']);
 a.doesNotMatch(q.prompt,/abc|a b c|30일/i);
 a.ok(q.prompt.includes(formula)&&q.prompt.includes(src.exception));
 a.equal(P.question({...r,source:{...src,explanation:formula,exception:''}},'blank'),null);
 a.equal(P.question({...r,source:{...src,explanation:'인용 '+m.statement,exception:m.statement}},'blank'),null);
});
