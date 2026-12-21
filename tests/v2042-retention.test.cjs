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
test('correct, unsure and wrong outcomes remain separate; counts by item',()=>{
 const [all,short]=run(item(1,'CCCWCU'));
 assert.deepEqual([all.n,all.C,all.W,all.U,all.items,short.n],[4,2,1,1,1,4]);
});
test('correction requires W then C, pending never enters denominator',()=>{
 const g=run(item(1,'WCC'),item(2,'WCW'),item(3,'WC'),item(4,'UCU'))[6];
 assert.deepEqual([g.n,g.C,g.W,g.pending],[2,1,1,1]);
});
test('all five gap bands include exact boundaries',()=>{
 const inputs=[1,3,4,7,8,14,15,30,31,60].map(gap=>{
  const date=new Date(Date.parse(day(30))-gap*86400000).toISOString().slice(0,10);
  return {...item(gap,''),createdAt:date,reviewHistory:[{...event(1,'C'),date},event(30,'U')]};
 });
 assert.deepEqual(Array.from(run(...inputs).slice(1,6),g=>g.U),[2,2,2,2,2]);
});
test('90-day window anchored on outcome, future and stale outcomes excluded',()=>{
 const m={...item(1,''),createdAt:'2026-01-01',reviewHistory:[91,90,89,0,-1].map(offset=>({...event(1,'C'),date:new Date(Date.parse(day(30))-offset*86400000).toISOString().slice(0,10)}))};
 assert.equal(run(m)[0].n,2);
});
test('closing only when first correct follows weak regular response, retry never counts',()=>{
 const m=item(1,'WU');m.reviewHistory[0].at=at(1,9);
 const first={at:at(1,22),day:day(1),choice:'X',result:'정답'};
 m.camoReviewClosingV1={[day(1)]:{first,retry:{...first}}};
 assert.equal(run(m)[7].U,1);
 first.at=at(1,8);assert.equal(run(m)[7].n,0);
 first.at=at(1,22);first.result='오답';assert.equal(run(m)[7].n,0);
});
test('fifth to sixth v72 day only, excluding legacy and practice',()=>{
 const m=item(1,'CCCCCCW');m.reviewHistory[0].schedule='legacy';
 m.reviewHistory.push(event(6,'U','practice-v80'));
 assert.equal(run(m)[8].W,1);assert.equal(run(item(2,'CCCCC'))[8].pending,1);
});
test('ambiguous or unknown day breaks sequence; first known response wins',()=>{
 const m=item(1,'CCC');m.reviewHistory.push(event(2,'W'));
 assert.equal(run(m)[0].n,0);
 m.reviewHistory[1].at=at(2,12);m.reviewHistory[3].at=at(2,9);
 assert.equal(run(m)[0].W,1);
 m.reviewHistory[1].schedule='other';assert.equal(run(m)[0].n,0);
});
test('excludes sample and duplicate IDs, filters without mutating inputs',()=>{
 const list=[item(1,'CW'),item(1,'CC'),{...item(2,'CC'),sample:true},item(3,'CU'),{...item(4,'CW'),subject:'정부회계'}];
 const before=JSON.stringify(list);
 assert.equal(analyze(list,'세법','소득세').groups[0].n,1);
 assert.equal(run(...list)[0].n,2);assert.equal(JSON.stringify(list),before);
});
