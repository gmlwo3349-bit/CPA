'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html'),css=read('assets/v128-app.css');
const script=html.match(/<script id="cpa-v107-responsive-navigation">([\s\S]*?)<\/script>/)[1];
function mount(){
 const classes=()=>{const s=new Set();return {add:x=>s.add(x),remove:x=>s.delete(x),contains:x=>s.has(x),toggle(x,on){if(on)s.add(x);else s.delete(x)}}};
 let document,mobile=true;
 function element(dataset={}){
  const a=new Map(),events={};
  return {dataset,classList:classes(),events,offsetParent:{},setAttribute:(k,v)=>a.set(k,v),removeAttribute:k=>a.delete(k),getAttribute:k=>a.get(k),addEventListener:(k,f)=>events[k]=f,focus(){document.activeElement=this},scrollIntoView(){this.scrolled=true},appendChild(){},querySelector:()=>null,querySelectorAll:()=>[],contains:()=>false};
 }
 const body=element(),nav=element(),dock=element(),more=element(),close=element(),active=element({tab:'dashboard',navGroup:'home'}),other=element({tab:'mistakes',navGroup:'review'}),mobileBtn=element({mobileTab:'dashboard',navGroup:'home'});
 nav.querySelector=s=>s.includes('mistakes')?other:active;nav.querySelectorAll=s=>s==='button'?[close,active,other]:[active,other];nav.contains=x=>[close,active,other].includes(x);dock.querySelectorAll=()=>[mobileBtn];
 const ids={tabs:nav,cpaV107More:more,cpaV107CloseMenu:close};let scrim;
 document={body,activeElement:more,events:{},getElementById:k=>ids[k],querySelector:()=>dock,createElement(){scrim=element();return scrim},addEventListener(k,f){this.events[k]=f}};
 const window={events:{},addEventListener(k,f){this.events[k]=f},scrollTo(){}};
 vm.runInNewContext(script,{document,window,matchMedia:()=>({matches:mobile}),MutationObserver:class{observe(){}},requestAnimationFrame:f=>f()});
 return {body,nav,dock,more,close,active,other,document,window,scrim,setMobile:v=>mobile=v};
}
test('Mobile sheet disables background dock and focuses current menu item',()=>{
 const m=mount();m.more.events.click();
 assert.equal(m.more.getAttribute('aria-expanded'),'true');assert.equal(m.dock.getAttribute('inert'),'');assert.equal(m.dock.getAttribute('aria-hidden'),'true');assert.equal(m.document.activeElement,m.active);assert.equal(m.active.scrolled,true);
});
test('All explicit dismiss paths restore dock and focus',()=>{
 for(const dismiss of [m=>m.close.events.click(),m=>m.scrim.events.click(),m=>m.document.events.keydown({key:'Escape',preventDefault(){}})]){
  const m=mount();m.more.events.click();dismiss(m);
  assert.equal(m.dock.getAttribute('inert'),undefined);assert.equal(m.dock.getAttribute('aria-hidden'),undefined);assert.equal(m.more.getAttribute('aria-expanded'),'false');assert.equal(m.document.activeElement,m.more);
 }
});
test('Keyboard focus returns into open sheet from background',()=>{
 const m=mount();m.more.events.click();m.document.activeElement=m.more;let prevented=false;
 m.document.events.keydown({key:'Tab',preventDefault(){prevented=true}});
 assert.equal(prevented,true);assert.equal(m.document.activeElement,m.close);
});
test('Desktop breakpoint closes sheet and restores dock accessibility attributes',()=>{
 const m=mount();m.more.events.click();m.setMobile(false);m.window.events.resize();
 assert.equal(m.dock.getAttribute('inert'),undefined);assert.equal(m.body.classList.contains('cpa-v107-drawer-open'),false);
 m.more.events.click();assert.equal(m.more.getAttribute('aria-expanded'),'false');
});
test('Mobile sheet CSS confines dock suppression to open state and has safe scroll bounds',()=>{
 assert.match(css,/body\.cpa-v128-app\.cpa-v107-drawer-open \.mobile-quick-nav\.cpa-v107-mobile-dock\s*\{\s*visibility:hidden!important;\s*pointer-events:none!important;/);
 assert.match(css,/max-height:min\(74vh,560px\)!important;\s*max-height:min\(74dvh,560px\)!important;/);
 assert.match(css,/#tabs \.cpa-v107-drawer-head\s*\{\s*position:sticky;/);
});
