'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const policy=require('../assets/review-coverage.js'),mirror=require('../assets/v2013-allocator.js');
const html=fs.readFileSync('index.html','utf8'),day='2026-12-22';
function part(from,to){const i=html.indexOf(from),j=html.indexOf(to,i+from.length);assert.ok(i>=0&&j>i);return html.slice(i,j)}
const range=(count,fn)=>Array.from({length:count},(_,i)=>fn(i));
function item(id,rounds=5){
 const history=[2,5,8,11,16,18].slice(0,rounds).map(d=>({date:'2026-12-'+String(d).padStart(2,'0'),result:'정답',schedule:'v72'}));
 return {id,subject:'세법',oxMode:true,actualJudgment:'X',status:rounds>=5?'유지 복습':'집중 복습',reviewCount:rounds,createdAt:'2026-12-01',
  nextReview:day,lastReview:history.at(-1)?.date||'',lastResult:rounds?'정답':'',reviewHistory:history,
  memoryPlan:{kind:'spaced5-v72',phase:rounds>=5?'maintenance':'initial',active:true,anchorDate:'2026-12-01'},finalNote:true};
}
const source=[part('const V72_OFFSETS=', 'function v72ProgressLabel('),part('const REVIEW_INTERVALS=', 'function v82SpreadExisting('),
 part('function v73AnswerOf(', 'function v73SetOX(')].join('\n');
