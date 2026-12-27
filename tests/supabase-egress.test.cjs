'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function block(a,b){
 const start=html.indexOf(a),end=html.indexOf(b,start);
 assert.ok(start>=0&&end>start);
 return html.slice(start,end);
}
const src=[
 block('const CLOUD_SAFETY_PREFIX=', 'function cloudSafetyKey('),
 block('async function cloudSafetyFetch(', 'async function cloudSafetyApplyRemote('),
 block('let cloudBatchDeadline=', 'async function pushCloudState(')
].join('\n');
function fixture(){
 let now=0,index=0;
 const calls=[],timers=new Map(),events={},writes=[];
 const client={from(table){
  assert.equal(table,'user_data');
  return {select(fields){return {eq(key,user){
   assert.equal(key,'user_id');assert.equal(user,ctx.sbUser.id);
   return {async maybeSingle(){
    calls.push(fields);
    if(ctx.onRead)ctx.onRead();
    if(ctx.error)return {error:ctx.error};
    return {data:!ctx.row?null:fields==='updated_at'?{updated_at:ctx.row.updated_at}:structuredClone(ctx.row)};
   }};
  }}}};
 }};
 const addEventListener=(name,fn)=>events[name]=fn;
 const ctx=vm.createContext({
  sbClient:client,sbUser:{id:'a'},row:{updated_at:'r1',payload:{logs:[1],extension:{keep:true}}},
  Date:class extends Date{static now(){return now}},cpaV84PrepareStorage:async()=>{},passwordRecoveryMode:false,
  window:{addEventListener},document:{addEventListener,hidden:false,visibilityState:'visible'},
  cpaV85StorageCorrupt:false,applyingCloud:false,cloudSaveTimer:null,cpaV34PendingLocal:()=>true,
  setTimeout(fn,ms){timers.set(++index,{fn,at:now+ms});return index},
  clearTimeout(id){timers.delete(id)},async pushCloudState(){writes.push(now)}
 });
 function tick(ms){
  const end=now+ms;
  for(;;){
   const entry=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
   if(!entry||entry[1].at>end)break;
   const [id,{fn,at}]=entry;timers.delete(id);now=at;fn();
  }
  now=end;
 }
 const api=vm.runInContext(src+'\n({rememberCloudRow,cloudSafetyFetch,queueCloudSave,setConflict:()=>cloudSafetyPending={}})',ctx);
 return {ctx,calls,writes,events,tick,...api};
}
test('unchanged revision returns isolated copies, changed revision and explicit sync refetch full row',async()=>{
 const f=fixture(),r=f.ctx.row;
 f.rememberCloudRow(r.payload,r.updated_at);
 const copy=await f.cloudSafetyFetch();copy.payload.logs.push(2);
 assert.equal((await f.cloudSafetyFetch()).payload.logs.length,1);
 f.ctx.row={updated_at:'r2',payload:{logs:[1,2,3]}};
 assert.equal((await f.cloudSafetyFetch()).payload.logs.length,3);
 f.rememberCloudRow(f.ctx.row.payload,'r2');
 await f.cloudSafetyFetch(false);
 assert.deepEqual(f.calls,['updated_at','updated_at','updated_at','payload,updated_at','payload,updated_at']);
});
test('missing rows and request failures cannot be acknowledged from memory',async()=>{
 for(const mode of ['missing','error','switch']){
  const f=fixture();f.rememberCloudRow(f.ctx.row.payload,'r1');
  if(mode==='missing'){f.ctx.row=null;assert.equal(await f.cloudSafetyFetch(),null)}
  if(mode==='error'){f.ctx.error=Error('offline');await assert.rejects(f.cloudSafetyFetch(),/offline/)}
  if(mode==='switch'){f.ctx.onRead=()=>f.ctx.sbUser={id:'b'};await assert.rejects(f.cloudSafetyFetch(),/계정 변경/)}
 }
});
test('cold, expired, other client, other user and conflicted sessions require full data',async()=>{
 for(const mode of ['cold','expired','client','user','conflict']){
  const f=fixture();
  if(mode!=='cold')f.rememberCloudRow(f.ctx.row.payload,'r1');
  if(mode==='expired')f.tick(300001);
  if(mode==='client')f.ctx.sbClient={...f.ctx.sbClient};
  if(mode==='user')f.ctx.sbUser={id:'b'};
  if(mode==='conflict')f.setConflict();
  await f.cloudSafetyFetch();
  assert.deepEqual(f.calls,['payload,updated_at']);
 }
});
const large={logs:[],synthetic:'x'.repeat(524288)};
test('continuous large changes flush at one minute and short batches after idle',()=>{
 const f=fixture();f.rememberCloudRow(large,'r1');
 for(let i=0;i<12;i++){f.queueCloudSave();f.tick(5000)}
 assert.deepEqual(f.writes,[60000]);
 f.queueCloudSave();f.tick(19999);assert.equal(f.writes.length,1);
 f.tick(1);assert.deepEqual(f.writes,[60000,80000]);
});
test('small writes keep original delay, pending writes do not leak across accounts',()=>{
 const f=fixture();f.queueCloudSave();f.tick(150);assert.deepEqual(f.writes,[150]);
 f.rememberCloudRow(large,'r1');f.queueCloudSave();f.ctx.sbUser={id:'b'};f.tick(60000);
 assert.equal(f.writes.length,1);
});
test('hiding a tab attempts immediate upload exactly once, conflicts block it',()=>{
 for(const conflict of [true,false]){
  const f=fixture();f.rememberCloudRow(large,'r1');f.queueCloudSave();
  if(conflict)f.setConflict();
  f.ctx.document.visibilityState='hidden';f.events.visibilitychange();f.events.pagehide();
  assert.equal(f.writes.length,conflict?0:1);
  if(!conflict){f.tick(60000);assert.equal(f.writes.length,1)}
 }
});

test('repeated automatic checks never extend TTL or transfer the large payload on a hit',async()=>{
 const f=fixture();
 f.ctx.row.payload=large;
 const first=await f.cloudSafetyFetch();
 f.rememberCloudRow(first.payload,first.updated_at);
 for(let i=0;i<5;i++){
  f.tick(50000);
  const hit=await f.cloudSafetyFetch();
  f.rememberCloudRow(hit.payload,hit.updated_at);
  assert.equal(hit.payload.synthetic.length,large.synthetic.length);
 }
 f.tick(50000);await f.cloudSafetyFetch();
 assert.deepEqual(f.calls,['payload,updated_at',...Array(5).fill('updated_at'),'payload,updated_at']);
});
