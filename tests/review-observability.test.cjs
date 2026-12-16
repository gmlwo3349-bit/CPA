'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const {analyze,trend}=require('../assets/review-observability.js');
const {buildMandatoryQueue}=require('../assets/v2013-allocator.js');
const asOf='2026-12-16', day=n=>new Date(Date.parse(asOf)-864e5*n).toISOString().slice(0,10);
const entry=(age,schedule='v72',o={})=>({date:day(age),schedule,result:'오답',oxChoice:'X',...o});
function item(id,h=[],age=35,more={}){
 const createdAt=day(age),nextReview=day(age-1);
 return {id:'M-'+id,subject:'세법',subsubject:'법인세',importance:'상',statement:'<img src=x>',
  oxMode:true,actualJudgment:'O',createdAt,camoRegisteredAt:createdAt+'T00:30:00+09:00',
  reviewCount:h.filter(r=>r.schedule!=='practice-v80').length,reviewHistory:h,nextReview,
  memoryPlan:{kind:'spaced5-v72',active:true,anchorDate:createdAt,activatedAt:createdAt,
    originalNextReview:nextReview,originalStatus:'복습 필요'},...more};
}
const stats=(items,extra)=>analyze({items,asOf,...extra});
test('65 normal first reviews pending tomorrow are not overdue or ready; today is not late',()=>{
 const r=stats(Array.from({length:65},(_,i)=>item(i,[],0)));
 a.deepEqual([r.first.pending,r.first.future,r.first.overdue,r.ready],[65,65,0,0]);
 const s=stats([item(1,[],1),item(2,[],2,{nextReview:day(-1)}),item(3,[],3,{actualJudgment:''})]);
 a.deepEqual([s.first.today,s.first.overdue,s.first.postponed,s.first.hidden,s.ready,s.blocked],[1,2,1,1,1,1]);
});
test('registration sidecar is authoritative; no current-date proxy for inconsistent originals or KST mismatch',()=>{
 const m=item(1,[],5,{nextReview:day(-1)});m.memoryPlan.anchorDate=day(2);
 const n=item(2,[],4,{camoRegisteredAt:day(4)+'T18:00:00Z'});
 const k=item(3,[],2,{camoRegisteredAt:''});
 a.equal(stats([m,n,k]).first.unknown,3);
 const r=stats([m,n,k],{firstDue:{'M-1':day(4)}});
 a.deepEqual([r.first.observed,r.first.overdue,r.first.hidden,r.first.unknown,r.first.restored],[1,1,1,2,0]);
});
test('distinct reach: closed windows, repeated practice, closing-only, unknown evidence, current live denominator',()=>{
 const close={first:{day:asOf,at:asOf+'T00:30:00Z',choice:'O',result:'오답'},
  retry:{day:asOf,at:asOf+'T00:45:00Z',choice:'X',result:'정답'}};
 const rows=[item(1,[entry(6),entry(0,'practice-v80',{attempts:5})]),item(2,[entry(7)]),item(3,[entry(13)]),
  item(4,[entry(14)]),item(5,[entry(27)]),item(6,[entry(28)]),item(7,[entry(0,'practice-v80')],1),
  item(8,[],1,{camoReviewClosingV1:{[asOf]:close}}),item(9,[entry(0,'legacy',{oxChoice:null})]),
  item(10,[],0),item(11,[],-1),item(12,[],1,{sample:true}),item(13,[entry(-1)])];
 const before=JSON.stringify(rows),r=stats(rows);
 a.equal(r.total,11);
 a.deepEqual(r.coverage.map(x=>x.reached),[2,4,6]);
 a.deepEqual(r.coverage.map(x=>x.fixedTotal),[8,8,8]);
 const c=r.coverage[0];
 a.deepEqual([c.first,c.practice,c.closingOnly,c.unverified,c.fixedReached],[1,2,1,1,1]);
 a.deepEqual([r.today.first,r.today.repeat,r.today.practice,r.today.closingFirst,r.today.closingRetry],[1,0,6,1,1]);
 a.equal(r.first.pending,4);
 a.equal(JSON.stringify(rows),before);
});
test('overdue regular vs blocked, practice today still due, new review errors counted; v2013 mirror agrees',()=>{
 const rows=[item(1,[entry(3),entry(0,'practice-v80')]),item(2,[entry(2)],20,{nextReview:asOf}),
  item(3,[entry(0)]),item(4,[entry(5)],20,{actualJudgment:''}),item(5,[],1)];
 rows[0].memoryPlan.recovery=true;
 const r=stats(rows),q=buildMandatoryQueue({mistakes:rows},asOf);
 a.deepEqual([r.repeat.overdue,r.repeat.today,r.repeat.blocked,r.repeat.recovery,r.ready,r.today.first],[1,1,1,1,3,1]);
 a.equal(r.ready,q.dueCount);a.equal(r.blocked,q.blockedOxDueCount);
});
test('distinct 5-round days, long idle and grouped frequency based on confirmed history, not statements',()=>{
 const five=[entry(30),entry(29),entry(28),entry(27),entry(26)];
 const rows=[item(1,five),item(2,[...five.slice(0,4),entry(27)]),item(3,[entry(4,'practice-v80',{attempts:3})],22,{importance:'중'}),
  item(4,[entry(14)],30,{subject:'기업법',importance:'하'})];
 const r=stats(rows);
 a.deepEqual(r.idle.filter(x=>x.gap>=14).map(x=>[x.id,x.rounds,x.gap]),[['M-2',4,27],['M-3',0,22],['M-4',1,14]]);
 const mid=r.groups.importance.find(x=>x.label==='중');
 a.deepEqual([mid.attempts,mid.gap.median,mid.reached],[3,4,1]);
 a.equal(r.groups.subject.length,2);a.equal(r.groups.unit.length,2);
});
test('unknown first completion never substitutes registration/last review as an exact attempt; medians and nearest rank P90',()=>{
 const r=stats([item(1,[entry(1)],2),item(2,[entry(1)],9),item(3,[],2),item(4,[],10),item(5,[],11,{reviewCount:3,lastReview:day(1)})]);
 a.deepEqual([r.completedWait.median,r.completedWait.p90,r.completedWait.max,r.completedWait.missing],[4.5,8,8,1]);
 a.deepEqual([r.pendingWait.median,r.pendingWait.p90,r.pendingWait.max,r.first.pending],[6,10,10,2]);
 a.equal(r.today.first,0);
});
test('duplicate ID conflicts and future/invalid dates excluded, sample rows do not count',()=>{
 const r=stats([item(1,[entry(0)]),item(1),item(2,[],2,{sample:'예'}),item(3,[entry(0,'v72',{date:'2026-02-29'})]),item(4,[entry(-1)])]);
 a.equal(r.duplicateIds,1);a.equal(r.total,2);a.equal(r.coverage[2].reached,0);
 a.equal(stats([]).coverage[0].rate,null);
});
test('snapshots are sparse; no backlog imputation, no partial day times in daily P75',()=>{
 const r=stats([item(1,[],2)]);
 const t=trend(r,{snapshots:[{day:day(2),firstOverdue:8,regularDue:9,firstPending:10,firstUnknown:0}],
  days:[{day:day(2),complete:true,totalMs:100},{day:day(1),complete:false,totalMs:20000}]},7);
 a.deepEqual([t.observed,t.firstItemDays,t.repeatItemDays,t.completeDays,t.p75],[2,9,9,1,100]);
 a.equal(t.rows.find(x=>x.day===day(1)).snapshot,null);
});

