'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
test('Retire unused cause controls without rewriting historical learning metadata',()=>{

const span=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
for(const fragment of ['id="mistakeCause"','data-v73-cause=','data-cpa-v63-cause=','id="cpaV71CauseDetailPanel"','id="v61MistakeReasonPanel"','function v73SelectCause(','function renderReason(','function renderCause(','m.mistakeCause=choice','window.v61RenderReason','window.cpaV71RenderCause']){
 assert.ok(!html.includes(fragment),fragment);
}
for(const fragment of ['id="cpaTopicDetail"','id="cpaV5WeakTopics"','id="mistakeWhy"','id="mistakeTrap"','id="mistakeExplanation"','id="mistakeMemo"','id="v61TimerEfficiencyPanel"','id="cpaV71ScoreStabilityPanel"']){
 assert.ok(html.includes(fragment),fragment);
}
const form=new Function(span(html,'const mistakeFormFields={','function setMistakeFormMode')+'\nreturn mistakeFormFields;')();
assert.ok(!Object.hasOwn(form,'mistakeCause'));
assert.ok(!Object.hasOwn(form,'category'));
assert.equal(form.why,'mistakeWhy');
assert.equal(form.explanation,'mistakeExplanation');
assert.equal(form.memo,'mistakeMemo');
const prior={id:'fixture',mistakeCause:'개념 부족',category:'틀린 선지',importance:'상',reviewHistory:[{date:'2026-12-15',result:'오답'}],unknown:{x:1}};
const snapshot=JSON.stringify(prior);
const values=Object.fromEntries(Object.keys(form).map(key=>[key,'합성']));
const edit={...prior};Object.assign(edit,values);
for(const k of ['id','mistakeCause','category','importance','reviewHistory','unknown'])assert.deepEqual(edit[k],prior[k]);
assert.equal(JSON.stringify(prior),snapshot);
assert.ok(!span(html,'function v73DraftSnapshot(){','let v73DraftTimer').includes('mistakeCause'));
assert.ok(html.includes("if(id==='mistakeImportance'||id==='mistakeCause')continue;"));
assert.ok(html.includes("...values,importance:'중',mistakeCause:'',"));
assert.ok(html.includes("Object.assign(existing,values);"));

});
