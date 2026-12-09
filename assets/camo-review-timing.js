/* CAMO v2.0-D timing pilot. No independent storage, network or scheduling. */
'use strict';
const timingCore=function timingCore(){
 const valid=t=>t&&Number.isFinite(t.mono)&&Number.isFinite(t.wall);
 const delta=(a,b)=>valid(a)&&valid(b)&&b.mono>=a.mono&&b.wall>=a.wall&&Math.abs((b.mono-a.mono)-(b.wall-a.wall))<=2000?b.mono-a.mono:null;
 function create(){
  let active=null;
  function cancel(){active=null}
  function start(id,t){cancel();if(typeof id==='string'&&id&&valid(t))active={id,start:{...t},choice:null}}
  function choose(id,choice,t){
   if(!active||active.id!==id||active.choice||!['O','X'].includes(choice)){cancel();return false}
   const d=delta(active.start,t);
   if(d===null||d<250||d>600000){cancel();return false}
   active.choice=choice;active.chosen={...t};return true;
  }
  function finish(id,choice,t){
   const a=active;cancel();
   if(!a||a.id!==id||a.choice!==choice||!a.chosen)return null;
   const d=delta(a.start,a.chosen),review=delta(a.chosen,t),total=delta(a.start,t);
   if(d===null||review===null||total===null||total<500||total>600000)return null;
   const decisionMs=Math.round(d),totalMs=Math.round(total);
   return {version:1,decisionMs,reviewMs:totalMs-decisionMs,totalMs};
  }
  return {start,choose,finish,cancel};
 }
 return {create};
};
if(typeof module!=='undefined'&&module.exports)module.exports=timingCore();
(function(){
 'use strict';
 if(typeof window==='undefined'||typeof document==='undefined')return;
 const tracker=timingCore().create(),stamp=()=>({mono:performance.now(),wall:Date.now()});
 let observer=null,epoch=0,expected=null;
 function disconnect(){if(observer){observer.disconnect();observer=null}}
 function cancel(){epoch++;disconnect();expected=null;tracker.cancel()}
 function visible(){
  const tab=document.getElementById('mistakes'),card=document.getElementById('reviewCard');
  return !!(tab&&card&&document.visibilityState==='visible'&&!tab.classList.contains('hidden')&&card.isConnected&&card.getClientRects().length);
 }
 function prepare(itemId){
  cancel();
  if(!itemId||typeof IntersectionObserver!=='function')return;
  const statement=document.querySelector('#reviewCard .review-statement');
  if(!statement)return;
  const token=epoch;expected=String(itemId);
  observer=new IntersectionObserver(entries=>{
   if(token!==epoch)return;
   if(entries.some(e=>e.target===statement&&e.isIntersecting&&e.intersectionRect.height>0)&&visible()){
    disconnect();tracker.start(expected,stamp());
   }
  },{threshold:0});
  observer.observe(statement);
 }
 function choose(itemId,choice){disconnect();if(!visible()||expected!==String(itemId)){cancel();return false}return tracker.choose(String(itemId),choice,stamp())}
 function finish(itemId,choice){disconnect();if(!visible()||expected!==String(itemId)){cancel();return null}const result=tracker.finish(String(itemId),choice,stamp());cancel();return result}
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')cancel()});
 window.addEventListener('blur',cancel);window.addEventListener('pagehide',cancel);
 const tab=document.getElementById('mistakes');
 if(tab&&typeof MutationObserver==='function')new MutationObserver(()=>{if(tab.classList.contains('hidden'))cancel()}).observe(tab,{attributes:true,attributeFilter:['class']});
 window.cpaReviewTimingV1={prepare,choose,finish,cancel};
})();