test('today and any unclosed KST date never enter final daily time quantiles',()=>{
 const r=stats([]);
 const d=(day,totalMs,complete=true)=>({day,totalMs,complete,expected:1,timed:complete?1:0});
 const report={days:[d(day(3),1200),d(day(2),0),d(day(1),5000),d(day(0),45000),d(day(-1),90000)]};
 let t=trend(r,report,7,'2026-12-16T10:00:00+09:00');
 a.deepEqual([t.completeDays,t.p75,t.rows.at(-1).timing.totalMs],[2,5000,45000]);
 t=trend(r,report,7,'2026-12-15T23:59:59+09:00');
 a.deepEqual([t.completeDays,t.p75],[1,1200]);
 t=trend(r,report,7);
 a.deepEqual([t.completeDays,t.p75],[2,5000]);
});
test('impossible original date never uses the current schedule as proof; window start day is counted but not pre-window',()=>{
 const dueUnknown=item(1,[],5,{nextReview:asOf}),rescheduled=item(2,[],4,{nextReview:day(-1)});
 const newOnStart=item(3,[entry(6)],6),older=item(4,[entry(6)],7);
 const r=stats([dueUnknown,rescheduled,newOnStart,older],{firstDue:{'M-1':day(6)}});
 a.deepEqual([r.first.unknown,r.first.ready,r.first.overdue,r.first.hidden],[1,1,1,1]);
 a.deepEqual([r.coverage[0].reached,r.coverage[0].fixedReached],[2,1]);
});
test('historical OX selection counts once; no reveal ordering is asserted by the stats display',()=>{
 const h=[entry(0,'practice-v80',{oxChoice:'X',attempts:12}),entry(0,'legacy',{oxChoice:null})];
 const r=stats([item(1,h)]);
 a.equal(r.coverage[0].reached,1);
 a.equal(r.coverage[0].practice,1);
 a.equal(r.coverage[0].regular,0);
 a.equal(r.today.practice,12);
 const source=require('fs').readFileSync(require.resolve('../assets/review-observability.js'),'utf8');
 a.match(source,/OX 선택 기록 기준/);
 a.doesNotMatch(source,/정답 공개 전 OX 선택이 기록/);
});