function live(items,mode='smart',day='2026-12-22'){
 const ctx=vm.createContext({state:{mistakes:items},document:{getElementById:()=>({value:mode})},activeReviewId:null,CPA_COVERAGE:policy,dateISO:()=>day,isoToday:()=>day,window:{}});
 return vm.runInContext(source+'\n({queue:v82DueQueue,range:v82Range,quota:v82Target,extra:()=>{v82ExtraAllowance=50},allowance:()=>v82ExtraAllowance})',ctx);
}
test('only complete, distinct, all-correct histories may retire',()=>{
 const m=item('a');const before=JSON.stringify(m);
 assert.equal(policy.archived(m,day),true);assert.equal(JSON.stringify(m),before);
 assert.equal(policy.archived(item('q',4),day),false);
 assert.equal(policy.archived(item('q',6),day),true);
 assert.equal(policy.archived(m,'2026-12-21'),false);
 for(const mutate of [
  x=>x.reviewCount++,x=>x.reviewHistory[1].result='헷갈림',x=>x.reviewHistory[2].result='오답',
  x=>x.reviewHistory[4].date=x.reviewHistory[0].date,x=>x.memoryPlan.recovery=true,
  x=>x.camoClosing={first:{result:'오답'}},x=>x.camoReviewClosingV1={a:{first:{result:'헷갈림'},retry:{result:'정답'}}},
  x=>x.reviewHistory.push({schedule:'practice-v80',result:'정답',date:day,wrongAttempts:1,attempts:2,correctAttempts:1}),
  x=>x.reviewHistory[1].date='2026-02-30',x=>x.reviewHistory[1].camoConfidenceV1={correct:false}
 ]){
  const v=item('b');mutate(v);assert.equal(policy.archived(v,day),false,String(mutate));
 }
});
test('keep remains in mastered and scheduled views, preserves original date, notes and history',()=>{
 const m=item('x'),d=JSON.stringify(m);
 for(const value of [false,true,false]){
  if(value)m.keepInReview=true;else delete m.keepInReview;
  assert.equal(policy.mastered(m,day),true);
  assert.equal(policy.archived(m,day),!value);
  assert.equal(live([m]).queue().queue.length,Number(value));
  assert.equal(mirror.buildMandatoryQueue({mistakes:[m]},day).queue.length,Number(value));
 }
 assert.equal(JSON.stringify(m),d);
 const future={...m,nextReview:'2027-01-03'};
 assert.equal(live([future]).queue().queue.length,0);
 assert.equal(mirror.buildMandatoryQueue({mistakes:[future]},day).supplementCount,0);
});
test('first deadline is virtual; historical targets, priority and mirror agree',()=>{
 const items=range(310,i=>item('repeat'+i,2));
 const retry=item('error',1);retry.lastResult='오답';retry.memoryPlan.recovery=true;
 items.push(retry,...range(90,i=>({...item('first'+i,0),createdAt:'2026-12-19',nextReview:'2026-12-26',memoryPlan:{...item('n',0).memoryPlan,anchorDate:'2026-12-19'}})));
 const before=JSON.stringify(items);
 for(const mode of ['smart','date']){
  const a=live(items,mode);
  assert.equal(a.quota('2026-12-08'),200);assert.equal(a.quota('2026-12-21'),250);assert.equal(a.quota(day),300);
  const q=a.queue().queue;
  assert.equal(q.length,300);
  assert.deepEqual(Array.from(q,x=>x.id),mirror.buildMandatoryQueue({mistakes:items},day,{priorityMode:mode}).queue.map(e=>e.id));
  if(mode==='smart'){assert.equal(q[0].id,'error');assert.equal(q.slice(1,81).filter(x=>!x.reviewCount).length,80)}
  a.extra();assert.equal(a.queue().queue.length,350);
 }
 assert.equal(JSON.stringify(items),before);
});
test('daily reserve survives per-answer refresh and saved first reviews reduce the reserve',()=>{
 const items=range(90,i=>({...item('first'+i,0),createdAt:'2026-12-19',memoryPlan:{...item('n',0).memoryPlan,anchorDate:'2026-12-19'}})).concat(range(250,i=>({...item('repeat'+i,2),nextReview:'2026-12-09'})));
 const a=live(items);
 for(let i=0;i<80;i++){
  const q=a.queue().queue[0];assert.equal(q.reviewCount,0);
  q.reviewHistory.push({schedule:'v72',date:day,result:'정답'});q.reviewCount++;q.lastReview=day;q.nextReview='2026-12-27';
 }
 assert.equal(policy.firstDone(items,day),80);
 const q=live(JSON.parse(JSON.stringify(items))).queue();
 assert.equal(q.queue.length,220);assert.match(q.queue[0].id,/repeat/);
});
test('350 unique answers release the optional block for the separate CAMO closing stage',()=>{
 const items=range(350,i=>({...item('r'+i,1),reviewHistory:[{date:day,schedule:'v72',result:'정답'}],lastReview:day}));
 const api=live([...items,item('pending',1)]);api.extra();assert.equal(api.queue().queue.length,0);assert.equal(api.allowance(),0);
});
test('archive controls persist across a reload, roll back a failed save and never toggle FINAL NOTE',()=>{
 let disk=JSON.stringify({mistakes:[item('keep'),{...item('no',1),finalNote:false}]}),allow=true;
 const original=disk;
 function boot(){
  const state=JSON.parse(disk),nodes={};
  const node=id=>nodes[id]??={value:'',classList:{toggle(){}},focus(){},addEventListener(k,f){this[k]=f},getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}};
  const document={getElementById:node,querySelector:()=>node('coverageAll'),querySelectorAll:()=>[]};
  const ctx=vm.createContext({state,document,CPA_COVERAGE:policy,isoToday:()=>day,esc:String,v73IsOX:()=>true,v73AnswerOf:()=>true,
   save(){if(allow)disk=JSON.stringify(state);return allow}});
  vm.runInContext(part('const V72_OFFSETS=', 'function v72RefreshOverview(')+part('let cpaV49MistakeLimit=',"document.getElementById('v82SaveTarget')?.addEventListener"),ctx);
  node('coverageShelf').click();
  return {node,ctx,change:checked=>node('mistakeList').change({target:{closest:()=>({checked,dataset:{reviewKeep:'keep'}})}})};
 }
 let app=boot();assert.match(app.node('mistakeList').innerHTML,/data-review-keep="keep"/);
 assert.doesNotMatch(app.node('mistakeList').innerHTML,/data-edit-mistake="no"/);
 app.change(true);app=boot();
 assert.match(app.node('mistakeList').innerHTML,/data-review-keep="keep" checked/);
 assert.equal(app.node('coverageShelf').textContent,'5회독 전부 정답 1');
 assert.equal(app.node('coverageKept').textContent,'계속 복습 1');
 app.node('coverageKept').click();allow=false;app.change(false);
 assert.equal(app.ctx.state.mistakes[0].keepInReview,true);
 allow=true;app.change(false);assert.equal(disk,original);
 assert.equal(app.node('coverageKept').textContent,'계속 복습 0');
});

