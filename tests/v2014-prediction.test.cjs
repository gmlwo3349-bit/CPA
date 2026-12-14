'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const window={CPA_CAMO:require('../assets/camo-v1.js'),CPA_STUDY_ALLOCATOR:require('../assets/v2013-allocator.js')};
const ctx=vm.createContext({window,document:{getElementById:()=>null}});
const run=src=>vm.runInContext(src,ctx);
run(read('assets/v1289-evidence-core.js'));
run(read('index.html').match(/const v35TopicParts=[\s\S]*?window.cpaV35TopicParts=v35TopicParts;/)[0]);
run(read('assets/v2012-topics.js'));
run(read('assets/v2014-prediction.js'));
const day=i=>new Date(Date.UTC(2026,4,1+i)).toISOString().slice(0,10);
const analyze=(data,n=37)=>window.CPA_INTEGRATED_PREDICTION.analyze(data,day(n*7),'기출','세법개론');
const hours=i=>1+((i*i*17+i*13+8)%23)/4;
function fixture(n=37){
 const scores=[],logs=[],mistakes=[];
 for(let i=0;i<n;i++){
  scores.push({subject:'세법개론',kind:'기출',date:day(i*7),score:20+10*hours(i),max:100,examRound:'E'+i});
 }
 for(let d=-28;d<7*n;d++)logs.push({date:day(d),subject:'세법',minutes:60*hours(Math.floor(d/7)+1)});
 for(let i=0;i<9;i++){
  const reviewHistory=[];
  for(let d=-28;d<n*7;d+=2){
   reviewHistory.push({date:day(d),schedule:'v72',subject:'세법',subsubject:'단원'+Math.floor(i/3),
    result:(d+i*2)%6===0?'오답':'정답'});
  }
  mistakes.push({id:'id'+i,createdAt:day(-28),subject:'다른 과목',reviewHistory});
 }
 return {scores,logs,mistakes};
}

test('rolling Ridge recovers time signal, uses the same dates, keeps production baselines and state intact',()=>{
 const data=fixture(),before=JSON.stringify(data),e=window.CPA_D_EVIDENCE;
 const original=e.analyze(data,day(259)).series[0];
 const r=analyze(data);
 assert.equal(JSON.stringify(data),before);
 for(const k of ['M0','M1','M2'])assert.equal(r.baseline[k],original.models[k].score);
 assert.deepEqual(e.analyze(data,day(259)).series[0],original);
 for(const [name,m] of Object.entries(r.models)){
  assert.equal(m.train,33);
  assert.equal(m.n,21);
  assert.equal(m.status,'충족');
  assert.ok(m.ci[0]>0&&m.gain>=.1);
  assert.ok(Math.abs(m.prediction-(20+10*hours(37)))<1);
  assert.equal(m.ablation.length,Number(name[1])+3);
  assert.equal(m.sensitivity.length,3);
  assert.ok(m.ablation.find(x=>x.removed==='7일 시간').mae>m.model.mae);
  assert.equal(r.common[name].n,21);
  for(const k of ['M0','M1','M2']){
   const errors=m.folds.map((f,i)=>{
    const prior=data.scores.slice(i+12,i+16).map(x=>x.score);
    const sorted=prior.slice().sort((a,b)=>a-b);
    const p={M0:prior[3],M1:(sorted[1]+sorted[2])/2,M2:prior.reduce((s,v,j)=>s+v*(j+1),0)/10}[k];
    assert.equal(f.date,day((16+i)*7));
    assert.ok(Math.abs(f.base[k]-p)<1e-8);
    return p-f.y;
   });
   const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
   assert.ok(Math.abs(m.benchmarks[k].mae-avg(errors.map(Math.abs)))<1e-8);
   assert.ok(Math.abs(m.benchmarks[k].rmse-Math.sqrt(avg(errors.map(x=>x*x))))<1e-8);
   assert.ok(Math.abs(m.benchmarks[k].bias-avg(errors))<1e-8);
  }
 }
});

test('test-day and later observations, hindsight labels and synthetic rows cannot affect earlier predictions',()=>{
 const data=fixture(),a=analyze(data,18);
 const cut=day(126);
 for(const r of data.logs)if(r.date>=cut)r.minutes=1200;
 for(const r of data.scores)if(r.date>=cut)r.score=0;
 for(const m of data.mistakes){
  Object.assign(m,{subject:'세법',chapter:'현재',subsubject:'현재',status:'확실',lastResult:'정답',memoryPlan:{recovery:true},reviewCount:555});
  for(const h of m.reviewHistory)if(h.date>=cut)h.result='오답';
  m.reviewHistory.push({date:day(125),at:day(130)+'T12:00:00Z',subject:'세법',schedule:'v72',result:'정답'});
 }
 data.logs.push({date:day(124),minutes:100,subject:'세법',recordedAt:cut},{...data.logs[100],synthetic:true});
 data.scores.push({...data.scores[4],score:1,sample:true},{...data.scores[5],score:1,source:'synthetic'},
  {...data.scores[6],kind:'모의고사',score:5},{...data.scores[7],subject:'기업법',score:50});
 assert.deepEqual(analyze(data,18),a);
 const later=analyze(data);
 for(const [k,m] of Object.entries(a.models)){
  assert.equal(later.models[k].folds[2].prediction,m.prediction);
  assert.equal(later.models[k].folds[2].lambda,m.lambda);
  assert.deepEqual(later.models[k].folds.slice(0,2),m.folds);
 }
});

