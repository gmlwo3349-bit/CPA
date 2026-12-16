'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const allocator=require('../assets/v2013-allocator.js');
const window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/v127-shadow.js'),'utf8'),{window,document:{getElementById:()=>null},isoToday:()=> '2026-12-16'});
const shadow=window.CPA_V127_SHADOW;
test('Manual importance does not influence operational queue, mirrored queue, home/focus/shadow scoring or saved fields',()=>{

const today='2026-12-16';
const diff=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
const span=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start+1);assert.ok(start>=0&&end>start,a);return s.slice(start,end)};
const fixture=Array.from({length:280},(_,i)=>({id:'q'+String(i).padStart(3,'0'),subject:'세법',status:'복습 필요',nextReview:'2026-12-15',reviewCount:1,reviewHistory:[],importance:i%3===0?'상':i%3===1?'하':'중'}));
const flip=fixture.map((m,i)=>({...m,importance:i%4===0?undefined:i%4===1?'상':i%4===2?'중':'하'}));
const before=JSON.stringify(fixture);
const run=(html,items,mode='smart',target=250)=>{
 const functions=span(html,'function cpaV122FailStats(m){','function v82Range(');
 return new Function('state','document','isoToday','v72DayDiff','v82Rollover','v72Due','v125Enabled','v82NeedsOX','cpaV80PracticeToday','v125Done','v82CountCompleted','v82Target','v82ExtraAllowance','v125ExtraMode','v125SupplementQueue','v125Seen','activeReviewId',functions+'\nreturn {scores:state.mistakes.map(cpaV122Score),ids:v82DueQueue().queue.map(m=>m.id)};')(
  {mistakes:items},{getElementById:()=>({value:mode})},()=>today,diff,()=>{},m=>m.nextReview<=today,()=>true,()=>false,()=>false,()=>0,()=>0,()=>target,0,false,()=>[],()=>false,null);
};
for(const mode of ['smart','date']){
 const a=run(html,fixture,mode),b=run(html,flip,mode);
 assert.deepEqual(a,b);assert.equal(a.ids.length,250);assert.equal(new Set(a.ids).size,250);
 assert.equal(new Set(a.scores).size,1);
 const x=allocator.buildMandatoryQueue({mistakes:fixture},today,{priorityMode:mode});
 const y=allocator.buildMandatoryQueue({mistakes:flip},today,{priorityMode:mode});
 assert.deepEqual(x.queue,y.queue);assert.deepEqual(x.queue.map(e=>e.id),a.ids);assert.equal(x.target,250);
}
const low={...fixture[0],importance:'하',lastResult:'오답'},high={...fixture[1],importance:'상'};
assert.ok(run(html,[low,high]).scores[0]>run(html,[low,high]).scores[1]);
const home=new Function('today',span(html,' function getPriority(m){',' function eligible(m){')+'\nreturn getPriority;')(()=>today);
const focus=new Function('recent','isoToday',span(html,' const score=m=>{const r=recent(m);',' function refreshSelectors(){')+'\nreturn score;')(()=>({wrong:1,unsure:2}),()=>today);
for(const importance of ['상','중','하','',undefined]){
 const a={...fixture[0],importance};
 assert.deepEqual(home(a),home(fixture[0]));assert.equal(focus(a),focus(fixture[0]));
 assert.deepEqual(shadow.risk(a,[],today),shadow.risk(fixture[0],[],today));
}
assert.equal(JSON.stringify(fixture),before);
assert.ok(html.includes('type="hidden" id="mistakeImportance" value="중" disabled'));
assert.ok(!html.includes('<option value="high">중요도 상</option>'));
assert.ok(!span(html,'const mistakeFormFields={','function setMistakeFormMode').includes('importance:'));
assert.ok(!span(html,'function v73DraftSnapshot(){','let v73DraftTimer').includes('mistakeImportance'));
assert.ok(html.includes("...values,importance:'중',"));
assert.ok(html.includes('Object.assign(existing,values);'));
assert.ok(html.includes('importance:m.importance')); // historical JSON export preserved

});
