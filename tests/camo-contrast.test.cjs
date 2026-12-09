'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../assets/camo-contrast.js');
const m=(id,subsubject,subject='재무회계',extra={})=>({id,subsubject,subject,...extra});
const link={subject:'재무회계',a:'충당부채',b:'우발부채',verified:true,reference:'synthetic fixture'};
test('only verified explicit links; retains all selected candidates and does not mutate',()=>{
 const selected=[m('a','충당부채'),m('c','리스'),m('b','우발부채')],before=JSON.stringify(selected);
 const r=api.preview({selected,links:[link]});
 assert.deepEqual(r.orderedIds,['a','b','c']);assert.equal(r.pairCount,1);assert.equal(r.inputCount,3);
 assert.deepEqual([...r.positions].sort((a,b)=>a-b),[0,1,2]);assert.equal(JSON.stringify(selected),before);
 assert.equal(api.preview({selected}).changed,false);
 assert.equal(api.preview({selected,links:[{...link,verified:false}]}).changed,false);
 assert.equal(api.preview({selected,links:[{...link,reference:''}]}).pairCount,0);
});
test('rejects cross-subject, duplicate, sample and ambiguous link candidates',()=>{
 const selected=[m('a','충당부채'),m('b','우발부채','기업법'),m('c','우발부채','재무회계',{sample:true}),m('d','우발부채'),m('d','우발부채')];
 assert.equal(api.preview({selected,links:[link]}).pairCount,0);
 assert.equal(api.preview({selected:[m('a','충당부채'),m('b','우발부채')],links:[link,{...link,reference:'conflict'}]}).pairCount,0);
});
test('disjoint pairs, deterministic, hard cap and unchanged multiset',()=>{
 const selected=Array.from({length:30},(_,i)=>m(String(i),i<15?'충당부채':'우발부채'));
 const r=api.preview({selected,links:[link],maxPairs:100});
 assert.equal(r.pairCount,10);assert.equal(new Set(r.pairs.flatMap(p=>[p.first,p.second])).size,20);
 assert.deepEqual([...r.positions].sort((a,b)=>a-b),selected.map((_,i)=>i));
 assert.deepEqual(r,api.preview({selected,links:[link],maxPairs:100}));
 assert.equal(api.preview({selected,links:[link],maxPairs:0}).changed,false);
});