const asOf='2026-12-27';
function mixed(){
 const make=(prefix,n,k,anchor='2026-12-01')=>range(n,i=>{
  const m=item(prefix+i,k);
  m.createdAt=m.memoryPlan.anchorDate=anchor;
  m.nextReview=k?asOf:'2026-12-30';
  if(prefix==='R'){m.lastResult=m.reviewHistory[0].result='오답';m.memoryPlan.recovery=true}
  return m;
 });
 return [...make('R',215,1),...make('G',450,2),...make('Y',70,0,'2026-12-26'),...make('B',150,0,'2026-12-22')];
}
test('balanced D+1 applies without modifying stored dates, old policy or archive',()=>{
 const m=mixed().find(x=>x.id==='Y0'),before=JSON.stringify(m);
 assert.equal(policy.dueDate(m,'2026-12-26'),'2026-12-29');
 assert.equal(policy.dueDate(m,asOf),asOf);
 assert.equal(JSON.stringify(m),before);
 assert.equal(policy.dueDate(item('archived'),asOf),'');
});
test('balanced live and estimate agree, retain every candidate and allow manual overrides',()=>{
 const ms=mixed(),before=JSON.stringify(ms);
 for(const mode of ['balanced','smart','date']){
  const app=live(ms,mode,asOf),q=app.queue().queue;
  assert.deepEqual(Array.from(q,m=>m.id),mirror.buildMandatoryQueue({mistakes:ms},asOf,{priorityMode:mode}).queue.map(e=>e.id));
  if(mode==='balanced'){
   assert.equal(q.slice(0,100).filter(m=>!m.reviewCount).length,20);
   assert.equal(q.filter(m=>m.id.startsWith('G')).length,40);
   app.extra();assert.equal(new Set(app.queue().queue).size,350);
   const all=policy.rank(ms,ms,asOf,false,true);
   assert.equal(all.length,ms.length);assert.equal(new Set(all).size,ms.length);
  }else assert.equal(q[0].id[0],mode==='smart'?'R':'B');
 }
 assert.equal(JSON.stringify(ms),before);
});
test('balanced reserves survive each save and a reload, including wrong first answers',()=>{
 let ms=mixed(),app=live(ms,'balanced',asOf);
 const totals={R:0,G:0,Y:0,B:0};
 for(let i=0;i<300;i++){
  if(i===89){ms=JSON.parse(JSON.stringify(ms));app=live(ms,'balanced',asOf)}
  const m=app.queue().queue[0];
  totals[m.id[0]]++;
  const result=i%2?'오답':'정답';
  m.reviewHistory.push({date:asOf,schedule:'v72',result});
  m.lastReview=asOf;m.lastResult=result;m.reviewCount++;m.nextReview='2026-12-28';
 }
 assert.deepEqual(totals,{R:200,G:40,Y:40,B:20});
 assert.equal(app.queue().queue.length,0);
});

test('new preference defaults to balanced and saves manual overrides independently',()=>{
 const code=part("const mode=$('v122PriorityMode');","const review=$('mistakes');if(review)");
 assert.match(html,/id="v122PriorityMode"><option value="balanced"/);
 const store=new Map([['CPA_V122_PRIORITY_MODE','date']]);
 function mount(){
  const desc={},mode={value:'balanced',addEventListener:(event,fn)=>{mode.change=fn}};
  vm.runInNewContext(code,{$:id=>id==='v122PriorityMode'?mode:desc,activeReviewId:1,
   localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)}});
  return {mode,desc};
 }
 const {mode,desc}=mount();assert.equal(mode.value,'balanced');assert.match(desc.textContent,/60개/);
 for(const value of ['date','smart','balanced']){
  mode.value=value;mode.change();assert.equal(mount().mode.value,value);
 }
 assert.equal(store.get('CPA_V122_PRIORITY_MODE'),'date');
});
test('two-day overdue recovery is protected and smaller pools release unused slots',()=>{
 const items=mixed().filter(m=>m.id.startsWith('R')||m.id.startsWith('G'));
 const old=items.find(m=>m.id==='G0');
 old.memoryPlan.recovery=true;old.nextReview='2026-12-25';
 const q=live(items,'balanced',asOf).queue().queue;
 assert.equal(q[0],old);assert.equal(q.length,300);
 assert.equal(q.filter(m=>m.id.startsWith('R')).length,215);
});

test('D+1 is also the load-balancing ceiling for new schedules only',()=>{
 const m=mixed().find(m=>m.id==='Y0');
 const api=live([m],'balanced',asOf);
 m.createdAt=m.memoryPlan.anchorDate=asOf;
 assert.equal(api.range(m,'2026-12-28',asOf).latest,'2026-12-28');
 m.createdAt=m.memoryPlan.anchorDate='2026-12-26';
 assert.equal(api.range(m,asOf,'2026-12-26').latest,'2026-12-29');
 const ordinary=item('ordinary',2);ordinary.memoryPlan.anchorDate='2026-12-02';
 assert.equal(api.range(ordinary,'2026-12-28',asOf).latest,'2027-01-01');
});
