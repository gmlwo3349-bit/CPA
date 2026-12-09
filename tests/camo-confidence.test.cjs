'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const src=html.match(/function v73ConfidenceResult\(choice,confidence,answer\)\{[\s\S]*?\n\}/)[0];
const result=vm.runInNewContext(src+';v73ConfidenceResult');
test('four pre-feedback choices preserve original three-result mapping for both answers',()=>{
 for(const answer of ['O','X'])for(const choice of ['O','X'])for(const confidence of ['high','low']){
  assert.equal(result(choice,confidence,answer),choice!==answer?'오답':confidence==='low'?'헷갈림':'정답');
 }
 for(const [a,b,c] of [['O',null,'O'],['Z','high','O'],['X','low',null]])assert.equal(result(a,b,c),null);
});
test('confidence is selected before feedback and compact practice clears stale metadata',()=>{
 const choices=[...html.matchAll(/data-v73-review-ox="([OX])" data-v73-confidence="(high|low)"/g)].map(m=>m[1]+m[2]);
 assert.deepEqual(choices,['Ohigh','Xhigh','Olow','Xlow']);
 assert.match(html,/delete prior\.camoConfidenceV1;if\(entry\.camoConfidenceV1\)prior\.camoConfidenceV1=entry\.camoConfidenceV1/);
 assert.match(html,/v73ReviewChoice=previousChoice;v73ReviewConfidence=previousConfidence/);
});
