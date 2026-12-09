'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../assets/v128-app.css'),'utf8');
const start=html.indexOf('function cpaMobileReviewScroll'),end=html.indexOf("document.getElementById('v77FixOXCurrent').addEventListener",start);
assert.ok(start>=0&&end>start);
function mount({mobile=true,reduced=false}={}){
 const els=new Map();
 function el(id){
  if(!els.has(id)){
   const classes=new Set(),events={},calls=[];
   els.set(id,{events,calls,hidden:false,offsetWidth:100,dataset:{},classList:{contains:c=>classes.has(c),add:c=>classes.add(c),remove:c=>classes.delete(c),toggle(c,on){if(on)classes.add(c);else classes.delete(c)}},addEventListener:(k,f)=>events[k]=f,scrollIntoView:o=>calls.push(o)});
  }return els.get(id);
 }
 const panel=el('answerPanel');panel.classList.add('hidden');
 const ctx=vm.createContext({document:{getElementById:el},window:{matchMedia:q=>({matches:q.includes('max-width')?mobile:reduced})},state:{mistakes:[{id:'q',answer:'O'}]},activeReviewId:'q',answerRevealed:false,v73ReviewChoice:null,v73ReviewConfidence:null,cpaV80Seen:new Set(),cpaV1222SaveSession(){},renderReviewCard(){},cpaV80ResetReviewSession(){},v73IsOX:()=>true,v73AnswerOf:m=>m.answer,v74PlayOXEffect(){}});
 const confidence=html.slice(html.indexOf('function v73ConfidenceResult('),html.indexOf('const V73_DRAFT_KEY='));
 vm.runInContext(confidence+'\n'+html.slice(start,end),ctx);
 return {el,ctx,panel};
}
test('Reveal moves to beginning of mobile explanation once, without recording a result',()=>{
 const m=mount();m.el('revealAnswer').events.click();
 assert.equal(m.panel.classList.contains('hidden'),false);assert.equal(m.panel.calls.length,1);assert.equal(m.panel.calls[0].block,'start');assert.equal(m.ctx.activeReviewId,'q');
 m.el('revealAnswer').events.click();assert.equal(m.panel.calls.length,1);
});
test('Desktop reveal retains original no-scroll behavior',()=>{
 const m=mount({mobile:false});m.el('revealAnswer').events.click();assert.equal(m.panel.classList.contains('hidden'),false);assert.equal(m.panel.calls.length,0);
});
test('All four pre-feedback choices expose only their determined result and scroll to explanation',()=>{
 for(const [chosen,level,result] of [['O','high','resultCorrect'],['O','low','resultUnsure'],['X','high','resultWrong'],['X','low','resultWrong']]){
  const m=mount();m.el('v73OXReview').events.click({target:{closest:()=>({dataset:{v73ReviewOx:chosen,v73Confidence:level}})}});
  assert.equal(m.ctx.v73ReviewChoice,chosen);assert.equal(m.ctx.v73ReviewConfidence,level);
  for(const id of ['resultCorrect','resultUnsure','resultWrong'])assert.equal(m.el(id).classList.contains('hidden'),id!==result);
  assert.equal(m.panel.calls[0].block,'start');
 }
});
test('Skip maintains session behavior and scrolls to the next question start',()=>{
 const m=mount({reduced:true});m.el('v80NextReview').events.click();assert.equal(m.ctx.activeReviewId,null);assert.equal(m.ctx.cpaV80Seen.has('q'),true);
 assert.equal(m.el('reviewCard').calls[0].block,'start');assert.equal(m.el('reviewCard').calls[0].behavior,'instant');
});
test('Desktop skip retains nearest alignment',()=>{
 const m=mount({mobile:false});m.el('v80NextReview').events.click();assert.equal(m.el('reviewCard').calls[0].block,'nearest');
});
test('Navigation follows answer panel before secondary filters and preserves one copy of each control',()=>{
 const answer=html.indexOf('id="answerPanel"'),next=html.indexOf('id="v80NextReview"'),filters=html.indexOf('class="cpa-review-workspace-controls" role="group"');
 assert.ok(answer<next&&next<filters);for(const id of ['v80NextReview','v80RestartReview','resultCorrect','resultWrong','resultUnsure'])assert.equal(html.split('id="'+id+'"').length,2);
 assert.match(css,/#answerPanel\.review-reveal\s*\{\s*animation:none!important;/);
});
