'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html'),shadow=read('assets/v127-shadow.js');
const take=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return html.slice(i,j);};
const core=[
 take('function v72Active(m)','function v72EnablePlan(m,at)'),
 take('function cpaV80PracticeToday(m,date)','function isoToday()'),
 take('let v82ExtraAllowance=','function v82Range(m,desired'),
 take('function v73AnswerOf(m)','function v73SetOX(value)')
].join('\n');
const date='2026-12-06';
const row=(d,schedule='v72',result='정답')=>({date:d,schedule,result});
const question=(id,attrs={})=>({id,subject:'세법',status:'복습 필요',nextReview:'2026-12-05',reviewHistory:[],memoryPlan:{kind:'spaced5-v72',active:true,target:5,recovery:false},...attrs});
function fixture(){
 const done=Array.from({length:196},(_,i)=>question('done'+i,{nextReview:'2026-12-12',reviewHistory:[row(date)]}));
 return {mistakes:[...done,
 question('counted',{reviewHistory:[row(date,'practice-v80')]}),
 question('due',{lastResult:'오답',reviewHistory:[row('2026-12-01','v72','오답')]}),
 question('blocked',{oxMode:true,actualJudgment:''}),
 question('old',{nextReview:'2026-12-20',reviewHistory:[row('2026-11-01')]}),
 question('recent',{nextReview:'2026-12-20',reviewHistory:[row('2026-12-01')]}),
 question('yesterday',{nextReview:'2026-12-20',reviewHistory:[row('2026-12-05')]}),
 question('sample',{sample:'예'})
 ],extension:{opaque:'preserve'}};
}
function node(){
 return {children:[],listeners:{},textContent:'',open:true,value:'priority',attrs:{},
 append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(k,v){this.attrs[k]=v},
 addEventListener(k,fn){this.listeners[k]=fn}};
}
function mount(s=fixture()){
 const elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],node()]));
 const get=id=>elements.get(id)||null;
 const document={getElementById:get,createElement:()=>node()};
 const window={};const deny=()=>{throw Error('unexpected write or network')};
 const storage={setItem:deny,removeItem:deny,clear:deny,getItem:()=>null};
 function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
 const ctx=vm.createContext({state:freeze(s),window,document,isoToday:()=>date,activeReviewId:null,localStorage:storage,sessionStorage:storage,fetch:deny,queueCloudSave:deny,requestAnimationFrame:f=>f()});
 vm.runInContext(core,ctx);
 const queue=()=>JSON.stringify(vm.runInContext('v82DueQueue()',ctx));
 const before=queue();
 vm.runInContext(shadow,ctx);
 return {ctx,window,get,queue,before,state:s};
}
const textOf=n=>[n.textContent,...n.children.map(textOf)].join(' ');
test('Actual HTML IDs mount the shadow panel and render both comparison tables on open',()=>{
 const m=mount();
 assert.ok(m.get('cpaV127Shadow'));assert.ok(m.get('cpaV127Rows'));assert.ok(m.get('cpaV127QueuePreview'));
 m.get('cpaV127Shadow').listeners.toggle({target:{open:true}});
 assert.match(m.get('cpaV127Summary').textContent,/현재 대상/);
 assert.ok(m.get('cpaV127Rows').children.length>0);
 assert.match(textOf(m.get('cpaV127Balance')),/과목별 추천 분포/);
 assert.match(textOf(m.get('cpaV127QueuePreview')),/대안 의무 대기열 \(미적용\)/);
});
test('Real legacy queue and frozen state remain unchanged after repeated shadow refresh',()=>{
 const m=mount(),before=JSON.stringify(m.state);
 m.window.CPA_V127_RENDER();m.get('cpaV127Refresh').listeners.click();
 assert.equal(m.queue(),m.before);assert.equal(JSON.stringify(m.state),before);
 const q=JSON.parse(m.before),ids=q.queue.map(x=>x.id);
 assert.equal(q.remaining,3);assert.ok(ids.includes('counted'));assert.ok(ids.includes('due'));
 assert.ok(!ids.includes('blocked'));assert.ok(!ids.includes('yesterday'));assert.ok(!ids.includes('sample'));
 const t=textOf(m.get('cpaV127QueuePreview'));
 assert.match(t,/남은 목표 3개/);assert.match(t,/정규 2개 \/ 보충 2개/);
 assert.match(t,/신규 고유 3개/);assert.match(t,/이미 집계 1개/);assert.match(t,/부족 0개/);
});
test('Extra mode does not render a mandatory preview or change the real queue',()=>{
 const m=mount();vm.runInContext('v125ExtraMode=true',m.ctx);const before=m.queue();
 m.window.CPA_V127_RENDER();
 assert.match(textOf(m.get('cpaV127QueuePreview')),/기본 200문항 모드에서만 표시/);
 assert.equal(m.queue(),before);
});
test('Explicit extra allowance likewise suppresses mandatory preview',()=>{
 const m=mount();vm.runInContext('v82ExtraAllowance=50',m.ctx);const before=m.queue();
 m.window.CPA_V127_RENDER();assert.match(textOf(m.get('cpaV127QueuePreview')),/기본 200문항 모드에서만 표시/);
 assert.equal(m.queue(),before);
});
test('Date mode and pinned active question are unaffected by observational render',()=>{
 const m=mount();m.get('v122PriorityMode').value='date';m.ctx.activeReviewId='recent';
 const before=m.queue();m.window.CPA_V127_RENDER();
 assert.equal(m.queue(),before);assert.equal(m.ctx.activeReviewId,'recent');assert.equal(m.get('v122PriorityMode').value,'date');
});
test('No candidate data is persisted or mutated even when preview is empty',()=>{
 const m=mount({mistakes:[],extension:{opaque:'preserve'}}),before=JSON.stringify(m.state);
 m.window.CPA_V127_RENDER();assert.match(textOf(m.get('cpaV127QueuePreview')),/부족 200개/);
 assert.equal(m.queue(),m.before);assert.equal(JSON.stringify(m.state),before);
});

// Research-only unit-proxy knowledge model regression.
require('./camo-knowledge.test.cjs');

// Research-only transfer assessment regression.
require('./camo-transfer.test.cjs');

// CAMO integrated local aggregate audit regression.
require('./camo-research-audit.test.cjs');

require('./camo-review-timing.test.cjs');

require('./camo-review-cost.test.cjs');

require('./camo-research-dashboard.test.cjs');
require('./camo-research-statistics.test.cjs');

require('./camo-shadow-compare.test.cjs');

require('./camo-confidence.test.cjs');
