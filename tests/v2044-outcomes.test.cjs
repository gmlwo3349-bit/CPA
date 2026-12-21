'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx=vm.createContext({window:{CPA_CAMO:require('../assets/camo-v1.js')},document:{getElementById:()=>null}});
vm.runInContext(read('assets/v1289-evidence-core.js'),ctx);
vm.runInContext(read('index.html').match(/const v35TopicParts=[\s\S]*?window.cpaV35TopicParts=v35TopicParts;/)[0],ctx);
vm.runInContext(read('assets/v2012-topics.js'),ctx);
const day=i=>'2026-12-'+String(i).padStart(2,'0');
const at=(i,h)=>new Date(2026,11,i,h).toISOString();
const event=(i,c,schedule='v72')=>({date:day(i),schedule,result:{C:'정답',W:'오답',U:'헷갈림'}[c]});
const item=(id,seq)=>({id,subject:'세법',subsubject:'소득세',chapter:'공제',createdAt:day(1),
 reviewHistory:[...seq].map((c,i)=>event(i+1,c))});
const analyze=(items,...params)=>ctx.window.CPA_RETENTION.retention(items,day(30),...params);
const run=(...items)=>analyze(items).groups;
const confident=(h,choice='X')=>Object.assign(h,{oxChoice:choice,camoConfidenceV1:{version:1,level:'high',correct:false}});
test('repeated confident errors within three prior days and next response',()=>{
 const m=item(1,'WCUWC');confident(m.reviewHistory[0]);confident(m.reviewHistory[3]);
 const before=JSON.stringify(m);assert.equal(run(m)[9].C,1);assert.equal(JSON.stringify(m),before);
 confident(m.reviewHistory[0],'O');assert.equal(run(m)[9].n,0);
 m.reviewHistory[0].camoConfidenceV1=null;assert.equal(run(m)[9].n,0);
});
test('no later review is pending, practice cannot resolve it',()=>{
 const m=item(1,'WW');m.reviewHistory.forEach(h=>confident(h));m.reviewHistory.push(event(3,'C','practice-v80'));
 const r=analyze([m]);assert.equal(r.groups[9].pending,1);assert.equal(r.groups[9].n,0);assert.equal(r.followups.get('1'),'다음 복습 대기');
});
test('fifth correct then first next at least seven days later',()=>{
 const m=item(1,'CCCCCU');m.reviewHistory[5].date=day(12);assert.equal(run(m)[10].U,1);
 m.reviewHistory[5].date=day(11);assert.equal(run(m)[10].n,0);
 m.reviewHistory[5].date=day(13);m.reviewHistory[4].result='오답';assert.equal(run(m)[10].n,0);
});
test('timed outcomes include each boundary only once',()=>{
 const m=item(1,'CCWUCCC');
 [9999,10000,29999,30000,600001,200].forEach((totalMs,i)=>m.reviewHistory[i].camoTimingV1={version:1,decisionMs:totalMs,reviewMs:0,totalMs});
 const g=run(m);assert.deepEqual([g[11].C,g[12].W,g[12].U,g[13].C],[1,1,1,1]);assert.equal(g[11].n+g[12].n+g[13].n,4);
 m.reviewHistory[0].camoTimingV1.reviewMs=2;assert.equal(run(m)[11].n,0);
});
test('last wrong links to first next regular day only',()=>{
 const m=item(1,'WCWUC');assert.equal(analyze([m]).followups.get('1'),day(4)+' · 헷갈림');
 m.reviewHistory.push(event(4,'W'));assert.equal(analyze([m]).followups.get('1'),'순서 확인 불가');
});
