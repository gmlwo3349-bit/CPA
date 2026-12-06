'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const source=read('assets/v128-app.js').split('/* v128.8.0')[0],analytics=read('assets/v1287-analytics.js');
function fixture(){
 const observers=[],frames=[];
 let document;
 function node(dataset={},text=''){
  const attrs=new Map(),classes=new Set();
  const n={dataset,children:[],parentNode:null,hidden:false,replacements:0,textWrites:0,events:{},
   classList:{add:c=>classes.add(c),contains:c=>classes.has(c),toggle(c,on){if(on===undefined)on=!classes.has(c);if(on)classes.add(c);else classes.delete(c)}},
   appendChild(x){x.parentNode=this;this.children.push(x);return x},
   replaceChildren(...xs){this.replacements++;for(const x of this.children)x.parentNode=null;this.children=[];for(const x of xs)this.appendChild(x)},
   setAttribute(k,v){attrs.set(k,v)},getAttribute:k=>attrs.get(k),hasAttribute:k=>attrs.has(k),removeAttribute:k=>attrs.delete(k),
   addEventListener(k,f){this.events[k]=f},querySelector:()=>null,querySelectorAll:()=>[],focus(){document.activeElement=this}};
  Object.defineProperty(n,'childNodes',{get:()=>n.children});
  Object.defineProperty(n,'textContent',{get:()=>text,set(v){n.textWrites++;text=v}});
  return n;
 }
 const body=node(),nav=node(),bar=node(),sync=node(),pill=node({},'클라우드 연결됨'),save=node({},'저장됨'),status=node({},'진행 0%'),badge=node({mode:'mandatory'},'오늘 필수 200'),queue=node(),focusStatus=node();
 const focus=node(),review=node(),home=node({tab:'dashboard',navGroup:'home'},'홈'),daily=node({tab:'daily',navGroup:'study'},'공부'),timer=node({tab:'timer',navGroup:'study'},'타이머'),heading=node({navGroup:'study'},'학습');
 let active=daily;
 nav.querySelectorAll=s=>s.includes('group-heading')?[heading]:[home,daily,timer];
 nav.querySelector=s=>s.includes('.active')?active:s.includes('dashboard')?home:s.includes('timer')?timer:daily;
 const ids={tabs:nav,cpaP3GroupTabs:bar,syncStatus:pill,cpaV79SaveStatus:save,mistakeProgressText:status,cpaP1ModeBadge:badge,v82QueueInfo:queue,cpaV101Status:focusStatus,cpaV128Focus:focus,reviewPractice:review};
 document={body,activeElement:null,getElementById:k=>ids[k]||null,querySelector:s=>s.includes('status-stack')?sync:null,createElement:()=>node(),addEventListener(){}};
 class MutationObserver{constructor(fn){this.fn=fn;this.targets=[];observers.push(this)}observe(el){this.targets.push(el)}}
 const window={matchMedia:()=>({matches:false})};
 vm.runInNewContext(source,{document,window,MutationObserver,requestAnimationFrame:f=>frames.push(f)});
 const notify=el=>{for(const o of observers)if(o.targets.includes(el))o.fn()};
 return {bar,nav,daily,timer,home,heading,sync,pill,save,status,badge,queue,focusStatus,window,document,observers,notify,setActive:x=>{active=x}};
}
test('Repeated navigation notifications retain the same subtab nodes',()=>{
 const m=fixture(),pills=m.bar.children[1],first=pills.children[0],n=m.bar.replacements;
 m.notify(m.nav);m.notify(m.nav);assert.equal(m.bar.replacements,n);assert.equal(m.bar.children[1],pills);assert.equal(pills.children[0],first);
});
test('Same group tab switch updates active state without replacing focused control',()=>{
 const m=fixture(),pills=m.bar.children[1],first=pills.children[0],second=pills.children[1];second.focus();m.setActive(m.timer);m.notify(m.nav);
 assert.equal(m.bar.children[1],pills);assert.equal(first.classList.contains('active'),false);assert.equal(first.hasAttribute('aria-current'),false);
 assert.equal(second.getAttribute('aria-current'),'page');assert.equal(m.document.activeElement,second);
});
test('Changed group labels rebuild and singleton groups clear only once',()=>{
 const m=fixture(),n=m.bar.replacements;m.heading.textContent='새 학습';m.notify(m.nav);assert.equal(m.bar.replacements,n+1);
 m.setActive(m.home);m.notify(m.nav);assert.equal(m.bar.hidden,true);const cleared=m.bar.replacements;m.notify(m.nav);assert.equal(m.bar.replacements,cleared);
 m.setActive(m.daily);m.notify(m.nav);assert.equal(m.bar.hidden,false);assert.equal(m.bar.children[1].children.length,2);
});
test('Status mirrors share observers and avoid identical text writes',()=>{
 const m=fixture();assert.equal(m.observers.filter(o=>o.targets.includes(m.status)).length,1);
 assert.ok(m.observers.some(o=>o.targets.includes(m.status)&&o.targets.includes(m.queue)&&o.targets.includes(m.focusStatus)));
 assert.ok(m.observers.some(o=>o.targets.includes(m.pill)&&o.targets.includes(m.save)));
 const n=m.badge.textWrites;m.notify(m.status);m.notify(m.queue);assert.equal(m.badge.textWrites,n);
 m.queue.textContent='자유 추가 복습 중';m.notify(m.queue);assert.equal(m.badge.textContent,'자유 추가 복습');assert.equal(m.badge.textWrites,n+1);
 m.notify(m.status);assert.equal(m.badge.textWrites,n+1);
 m.window.cpaV101Focus={active:true};m.notify(m.focusStatus);assert.equal(m.badge.dataset.mode,'focus');
});
test('Analytics redraws when regular and practice breakdown changes even with equal totals',()=>{
 const frames=[];let writes=0,markup='',stats={mandatoryDone:10,uniqueDone:10,regularDone:4,practiceOnlyDone:6};
 const container={classList:{add(){}},setAttribute(){},append(){},addEventListener(){},querySelector:()=>null};
 Object.defineProperty(container,'innerHTML',{get:()=>markup,set:v=>{markup=v;writes++}});
 const root={classList:{contains:()=>false},insertBefore(){}},core={};
 const window={matchMedia:()=>({matches:true}),addEventListener(){}};
 const document={getElementById:id=>id==='analytics'?root:id==='cpaV126Core'?core:null,createElement:()=>container,querySelector:()=>null};
 const observers=[];
 class MutationObserver{constructor(fn){observers.push(fn)}observe(){}}
 vm.runInNewContext(analytics,{document,window,state:{logs:[],mistakes:[],yptDaily:[]},v125DailyStats:()=>stats,MutationObserver,requestAnimationFrame:f=>frames.push(f)});
 const flush=()=>{while(frames.length)frames.shift()()};
 flush();assert.match(markup,/정규 4개 · 보충·추가 6개/);assert.equal(writes,1);
 observers[0]();observers[0]();flush();assert.equal(writes,1);
 stats={...stats,regularDone:5,practiceOnlyDone:5};observers[0]();flush();assert.equal(writes,2);assert.match(markup,/정규 5개 · 보충·추가 5개/);
});
