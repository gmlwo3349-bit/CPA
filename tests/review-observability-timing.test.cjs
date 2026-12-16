'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create,aggregate,mergeRecord}=require('../assets/review-observability-timing.js');
const day='2026-12-16',base=Date.parse(day+'T06:00:00+09:00');
function env(){
 const records=new Map(),db={
  async write(row){const key=JSON.stringify(row.key);records.set(key,mergeRecord(records.get(key),row))},
  async read(owner){return [...records.values()].filter(r=>r.key[0]===owner)}
 };
 let wall=base,mono=0,owner='one';
 const api=create({db,owner:()=>owner,now:()=>({mono,wall}),watch:(el,visible)=>{if(el)visible();return ()=>{}}});
 const tick=(ms,delta=ms)=>{mono+=ms;wall+=delta};
 const iso=()=>new Date(wall).toISOString();
 const review=(id,schedule='v72',attempts=1)=>{
  api.regularShown(id,true);tick(400);api.regularShown(id,true);tick(100);
  api.regularChoice(id);tick(600);api.regularFinish(id);
  const entry={date:day,schedule,at:iso(),result:'정답',attempts};
  tick(275);api.regularSaved(id,entry,{attempts});
  return entry;
 };
 return {api,db,records,tick,iso,review,user:x=>{owner=x}};
}
const latest=r=>r.days.at(-1);
test('passive regular and compact practice: preserve rerender start; no save latency, no V1 or sync double counting',async()=>{
 const {api,review,db}=env(),entry=review('a');
 review('a','practice-v80',1);const practice=review('a','practice-v80',2);
 const items=[{id:'a',statement:'PRIVATE',reviewHistory:[{...entry,camoTimingV1:{totalMs:5000}},practice]}];
 const d=latest(await api.report(items,day));
 assert.deepEqual([d.complete,d.totalMs,d.regularN,d.practiceN,d.expected],[true,3300,1,2,3]);
 assert.equal(JSON.stringify(await db.read('one')).includes('PRIVATE'),false);
 assert.equal(latest(aggregate(items,day,[])).missing,3);
});
test('first and retry closing use successful save + visible feedback + explicit next, excluding 10m wait and latency',async()=>{
 const {api,tick,iso}=env(),ledger={},items=[{id:'a',camoReviewClosingV1:{[day]:ledger}}];
 for(const kind of ['first','retry']){
  api.closingShown('a',kind,true);tick(400);api.closingShown('a',kind,true);tick(400);api.closingChoice('a',kind);
  ledger[kind]={day,at:iso(),choice:'X',result:'오답'};
  tick(1100);api.closingSaved('a',kind,ledger[kind]);
  tick(500);api.closingFeedback(true);tick(450);api.closingFeedback(true);tick(450);
  const before=latest(await api.report(items,day));assert.equal(before.missing,1);assert.equal(before.complete,false);
  api.closingNext();tick(600000);
 }
 const d=latest(await api.report(items,day));
 assert.deepEqual([d.closingFirstMs,d.closingRetryMs,d.decisionMs,d.feedbackMs,d.complete],[1700,1700,1600,1800,true]);
});
test('background, hidden tab, failed save, wall clock jumps, unobserved render and KST rollover never invent time',async()=>{
 for(const condition of ['blur','clock','KST','hidden','rollback','account']){
  const {api,tick,iso,user,records}=env();
  if(condition==='KST')tick(18*3600000-200);
  api.regularShown('a',condition!=='hidden');
  tick(500,condition==='clock'?3500:500);if(condition==='blur')api.interrupt();
  api.regularChoice('a');tick(500);api.regularFinish('a');if(condition==='account')user('two');
  const entry={date:day,at:iso(),schedule:'v72',result:'정답'};
  if(condition==='rollback')api.regularFailed();else api.regularSaved('a',entry);
  const d=latest(await api.report([{id:'a',reviewHistory:[entry]}],day));
  assert.equal(d.totalMs,0,condition);assert.equal(d.complete,false,condition);assert.equal(d.missing,1,condition);
  if(condition==='rollback')assert.equal(records.size,0);
 }
});
test('replayed events deduplicate, overlapping intervals and changed evidence quarantine; orphan cannot make complete day',async()=>{
 const a=env(),b=env();
 const items=[{id:'a',reviewHistory:[a.review('a')]},{id:'b',reviewHistory:[b.review('b')]}];
 await a.api.report(items,day);await b.api.report(items,day);
 const [x]=await a.db.read('one'),[y]=await b.db.read('one');
 assert.equal(latest(aggregate(items,day,[x,x])).timed,1);
 const both=latest(aggregate(items,day,[x,y]));
 assert.deepEqual([both.timed,both.conflicts,both.complete],[0,2,false]);
 assert.equal(latest(aggregate(items,day,[x,{...x,totalMs:999}])).timed,0);
 assert.equal(latest(aggregate(items.slice(0,1),day,[x,y])).complete,false);
});
test('first due is immutable per account; report limits detailed range and rejects reused IDs',async()=>{
 const {api,user,iso}=env(),items=[{id:'a',camoRegisteredAt:iso()}];
 api.registered('a','2026-12-17',iso());api.registered('a','2026-12-25',iso());
 const r=await api.report(items,day);assert.equal(r.firstDue.a,'2026-12-17');assert.equal(r.days.length,35);
 assert.equal((await api.report([{id:'a',camoRegisteredAt:'2026-11-01T00:00:00Z'}],day)).firstDue.a,undefined);
 user('two');assert.equal((await api.report(items,day)).firstDue.a,undefined);
});
test('storage errors stay outside answer path and render as unknown',async()=>{
 const {api,db,review}=env();db.write=async()=>{throw Error('quota')};db.read=async()=>{throw Error('blocked')};
 const entry=review('a');
 const r=await api.report([{id:'a',reviewHistory:[entry]}],day);
 assert.equal(r.status,'unavailable');assert.equal(latest(r).missing,1);
});
test('a rerender after loss of focus cannot silently restart an interrupted attempt',async()=>{
 const {api,review,tick}=env();
 api.regularShown('a',true);tick(1000);api.interrupt();
 const entry=review('a');
 const d=latest(await api.report([{id:'a',reviewHistory:[entry]}],day));
 assert.equal(d.timed,0);assert.equal(d.interrupted,1);
});
test('daily snapshots store only approved fields, retain last observation and skip unknown days',async()=>{
 const {api,iso,tick,records}=env();
 const row={firstOverdue:1,regularDue:4,firstPending:2,firstUnknown:0,observedAt:iso()};
 api.snapshot(day,row);tick(2000);
 const saved={...row,firstOverdue:0,observedAt:iso()};
 api.snapshot(day,{...saved,secret:'private'});
 api.snapshot(day,row);api.snapshot('2026-12-15',saved);
 const r=await api.report([],day);
 assert.deepEqual(r.snapshots,[{day,...saved}]);
 assert.equal(JSON.stringify([...records.values()]).includes('private'),false);
 assert.equal(r.days.some(d=>d.complete),false);
});
test('practice attribution requires the original compact ordinal, never backfills missing repeats from V1',async()=>{
 const {api,review}=env(),entry=review('a','practice-v80',3);
 const d=latest(await api.report([{id:'a',reviewHistory:[entry]}],day));
 assert.deepEqual([d.timed,d.missing,d.practiceMs,d.complete],[1,2,1100,false]);
});
test('a roll back or hidden closing explanation never counts an attempted decision as a finished event',async()=>{
 const {api,tick,iso,records}=env();
 api.closingShown('a','first',true);tick(400);api.closingChoice('a','first');api.closingFailed();
 assert.equal(records.size,0);
 api.closingShown('b','first',true);tick(400);api.closingChoice('b','first');
 const first={day,at:iso(),choice:'O',result:'정답'};
 api.closingSaved('b','first',first);api.closingFeedback(true);tick(800);api.closingHidden();api.closingNext();
 const d=latest(await api.report([{id:'b',camoReviewClosingV1:{[day]:{first}}}],day));
 assert.deepEqual([d.timed,d.missing,d.interrupted,d.totalMs],[0,1,1,0]);
});
test('quota failure does not stop a later write but prevents completeness assurance',async()=>{
 const {api,db,review}=env(),write=db.write;
 db.write=async r=>{if(r.key[3]==='bad')throw Error('quota');return write(r)};
 const items=['bad','ok'].map(id=>({id,reviewHistory:[review(id)]}));
 const r=await api.report(items,day);
 assert.deepEqual([r.status,latest(r).missing,latest(r).timed,latest(r).complete],['partial',1,1,false]);
});
