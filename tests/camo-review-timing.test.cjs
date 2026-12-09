'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../assets/camo-review-timing.js');
const t=(mono,wall=mono)=>({mono,wall});
test('separate decision and explanation duration, single consumption',()=>{
 const c=create();c.start('q',t(100));assert.ok(c.choose('q','O',t(1100)));assert.deepEqual(c.finish('q','O',t(1600)),{version:1,decisionMs:1000,reviewMs:500,totalMs:1500});assert.equal(c.finish('q','O',t(2000)),null);
});
test('discard incomplete, interrupted, wrong-item, duplicate choice and clock drift',()=>{
 for(const run of [
 c=>{c.start('q',t(0));c.cancel();c.choose('q','O',t(500))},
 c=>{c.start('q',t(0));c.choose('other','O',t(500))},
 c=>{c.start('q',t(0));c.choose('q','O',t(500));c.choose('q','O',t(600))},
 c=>{c.start('q',t(0));c.choose('q','O',t(500,10000))},
 c=>{c.start('q',t(0));c.choose('q','O',t(100))},
 c=>{c.start('q',t(0));c.choose('q','X',t(500))},
 c=>{c.start('q',t(0));c.choose('q','O',t(500));c.cancel()}
 ]){const c=create();run(c);assert.equal(c.finish('q','O',t(1500)),null)}
});
test('reject excessive session or fast total; new presentation clears previous state',()=>{
 const c=create();c.start('q',t(0));c.choose('q','O',t(500));assert.equal(c.finish('q','O',t(600001)),null);
 c.start('q',t(0));c.choose('q','O',t(300));assert.equal(c.finish('q','O',t(400)),null);
 c.start('q',t(0));c.choose('q','O',t(500));c.start('q',t(700));assert.equal(c.finish('q','O',t(1000)),null);
});
