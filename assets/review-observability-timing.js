/* V201.6 local observation only. No schedule, answer content, state writes, sync or timers. */
(function(){
 'use strict';
 const DAY=86400000;
 const asDay=ms=>new Date(ms).toISOString().slice(0,10);
 const kst=ms=>Number.isFinite(ms)?asDay(ms+9*3600000):'';
 const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&asDay(Date.parse(d))===d;
 const since=d=>asDay(Date.parse(d)-34*DAY);
 const key=(day,id,kind)=>JSON.stringify([day,id,kind]);
 const closing=k=>k==='closingFirst'||k==='closingRetry';
 const label=k=>k==='first'?'closingFirst':'closingRetry';
 const real=m=>m&&m.id&&m.sample!==true&&m.sample!=='예';
 const compatible=(a,b)=>a&&b&&b.mono>=a.mono&&b.wall>=a.wall&&
  Math.abs((b.wall-a.wall)-(b.mono-a.mono))<=2000&&kst(a.wall)===kst(b.wall);
 // Use the existing CAMO pilot's bounds with a constant marker (never copy the answer).
 // Compress the gap between answer and feedback for closing attempts only.
 function duration(start,choice,feedback,end){
  if(!compatible(start,choice)||!compatible(choice,feedback)||!compatible(feedback,end))return null;
  const core=typeof timingCore==='function'?timingCore():typeof require==='function'?require('./camo-review-timing.js'):null;
  if(!core)return null;
  const check=core.create();
  check.start('obs',start);
  if(!check.choose('obs','O',choice))return null;
  const t=check.finish('obs','O',{mono:choice.mono+(end.mono-feedback.mono),wall:choice.wall+(end.wall-feedback.wall)});
  if(!t)return null;
  return {decisionMs:t.decisionMs,totalMs:t.totalMs,feedbackMs:t.reviewMs,
   intervals:[[start.wall,choice.wall],[feedback.wall,end.wall]]};
 }
 // Key: [account, app day, phase, id, compact-attempt ordinal].
 // Empty day is reserved for immutable original dates, retained beyond detailed timing.
 function mergeRecord(old,row){
  if(!old)return row;
  const kind=row.key[2];
  if(kind==='registration'||old.conflict)return old;
  if(kind==='snapshot')return old.at>row.at?old:row;
  if(JSON.stringify(old)===JSON.stringify(row))return old;
  if(closing(kind)&&old.at===row.at&&old.token===row.token&&old.pending!==row.pending){
   return old.pending?row:old;
  }
  return {key:old.key,conflict:true};
 }
 function emptyDay(day){
  return {day,expected:0,timed:0,missing:0,conflicts:0,interrupted:0,complete:false,totalMs:0,
   regularN:0,regularMs:0,practiceN:0,practiceMs:0,closingFirstN:0,closingFirstMs:0,
   closingRetryN:0,closingRetryMs:0,decisionMs:0,feedbackMs:0,extraN:0,extraMs:0,focusN:0,focusMs:0};
 }
 function validSample(row,day){
  if(!Number.isInteger(row.totalMs)||row.totalMs<500||row.totalMs>600000||
     !Number.isInteger(row.decisionMs)||row.decisionMs<250||!Number.isInteger(row.feedbackMs)||row.feedbackMs<0||
     row.totalMs!==row.decisionMs+row.feedbackMs||row.intervals?.length!==2)return false;
  return row.intervals.every(([a,b],i)=>a<=b&&kst(a)===day&&kst(b)===day&&
   Math.abs(b-a-(i?row.feedbackMs:row.decisionMs))<=2001)&&row.intervals[0][1]<=row.intervals[1][0];
 }
 function aggregate(items,asOf,rows,status='ok'){
  const first=since(asOf),days=new Map(),ledger=new Map(),current=new Map();
  const firstDue=Object.create(null),snapshots=[],registrations=[],observed=[],unique=new Map();
  for(let i=0;i<35;i++){
   const day=asDay(Date.parse(first)+DAY*i);days.set(day,emptyDay(day));
  }
  function expect(id,day,kind,entry,n=1){
   const d=days.get(day);if(!d)return;
   const k=key(day,id,kind),prev=ledger.get(k);
   const invalid=!Number.isSafeInteger(n)||n<1||n>100000;
   if(invalid)n=1;
   if(prev){
    if(prev.at!==entry.at||prev.n!==n){prev.conflict=true;d.conflicts++}
    return;
   }
   d.expected+=n;
   const conflict=invalid||!['정답','오답','헷갈림'].includes(entry.result)||
    (closing(kind)&&(entry.day!==day||!['O','X','?'].includes(entry.choice)));
   if(conflict)d.conflicts++;
   ledger.set(k,{n,at:entry.at,conflict});
  }
  for(const m of items){
   if(!real(m))continue;
   const id=String(m.id);current.set(id,m.camoRegisteredAt);
   for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
    if(!h||!days.has(h.date))continue;
    if(h.schedule==='practice-v80')expect(id,h.date,'practice',h,h.attempts??1);
    else expect(id,h.date,'regular',h);
   }
   for(const [day,c] of Object.entries(m.camoReviewClosingV1||{})){
    if(!days.has(day))continue;
    for(const k of ['first','retry'])if(c?.[k])expect(id,day,label(k),c[k]);
   }
  }
  for(const row of rows){
   const [,day,kind,id]=row.key;
   if(kind==='registration'){
    registrations.push({id,day:kst(Date.parse(row.at)),at:row.at});
    if(current.has(id)&&row.at===current.get(id)&&valid(row.due))firstDue[id]=row.due;
    continue;
   }
   if(!days.has(day))continue;
   observed.push(day);
   if(kind==='snapshot'){snapshots.push({day,...row.stats,observedAt:row.at});continue}
   const k=JSON.stringify(row.key);unique.set(k,mergeRecord(unique.get(k),row));
  }
  for(const r of registrations)if(days.has(r.day))observed.push(r.day);
  const candidates=[],intervals=[],quarantine=new Set();
  for(const row of unique.values()){
   const [,day,kind,id,n]=row.key,d=days.get(day),source=ledger.get(key(day,id,kind));
   if(!source||source.conflict||row.conflict||!Number.isInteger(n)||n<1||n>source.n||
      (n===source.n?row.at!==source.at:!(Date.parse(row.at)<Date.parse(source.at)))){
    d.conflicts++;continue;
   }
   if(row.pending||row.invalid||kst(Date.parse(row.at))!==day||!validSample(row,day)){
    d.interrupted++;continue;
   }
   candidates.push(row);
   for(const [start,end] of row.intervals)if(end>start)intervals.push({start,end,row});
  }
  // Sweep active ranges across tabs, not the save gap or the 10-minute retry wait.
  intervals.sort((a,b)=>a.start-b.start);let farthest;
  for(const i of intervals){
   if(farthest&&i.start<farthest.end&&i.row!==farthest.row){
    quarantine.add(i.row);quarantine.add(farthest.row);
   }
   if(!farthest||i.end>farthest.end)farthest=i;
  }
  for(const r of candidates){
   const [,day,kind]=r.key,d=days.get(day);
   if(quarantine.has(r)){d.conflicts++;continue}
   d.timed++;d.totalMs+=r.totalMs;d[kind+'N']++;d[kind+'Ms']+=r.totalMs;
   if(closing(kind)){d.decisionMs+=r.decisionMs;d.feedbackMs+=r.feedbackMs}
   for(const flag of ['extra','focus'])if(r[flag]){d[flag+'N']++;d[flag+'Ms']+=r.totalMs}
  }
  for(const d of days.values()){
   d.missing=d.expected-d.timed;
   d.complete=status==='ok'&&d.expected>0&&!d.missing&&!d.conflicts&&!d.interrupted;
  }
  observed.sort();snapshots.sort((a,b)=>a.day.localeCompare(b.day));
  return {status,device:'이 기기',fromDay:observed[0]||null,throughDay:observed[observed.length-1]||null,
   days:[...days.values()],firstDue,snapshots,registrations};
 }

 // IndexedDB only. No synchronous fallback to the app's storage. Transactions share
 // a single per-origin database but every access is bounded to the initiating account.
 function indexedStore(){
  let opened,cleaned='';
  function open(){
   if(opened)return opened;
   opened=new Promise((resolve,reject)=>{
    const req=indexedDB.open('cpaReviewObservabilityV1',1);
    let blocked=false;
    req.onupgradeneeded=()=>req.result.createObjectStore('events',{keyPath:'key'});
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>{blocked=true;reject(Error('blocked'))};
    req.onsuccess=()=>{
     const db=req.result;
     if(blocked){db.close();return}
     db.onversionchange=()=>{db.close();opened=null};
     db.onclose=()=>{opened=null};
     resolve(db);
    };
   }).catch(e=>{opened=null;throw e});
   return opened;
  }
  async function run(mode,fn){
   const db=await open();
   return new Promise((resolve,reject)=>{
    const tx=db.transaction('events',mode);
    tx.onabort=()=>reject(tx.error||Error('aborted'));
    const done=fn(tx.objectStore('events'));tx.oncomplete=()=>resolve(done?.());
   });
  }
  async function prune(owner){
   const today=kst(Date.now()),stamp=owner+':'+today;
   if(cleaned===stamp)return;
   const expired=IDBKeyRange.bound([owner,'0'],[owner,since(today)],false,true);
   await run('readwrite',store=>{store.delete(expired)});
   cleaned=stamp;
  }
  return {
   async write(row){
    const [owner,day]=row.key;
    await prune(owner);
    await run('readwrite',s=>{
     const req=s.get(row.key);
     req.onsuccess=()=>{
      const next=mergeRecord(req.result,row);
      if(next===req.result)return;
      if(req.result){s.put(next);return}
      // Fail closed above the daily safety bound rather than evicting recent events.
      const count=s.count(IDBKeyRange.bound([owner,day],[owner,day,[]]));
      count.onsuccess=()=>{
       if(count.result>=(day?2000:30000)){s.transaction.abort();return}
       s.put(next);
      };
     };
    });
   },
   async read(owner){
    await prune(owner);
    return run('readonly',s=>{
     const q=s.getAll(IDBKeyRange.bound([owner],[owner,[]]));return ()=>q.result;
    });
   }
  };
 }
 function create({db,owner,watch,now,foreground=()=>true}){
  let pendingRegular,closingReview,regular,feedback;
  let chain=Promise.resolve();
  const failures=new Set();
  function submit(row){
   chain=chain.then(()=>db.write(row)).catch(()=>{failures.add(row.key[0])});
  }
  function cancel(a){if(a){a.stop?.();a.stop=null}}
  function interrupt(){
   // A focus event may immediately rerender the same question. Keep a tombstone,
   // not a fresh start time, until the item is answered or replaced.
   function interrupted(a){
    cancel(a);
    return a&&(a.start||a.interrupted)?{id:a.id,account:a.account,kind:a.kind,interrupted:true}:null;
   }
   regular=interrupted(regular);closingReview=interrupted(closingReview);
   cancel(feedback);feedback=pendingRegular=null;
  }
  function show(old,id,kind,el){
   const account=owner();cancel(old);
   const a=old?.id===id&&old.kind===kind&&old.account===account&&!old.choice?old:{id,kind,account};
   if(el&&!a.start&&!a.interrupted)a.stop=watch(el,()=>{if(foreground()&&a.account===owner()&&!a.start)a.start=now()});
   return a;
  }
  function choose(a,id,kind){
   cancel(a);
   if(a?.id!==id||a.kind!==kind||a.choice||!a.start||a.account!==owner()||!foreground())return null;
   a.choice=now();return a;
  }
  function regularFinish(id){
   const a=regular;cancel(a);regular=null;
   pendingRegular=a?.id===id&&a.choice&&foreground()?{...a,end:now()}:null;
  }
  function regularSaved(id,entry,mode={},ordinal){
   const a=pendingRegular;pendingRegular=null;
   const account=owner(),kind=entry.schedule==='practice-v80'?'practice':'regular';
   if(!valid(entry.date)||!id||(a&&a.account!==account))return;
   const n=kind==='practice'?(ordinal??mode.attempts??entry.attempts??1):1;
   const t=a?.id===id&&a.account===account&&kst(a.start.wall)===entry.date?
    duration(a.start,a.choice,a.choice,a.end):null;
   submit({key:[account,entry.date,kind,id,n],at:entry.at,extra:!!mode.extra,focus:!!mode.focus,
    ...(t||{invalid:true})});
  }
  function closingSaved(id,kind,entry){
   const a=closingReview;cancel(a);cancel(feedback);closingReview=feedback=null;
   const account=owner();
   if(!valid(entry.day)||!id||(a&&a.account!==account))return;
   const row={key:[account,entry.day,label(kind),id,1],at:entry.at};
   if(a?.id!==id||a.kind!==kind||a.account!==account||!a.choice||
      kst(a.start.wall)!==entry.day||!compatible(a.start,a.choice)){
    submit({...row,invalid:true});return;
   }
   // The pending record cannot contribute to total until explicit feedback completion.
   row.token=JSON.stringify([a.start.wall,a.choice.wall,a.start.mono,a.choice.mono]);
   submit({...row,pending:true});
   feedback={account,row,decision:a};
  }
  function closingFeedback(el){
   const a=feedback;
   if(!a||a.start||!el)return;
   cancel(a);a.stop=watch(el,()=>{if(foreground()&&a.account===owner()&&!a.start)a.start=now()});
  }
  function closingNext(){
   const a=feedback;cancel(a);feedback=null;
   if(!a?.start||a.account!==owner()||!foreground())return;
   const t=duration(a.decision.start,a.decision.choice,a.start,now());
   if(t&&t.feedbackMs>0)submit({...a.row,pending:false,...t});
  }
  function registered(id,due,at){
   if(id&&valid(due)&&Number.isFinite(Date.parse(at)))submit({key:[owner(),'','registration',id],at,due});
  }
  function snapshot(day,stats){
   const {firstOverdue,regularDue,firstPending,firstUnknown,observedAt}=stats;
   if(!valid(day)||day!==kst(Date.parse(observedAt))||day!==kst(now().wall))return;
   if(![firstOverdue,regularDue,firstPending,firstUnknown].every(n=>Number.isSafeInteger(n)&&n>=0))return;
   submit({key:[owner(),day,'snapshot'],at:observedAt,stats:{firstOverdue,regularDue,firstPending,firstUnknown}});
  }
  async function report(items,asOf){
   const account=owner();
   let rows=[],status;
   try{
    await chain;rows=await db.read(account);
    status=failures.has(account)?'partial':'ok';
   }catch(_){status='unavailable'}
   if(account!==owner())return aggregate([],asOf,[],'unavailable');
   return aggregate(items,asOf,rows,status);
  }
  return {
   registered,snapshot,report,interrupt,
   regularShown(id,el){regular=show(regular,id,'regular',el)},
   regularChoice(id){regular=choose(regular,id,'regular')},
   regularHidden(){cancel(regular);regular=null},
   regularFinish,regularSaved,regularFailed(){pendingRegular=null},
   closingShown(id,kind,el){closingReview=show(closingReview,id,kind,el)},
   closingChoice(id,kind){closingReview=choose(closingReview,id,kind)},
   closingHidden(){cancel(closingReview);cancel(feedback);closingReview=feedback=null},
   closingFailed(){cancel(closingReview);closingReview=null},closingSaved,closingFeedback,closingNext
  };
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={create,aggregate,mergeRecord,indexedStore};
 if(typeof document==='undefined'||typeof window==='undefined')return;
 function watch(el,visible){
  if(typeof IntersectionObserver!=='function')return;
  let active=true;
  const stop=()=>{active=false;observer.disconnect()};
  const observer=new IntersectionObserver(entries=>{
   if(!active||!el.isConnected)return;
   if(entries.some(e=>e.target===el&&e.isIntersecting&&e.intersectionRect.height>0)){
    stop();visible();
   }
  });
  observer.observe(el);return stop;
 }
 const tab=document.getElementById('mistakes');
 const foreground=()=>document.visibilityState==='visible'&&tab&&!tab.classList.contains('hidden');
 const api=create({db:indexedStore(),owner:()=>typeof sbUser!=='undefined'&&sbUser?.id?'user:'+sbUser.id:'local',
  now:()=>({mono:performance.now(),wall:Date.now()}),watch,foreground});
 window.cpaReviewObs=Object.freeze(api);
 window.addEventListener('blur',api.interrupt);
 window.addEventListener('pagehide',api.interrupt);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)api.interrupt()});
 if(tab&&typeof MutationObserver==='function')new MutationObserver(()=>{
  if(tab.classList.contains('hidden'))api.interrupt();
 }).observe(tab,{attributes:true,attributeFilter:['class']});
})();
