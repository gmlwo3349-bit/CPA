'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/v1289-evidence-core.js'),'utf8');
const ctx={window:{},document:{getElementById:()=>null}};
vm.runInNewContext(source,ctx);
const analyze=(data,asOf='2026-12-06')=>JSON.parse(JSON.stringify(ctx.window.CPA_D_EVIDENCE.analyze(data,asOf)));
const caps={'경영학':80,'경제원론':80,'기업법':100,'세법개론':100,'회계학':150};
const row=(subject='경영학',score=64,date='2026-11-01',round='r1',kind='기출')=>({subject,score,date,examRound:round,kind,max:caps[subject]});
const full=(round='r1',date='2026-11-01')=>Object.entries(caps).map(([s,m])=>row(s,m,date,round));
const history=(n=9)=>Array.from({length:n},(_,i)=>row('경영학',40+4*i,'2026-11-'+String(i+1).padStart(2,'0'),'r'+i));
test('complete same date/type/round yields observed 510 total; target uses exact configured caps',()=>{
 const out=analyze({scores:full(),examTargets:{'경영학':70,'경제원론':65,'기업법':85,'세법개론':85,'회계학':135}});
 assert.equal(out.sessions[0].total,510);assert.equal(out.target,440);
});
test('partial, cross-date, cross-kind or cross-round records never fabricate a total',()=>{
 for(const changed of [{date:'2026-11-02'},{kind:'모의고사'},{examRound:'other'}]){
  const rows=full();Object.assign(rows[0],changed);assert.equal(analyze({scores:rows}).sessions.length,0);
 }
 assert.equal(analyze({scores:full().slice(1)}).sessions.length,0);
});
test('invalid dates, scores, subject, cap, kind, blank scores and future records are excluded',()=>{
 const rows=[row(),row('경영학',81),row('경영학',null),row('경영학',''),row('경영학',64,'2026-11-31'),row('경영학',64,'2026-12-07'),{...row(),max:100},row('재무관리'),row('경영학',60,'2026-11-02','r2','기타')];
 const x=analyze({scores:rows});assert.equal(x.valid,1);assert.equal(x.invalid,7);assert.equal(x.future,1);
});
test('undeclared round is counted but never used for prediction or totals',()=>{
 const x=analyze({scores:[row('경영학',64,'2026-11-01','  ')]});assert.equal(x.missingRound,1);assert.equal(x.series.length,0);
});
test('repeat paper cannot replace earliest attempt; duplicate earliest copies collapsed',()=>{
 const rows=[row('경영학',40,'2026-11-01',' R1 '),row('경영학',80,'2026-11-02','r1'),row('경영학',40,'2026-11-01','r1')];
 const x=analyze({scores:rows});assert.equal(x.duplicates,2);assert.equal(x.series[0].n,1);assert.equal(x.series[0].latestPct,50);
});
test('conflicting earliest attempt excluded rather than silently selecting best or later retry',()=>{
 const x=analyze({scores:[row(),row('경영학',40),row('경영학',80,'2026-11-02')]});
 assert.equal(x.ambiguous,2);assert.equal(x.series.length,0);
});
test('multiple papers on the same date cannot introduce unknown within-day chronology',()=>{
 const x=analyze({scores:[row(),row('경영학',70,'2026-11-01','other'),row('경영학',60,'2026-11-02','later')]});
 assert.equal(x.series[0].tiedDays,1);assert.equal(x.series[0].n,1);
});
test('rolling baseline and median use identical prior-only folds; eligibility gates enforced',()=>{
 const out=analyze({scores:history()}).series[0];
 assert.equal(out.n,9);assert.equal(out.folds,5);assert.equal(out.lastMae,5);assert.equal(out.medianMae,12.5);assert.equal(out.referencePct,82.5);
 assert.equal(out.eligible,true);assert.equal(analyze({scores:history(8)}).series[0].eligible,false);
 assert.equal(analyze({scores:history()},'2027-03-01').series[0].eligible,false);
});
test('future rows do not leak into reference, independent kinds are not pooled',()=>{
 const base=history();const a=analyze({scores:base}).series[0];
 const x=analyze({scores:[...base,row('경영학',80,'2026-12-07','future'),row('경영학',80,'2026-11-01','r0','모의고사')]});
 assert.deepEqual(x.series[0],a);assert.equal(x.series[1].n,1);
});
test('frozen inputs remain unchanged and incomplete or invalid targets are withheld',()=>{
 const rows=Object.freeze(full().map(Object.freeze)),state=Object.freeze({scores:rows,examTargets:Object.freeze({'경영학':80})});
 const before=JSON.stringify(state);assert.equal(analyze(state).target,null);assert.equal(JSON.stringify(state),before);
});

test('partial round coverage lists only absent official first-attempt subjects',()=>{
 const rows=full().slice(0,2),x=analyze({scores:rows});
 assert.equal(x.sessions.length,0);assert.deepEqual(x.coverage,[{date:'2026-11-01',kind:'기출',round:'r1',count:2,missing:['기업법','세법개론','회계학']}]);
 assert.deepEqual(analyze({scores:full()}).coverage,[]);
});
