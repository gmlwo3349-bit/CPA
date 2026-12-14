'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html'),ctx=vm.createContext({window:{},document:{getElementById:()=>null,querySelector:()=>null}});
vm.runInContext(html.match(/^const subjectExamMap=.*$/m)[0],ctx);
vm.runInContext(read('assets/v1289-evidence-core.js'),ctx);
vm.runInContext(html.split('<script id="cpa-v1241-learning-science">')[1].split('</script>')[0],ctx);
const {cpaV1241Analyze:science,CPA_D_EVIDENCE:d}=ctx.window;
const day='2026-12-09',rows=Array.from({length:9},(_,i)=>Object.freeze({
 date:'2026-12-0'+(i+1),subject:'경영학',kind:'기출',max:80,score:40+4*i,examRound:'R'+i
}));
test('science preserves clean D forecasts, real zero and configured goals',()=>{
 const examTargets=Object.freeze({경영학:75,경제원론:55,기업법:85,세법개론:75,회계학:125});
 const data=Object.freeze({scores:Object.freeze(rows),examTargets});
 const a=science(data,day).forecasted[0],b=d.analyze(data,day);
 assert.equal(a.forecast,82.5);assert.equal(a.mae,12.5);assert.equal(b.target,415);
 assert.equal(b.series[0].referencePct,a.forecast);
 assert.equal(science({scores:[{...rows[0],score:0}]},day).contexts[0].score,0);
});
test('science and D reject the same invalid, ambiguous and future observations',()=>{
 for(const patch of [{score:null},{score:''},{score:undefined},{score:81},{max:100},{date:'2026-11-31'},
   {date:'2026-12-10'},{kind:'기타'},{subject:'재무관리'},{examRound:''},{examRound:' r0 '},{date:rows[7].date}]){
  const data={scores:[...rows.slice(0,8),{...rows[8],...patch}]};
  const a=science(data,day),b=d.analyze(data,day).series[0];
  assert.equal(a.performance[0].n,b.n);assert.equal(a.forecasted.length,0);
 }
 const conflict={scores:[...rows,{...rows[8],score:0}]};
 assert.equal(science(conflict,day).performance[0].n,8);
 assert.equal(science(conflict,day).contexts[0].date,rows[7].date);
});
test('first sitting joins only preceding week across all mapped study subjects',()=>{
 const scores=['경영학','경제원론','기업법','세법개론','회계학'].map((subject,i)=>({...rows[7],subject,max:[80,80,100,100,150][i]}));
 const logs=['재무관리','경영학','경제학','상법','세법','재무회계','정부회계','원가관리회계'].map(subject=>({subject,date:rows[0].date,minutes:60}));
 const data={scores:[...scores,{...scores[0],date:day,score:80}],logs:[...logs,{...logs[0],date:rows[7].date}],
  mistakes:[{id:'a',subject:'재무관리',reviewHistory:[{date:rows[1].date,result:'정답'}]}]};
 const result=science(data,day),hours=Object.fromEntries(result.contexts.map(x=>[x.subject,x.subjectHours]));
 assert.deepEqual(hours,{경영학:2,경제원론:1,기업법:1,세법개론:1,회계학:3});
 assert.equal(result.contexts.find(x=>x.subject==='경영학').recallN,1);
 assert.deepEqual(science({...data,scores:[...data.scores,{...rows[8],date:'2026-12-10'}]},day),result);
});
