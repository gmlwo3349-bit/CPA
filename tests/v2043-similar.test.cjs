const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {find,pairs,wrongDays}=require('../assets/v2043-similar.js');
const day='2026-12-21';
const h=(date=day,schedule='v72',result='오답')=>({date,schedule,result});
const make=(id,statement,actualJudgment='X')=>({id,subject:'정부회계',subsubject:'재정운영표',statement,actualJudgment,reviewHistory:[h()]});
const a=make('a','재무제표 작성기준 및 중요한 회계처리방법은 주석에 표시한다.','O');
const b=make('b','재무제표 작성기준 및 중요한 회계처리방법은 필수보충정보에 표시한다.');
test('different registered answer and an altered key phrase',()=>assert.ok(find(a,[a,b])[0].opposite));
test('negative and numeric qualifiers are retained',()=>{
 for(const x of ['할 수 없다','할 수 있다','50%','5.0%','-5%']){
  const r=find(make(1,'법인세법에 따라 손금산입하는 금액은 5%'),[make(2,'법인세법에 따라 손금산입하는 금액은 '+x)]);
  assert.ok(r.length&&!r[0].exact);
 }
});
test('unrelated same topic excluded',()=>assert.equal(find(a,[make(2,'부담금수익을 청구권이 확정된 때에 인식한다.')]).length,0));
test('sample, self, subject, missing answer, non-OX, duplicate ID excluded',()=>{
 for(const patch of [{sample:true},{sample:'예'},{id:'a'},{subject:'세법'},{actualJudgment:''},{oxMode:false}])assert.equal(find(a,[{...b,...patch}]).length,0);
 assert.equal(find(a,[b,b]).length,0);
});
test('draft has no ID, exact answer conflict appears first and cap is three',()=>{
 const r=find({...a,id:null},[...Array.from({length:5},(_,id)=>({...b,id})),{...a,id:7,actualJudgment:'X'}]);
 assert.equal(r.length,3);assert.ok(r[0].exact&&r[0].opposite);
});
test('distinct regular days, cutoff and future',()=>{
 const m={reviewHistory:[h(),h(),h('2026-09-23','legacy'),h('2026-09-22'),h('2026-12-22'),h('2026-11-02','practice-v80'),h('2026-12-20','v72','헷갈림')]};
 assert.equal(wrongDays(m,day),2);
});
test('pair requires both wrong with distinct answers',()=>{
 for(const patch of [{reviewHistory:[]},{actualJudgment:'O'},{subject:'다른 과목'}])assert.equal(pairs([a,{...b,...patch}],day).length,0);
 assert.equal(pairs([a,b],day).length,1);
});
test('most repeated representative per topic pair without writes',()=>{
 const input=[a,b,{...b,id:'c',reviewHistory:[h(),h('2026-12-15')]}];
 const before=JSON.stringify(input),out=pairs(input,day);
 assert.equal(out.length,1);assert.equal(out[0].b.errors,2);find(a,input);assert.equal(JSON.stringify(input),before);
});
test('local module is cached and does not write storage or call network',()=>{
 const path='assets/v2043-similar.js';
 assert.ok(fs.readFileSync('sw.js','utf8').includes(path));
 assert.doesNotMatch(fs.readFileSync(path,'utf8'),/innerHTML|fetch\(|localStorage|supabase|\.save\(/);
});
