'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),html=read('index.html');
const window={CPA_CAMO:require('../assets/camo-v1.js')};
const context=vm.createContext({window,document:{getElementById:()=>null,querySelector:()=>null}});
const run=source=>vm.runInContext(source,context);
for(const file of ['v126-core','v1289-evidence-core','v2013-allocator','v2015-strategy','v2015-study'])run(read('assets/'+file+'.js'));
run(html.match(/const v35TopicParts=[\s\S]*?window.cpaV35TopicParts=v35TopicParts;/)[0]);
run(read('assets/v2012-topics.js'));
Object.assign(context,window,{CPA_CAMO_ReviewCost:require('../assets/camo-review-cost.js')});
const constant=name=>run("("+html.match(new RegExp('const '+name+'\\s*=\\s*([^;]+);'))[1]+')');
const rules={subjects:constant('examSubjects'),caps:constant('examMax'),cuts:constant('examCut'),periods:constant('cpaExamPeriods')};
const api=window.CPA_EXAM_STRATEGY,asOf='2026-12-14';
function fixture(n=5){
 const scores=[],examTargets={};
 for(const [i,subject] of rules.subjects.entries()){
  const max=rules.caps[subject];
  examTargets[subject]=.8*max;
  for(let j=1;j<=n;j++)scores.push({id:i+'-'+j,date:'2026-12-'+String(j).padStart(2,'0'),subject,kind:'기출',examRound:' R '+j,max,score:(i%2?6-j:j)*10});
 }
 return {scores,examTargets};
}
const report=(data,options={})=>api.analyze({data,kind:'기출',asOf,rules,...options});
test('same official configuration across timer, report, evidence and score form',()=>{
 const timer=run('('+html.match(/const sessions=(\{1:\{name:.*?\});/)[1]+')');
 assert.equal(JSON.stringify(Object.values(timer).map(t=>({label:t.name,limit:t.minutes,names:t.subjects.split(' / ')}))),JSON.stringify(rules.periods));
 const cut=new Function('max','return '+html.match(/cut=max\?(Math.ceil\(max\*\.\d+\))/)[1]);
 for(const s of rules.subjects){
  assert.equal(rules.cuts[s],cut(rules.caps[s]));
  assert.equal(rules.caps[s],window.CPA_D_EVIDENCE.CAPS[s]);
 }
 assert.throws(()=>report(fixture(),{rules:{...rules,caps:{}}}),/RULES/);
});
test('nearest ranks use joint totals, observed downside and one-subject replacement',()=>{
 const data=fixture(),before=JSON.stringify(data),r=report(data);
 assert.equal(r.complete,5);
 assert.equal(r.stats[0].median,30);
 assert.equal(r.stats[0].margin,20-rules.cuts[r.stats[0].subject]);
 assert.equal(r.stats[0].iqr,20);
 assert.equal(r.stats[0].gap,data.examTargets[r.stats[0].subject]-30);
 assert.deepEqual(Array.from(r.scenarios,p=>p.total),[140,150,160]);
 assert.notEqual(r.scenarios[0].total,r.stats.reduce((n,x)=>n+x.p25,0));
 assert.equal(r.combinations[0].total,r.latest.total-50+r.stats[0].target);
 assert.equal(r.combinations[0].possible,false);
 assert.equal(JSON.stringify(data),before);
 delete data.examTargets[r.stats[0].subject];
 assert.equal(report(data).target,null);
 assert.equal(report(data).combinations.length,0);
});
test('kind, date, normalized round, missing scores, duplicate ID and first attempts',()=>{
 for(const change of [{score:null},{examRound:''},{kind:'모의고사'},{date:'2026-12-10'},{sample:true},{synthetic:true},{id:'0-2'},{max:1}]){
  const data=fixture();
  Object.assign(data.scores[0],change);
  assert.equal(report(data).scenarios.length,0);
 }
 const data=fixture(),first=data.scores[0];
 data.scores.push({...first,date:'2026-12-11',id:'retake',examRound:'r   1',score:80},
  {...first,source:'synthetic',score:1},{...first,id:'duplicate',score:11});
 const r=report(data);
 assert.equal(r.complete,4);
 assert.equal(r.stats[0].n,4);
 assert.equal(r.scenarios.length,0);
 assert.equal(report(data,{kind:'실전 세트'}).complete,0);
});
test('stored timer payload only, no inference from plans, no deleted or duplicate events',()=>{
 const p=rules.periods[0],limit=p.limit*60;
 const row={createdAt:asOf+'T05:00:00Z',kind:'exam',subject:p.label+' ('+p.names.join(' / ')+')',plannedQuestions:999,plannedSeconds:limit+90,elapsedSeconds:limit+60,correct:8,solved:10};
 const records=[{}, {plannedSeconds:null,elapsedSeconds:120,correct:0,solved:2},{correct:null},{solved:''},{elapsedSeconds:null},{sample:true},{createdAt:'2030-02-02'}, {id:'dup'},{id:'dup'}, {},{kind:'subject',elapsedSeconds:60,plannedSeconds:60}].map((r,i)=>({...row,id:'T'+i,...r}));
 const {timers}=report(fixture(),{records,deleted:{T9:true}});
 assert.equal(timers.length,2);
 const [exam,sub]=timers;
 assert.equal(exam.n,2);assert.equal(exam.perQuestion,(limit+180)/12);
 assert.equal(exam.accuracy,800/12);assert.equal(exam.overLimit,1);
 assert.equal(exam.excessSeconds,60);assert.equal(exam.planned,1);
 assert.equal(sub.limit,null);assert.equal(sub.reached,1);assert.equal(sub.overPlan,0);
});
test('topic and A0 links reuse existing calculations without changing snapshots',()=>{
 const src=read('tests/v2013-allocator.test.cjs');
 const allocator=window.CPA_STUDY_ALLOCATOR;
 const data=new Function('allocator',src.slice(src.indexOf('const addDays='),src.indexOf("test('pure module"))+'return makeFullSyntheticState()')(allocator);
 const before=JSON.stringify(data),links=api.links(data,asOf,'기출',{});
 const direct=allocator.allocate({state:data,asOf,kind:'기출'});
 assert.equal(direct.models.A0.status,'ready');
 for(const x of links){
  assert.equal(x.minutes,direct.models.A0.minutes[x.subject]);
  assert.ok(x.observed>0);
 }
 assert.equal(JSON.stringify(data),before);
});

function study(data,end=asOf,residual=0){
 const legacy=new Function('state','residual','window',
  'const CPA_YPT_WEEKLY_SCREENSHOTS=[];const YPT_DAILY_AUTO_FROM='+JSON.stringify(constant('YPT_DAILY_AUTO_FROM'))+';'+
  html.slice(html.indexOf('const CPA_YPT_WEEKLY_END_EXCLUSIVE'),html.indexOf('function cpaYptHasEstimatedMonth'))+
  'const cpaYptHasEstimatedMonth=m=>Object.hasOwn(cpaYptWeeklyMonthEstimates(),m);const cpaYptNovReconciliation=m=>m==="2026-11"?residual:0;'+
  html.slice(html.indexOf('function subjectLogSecondsForDate'),html.indexOf('function cpaRenderYptWeeklyArchive'))+
  'return {snapshot:cpaStudySnapshot,archive:cpaYptWeeklyArchive(),autoFrom:YPT_DAILY_AUTO_FROM,archiveEnd:CPA_YPT_WEEKLY_END_EXCLUSIVE,reconcile:cpaYptNovReconciliation,estimate:cpaYptWeeklyMonthEstimates,months:yptRecordedMonths,sum:yptMonthSum}')(data,residual,window);
 const result=window.CPA_STRATEGY_STUDY(data,end,{...legacy,estimates:legacy.estimate('2025-12-31',end)});
 return {result,legacy};
}
test('existing totals reconcile for archived weeks, migrated months, exact November and log-only month',()=>{
 const data={yptWeeklyArchive:[['2026-01-26',7000],['2026-11-02',9999]],yptMonthly:{'2026-01':7000,'2026-03':4800,'2026-11':20000},
  yptExactMonths:['2026-11'],yptDaily:[{date:'2026-11-30',seconds:1000}],logs:[
   {date:'2026-01-28',minutes:500},{date:'2026-11-30',minutes:60},{date:'2026-12-01',minutes:30,subject:'세법'}]};
 const before=JSON.stringify(data),{result:r,legacy}=study(data,asOf,360);
 assert.equal(r.total,legacy.months().reduce((s,m)=>s+legacy.sum(m),0));
 assert.equal(r.total,7000+4800+1000+1800+360);
 assert.equal(r.weeks.find(w=>w.label==='2026-01-26').seconds,7000);
 assert.equal(r.windows[2].seconds,2800);
 assert.equal(r.subjects['세법개론'],1800);
 assert.equal(JSON.stringify(data),before);
});
test('start boundary and year rollover, 7/14/28 days, explicit zero and missing',()=>{
 const {result:r}=study({yptWeeklyArchive:[['2025-12-29',7000]],yptDaily:[
  {date:'2025-12-30',seconds:999},{date:'2026-12-13',seconds:100},
  {date:'2026-12-25',seconds:200},{date:'2027-01-01',seconds:0},{date:'2027-01-04',seconds:123}
 ]},'2027-01-03');
 assert.equal(r.months[0].seconds,1000);
 assert.equal(r.weeks[0].seconds,null);
 assert.equal(r.total,5300);
 assert.deepEqual(Array.from(r.windows,w=>w.seconds),[0,200,300]);
 assert.deepEqual(Array.from(r.windows,w=>w.days),[1,2,3]);
 assert.equal(study({yptMonthly:{'2026-12':12345}}).result.windows[2].seconds,null);
 assert.equal(study({}).result.total,null);
});
test('manual date wins, monthly overlap not added, exact replacement, ID and synthetic filters',()=>{
 const d={yptMonthly:{'2026-10':9000,'2026-11':4000},yptDaily:[
  {date:'2026-10-01',seconds:700},{date:'2026-11-02',seconds:600},{date:'2026-11-07',seconds:300},
  {date:'2026-12-12',seconds:0},{date:'2026-12-12',seconds:0}],
  logs:[{date:'2026-12-12',minutes:40},{date:'2026-12-13',minutes:10,id:'a'},
   {date:'2026-12-13',minutes:10,id:'a'},{date:'2026-12-14',minutes:400,synthetic:true}]};
 assert.equal(study(d).result.total,9000+4000+300+600);
 d.yptExactMonths=['2026-10'];
 assert.equal(study(d).result.total,700+4000+300+600);
 d.logs[2].minutes=25;
 assert.equal(study(d).result.invalid,1);
 assert.equal(study(d).result.windows[0].seconds,0);
});

test('shared total reconciles boundary week, monthly overlaps, November and duplicate logs',()=>{
 const data={yptWeeklyArchive:[['2025-12-29',7000]],yptMonthly:{'2026-02':9000,'2026-11':4000},
  yptDaily:[{date:'2026-02-01',seconds:700},{date:'2026-11-02',seconds:600},{date:'2026-11-07',seconds:300}],
  logs:[{date:'2026-12-12',minutes:10,id:'a'},{date:'2026-12-12',minutes:10,id:'a'}]};
 const before=JSON.stringify(data),{legacy}=study(data,asOf,360);
 const r=legacy.snapshot(asOf);
 assert.equal(r.total,5000+9000+4000+300+360+600);
 assert.deepEqual({...r.adjustment},{legacy:r.total+3900,before:2000,overlap:1300,duplicate:600,other:0});
 assert.equal(JSON.stringify(data),before);
 data.yptExactMonths=['2026-11'];
 const exact=legacy.snapshot(asOf);
 assert.equal(exact.total,r.total-4000+600);
 assert.equal(exact.adjustment.other,0);
});
test('subject windows include dated historical logs only and never allocate imported time',()=>{
 const data={yptMonthly:{'2026-01':9000},logs:['2025-12-30','2025-12-31','2026-01-10','2026-11-17','2026-12-01','2026-12-08'].map(date=>({date,minutes:1,subject:'세법'}))};
 const r=study(data).legacy.snapshot(asOf);
 assert.deepEqual(['7','14','28','all'].map(k=>r.byPeriod[k]['세법개론']),[60,120,180,300]);
 assert.equal(r.total,9180);
 assert.equal(r.byPeriod.all['회계학'],undefined);
});
test('substituting one goal cannot clear another subject below its cut',()=>{
 const r=report(fixture());
 assert.ok(r.combinations[0].otherBelow.includes(r.stats[1].subject));
 assert.equal(r.combinations[0].cutsMet,false);
});