test('a late first sitting excludes the round instead of promoting a retake',()=>{
 const data=fixture(12);
 const first=data.scores.pop();
 const expected=analyze(data,12);
 data.scores.push({...first,recordedAt:day(78)},
  {...first,examRound:'  e11 ',date:day(80),score:99});
 assert.deepEqual(analyze(data,12),expected);
 data.scores.reverse();
 assert.deepEqual(analyze(data,12),expected);
});

test('duplicate IDs invalidate only visible study windows in each source',()=>{
 const data=fixture(16);
 data.mistakes=[];
 const last=data.logs.at(-1),prev=data.logs.at(-2);
 last.id=42;
 const expected=analyze(data,16);
 assert.ok(Number.isFinite(expected.models.M3.prediction));
 data.logs.push({...last,id:' 42 '});
 assert.equal(analyze(data,16).models.M3.prediction,null);
 data.logs.at(-1).recordedAt=day(112);
 assert.deepEqual(analyze(data,16),expected);
 data.yptDaily=[prev,last].map(r=>({date:r.date,seconds:r.minutes*60,id:'daily'}));
 assert.equal(analyze(data,16).models.M3.prediction,null);
 data.yptDaily[0].id='other';
 assert.deepEqual(analyze(data,16),expected);
});

test('no current label fallback, valid topic subset and six-way intersection',()=>{
 const data=fixture();
 for(const m of data.mistakes){
  m.subject='세법';m.subsubject='현재 단원';
  for(const h of m.reviewHistory)if(h.date<day(70))delete h.subsubject;
 }
 const a=analyze(data);
 assert.equal(a.models.M3.n,21);
 assert.ok(a.models.M5.n>0&&a.models.M5.n<20);
 for(const v of Object.values(a.common))assert.equal(v.n,a.models.M5.n);
 for(const m of data.mistakes)for(const h of m.reviewHistory)delete h.subject;
 const b=analyze(data);
 assert.equal(b.models.M4.train,0);
 assert.equal(b.models.M5.prediction,null);
 assert.deepEqual(a.models.M3,b.models.M3);
});

test('missing time is not zero, minimum train and validation, zero benchmark cannot pass',()=>{
 const data=fixture();
 assert.equal(analyze(data,15).models.M3.prediction,null);
 assert.ok(Number.isFinite(analyze(data,16).models.M3.prediction));
 assert.equal(analyze(data,35).models.M3.status,'보류');
 assert.equal(analyze(data,36).models.M3.status,'충족');
 const last=data.logs.pop();
 assert.equal(analyze(data).models.M3.prediction,null);
 data.yptDaily=[{date:last.date,seconds:120}];
 assert.equal(analyze(data).models.M3.prediction,null);
 data.yptDaily[0].seconds=0;
 assert.ok(Number.isFinite(analyze(data).models.M3.prediction));
 for(const s of data.scores)s.score=50;
 const m=analyze(data).models.M3;
 assert.equal(m.status,'미충족');
 assert.equal(m.gain,null);
 assert.equal(m.ci[0],0);
});

// Probe private functions in the VM only, without extending the browser API.
const {compare,fit}=run(read('assets/v2014-prediction.js').replace('window.CPA_INTEGRATED_PREDICTION=','return {compare,fit}; // '));
test('independent adoption gates: stronger M1, exact 10%, RMSE and paired uncertainty',()=>{
 const evaluate=errors=>compare(errors.map(e=>({y:50,base:{M0:70,M1:60,M2:55},prediction:50+e})));
 const exact=evaluate(Array(20).fill(9));
 assert.equal(exact.best,'M1');
 assert.equal(exact.status,'충족');
 assert.equal(exact.ci[0],1);
 assert.equal(evaluate(Array(20).fill(9.01)).status,'미충족');
 const tail=evaluate(Array.from({length:100},(_,i)=>i%10===0?35:0));
 assert.ok(tail.ci[0]>0&&tail.gain>.1&&tail.model.rmse>10);
 assert.equal(tail.status,'미충족');
 const uncertain=evaluate([...Array(10).fill(12),...Array(10).fill(6)]);
 assert.ok(uncertain.ci[0]<=0&&uncertain.model.rmse<10);
 assert.equal(uncertain.status,'미충족');
});
test('Ridge matches one-column closed form with a constant nuisance feature',()=>{
 const train=[{x:[100,7],y:40},{x:[200,7],y:60}];
 const predictions=fit(train,[200,7],[0,1],100);
 [0.1,1,10].forEach((lambda,i)=>assert.ok(Math.abs(predictions[i]-(50+20/(2+lambda)))<1e-10));
});
