
/* CPA PASS TRACKER v127: purely observational review priority experiment.
   Do not write study state, reviewHistory, memoryPlan, or nextReview. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),rows=x=>Array.isArray(x)?x:[],day=()=>typeof isoToday==='function'?isoToday():window.CPA_V126_METRICS?.today()||'';
 const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||''));
 const distance=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
 const normal=(m,asOf)=>rows(m.reviewHistory).filter(h=>h&&valid(h.date)&&(!asOf||h.date<=asOf)&&['정답','오답','헷갈림'].includes(h.result)&&h.schedule!=='practice-v80').slice().sort((a,b)=>a.date.localeCompare(b.date));
 function risk(m,h,asOf){
  h=normal({reviewHistory:h},asOf);
  const latest=h[h.length-1],gap=latest?Math.max(0,distance(latest.date,asOf)):60;
  let streak=0;for(let i=h.length-1;i>=0&&h[i].result==='정답';i--)streak++;
  const strength=Math.min(25,2+streak*3+Math.min(8,h.length));
  const recent=h.filter(x=>distance(x.date,asOf)<=30&&distance(x.date,asOf)>=0);
  const wrong=recent.filter(x=>x.result==='오답').length,unsure=recent.filter(x=>x.result==='헷갈림').length;
  const lastFail=latest?.result==='오답'?15:latest?.result==='헷갈림'?7:0;
  const novelty=h.length===0?14:0;
  const points=Math.min(40,Math.max(0,gap-strength)*3)+Math.min(24,wrong*8)+Math.min(15,unsure*5)+lastFail+novelty+(m.importance==='상'?10:m.importance==='중'?5:0);
  return {points:Math.round(points),gap,wrong,unsure,novelty,strength};
 }
 function liveCandidates(){
  if(typeof state==='undefined'||typeof v82DueQueue!=='function')return [];
  const due=v82DueQueue().ready,known=new Set(due.map(m=>String(m.id)));
  const extra=typeof v125SupplementQueue==='function'?v125SupplementQueue(known):[];
  const seen=new Set();
  return due.concat(extra).filter(m=>{const id=String(m?.id||'');if(!id||seen.has(id))return false;seen.add(id);return m.sample!==true&&m.sample!=='예'});
 }
 function walkForward(items,onObservation,asOf=day()){
  let high=0,highFail=0,low=0,lowFail=0,medium=0,ambiguousDays=0;
  for(const m of items){
   if(!m||m.sample===true||m.sample==='예')continue;
   const byDay=new Map();for(const x of normal(m,asOf)){if(!byDay.has(x.date))byDay.set(x.date,[]);byDay.get(x.date).push(x);}
   // Date-only history cannot establish within-day order. Omit ambiguous days entirely.
   const h=[];for(const arr of byDay.values()){if(arr.length===1)h.push(arr[0]);else ambiguousDays++;}
   if(h.length<3)continue;
   for(let i=2;i<h.length;i++){
    // Current importance is not a historical snapshot; omit it for retrospective scoring.
    const history=h.slice(0,i),r=risk({},history,h[i].date);
    const fail=h[i].result!=='정답';
    if(onObservation)onObservation(m,history,h[i].date,r.points,fail);
    if(r.points>=50){high++;if(fail)highFail++}
    else if(r.points<=25){low++;if(fail)lowFail++}
    else medium++;
   }
  }
  return {high,highFail,low,lowFail,medium,ambiguousDays};
 }
 // Historical proxy uses only recoverable regular-review features of v122.
 // Due dates, recovery, importance and practice history cannot be reconstructed at the historical cutoff.
 function baselineProxy(history,asOf){
  const h=normal({reviewHistory:history},asOf),recent=h.filter(x=>distance(x.date,asOf)<=30&&distance(x.date,asOf)>=0);
  const wrong=recent.filter(x=>x.result==='오답'),unsure=recent.filter(x=>x.result==='헷갈림');
  const last=h.at(-1)?.result;
  return Math.min(30,wrong.length*9)+Math.min(16,unsure.length*4)
   +(wrong.some(x=>distance(x.date,asOf)<=7)?18:0)+(unsure.some(x=>distance(x.date,asOf)<=7)?8:0)
   +(last==='오답'?16:last==='헷갈림'?8:0);
 }
 // Mann–Whitney rank statistic with half-credit for ties; O(n log n).
 function rankAuc(observations,key){
  const sorted=observations.slice().sort((a,b)=>a[key]-b[key]);
  const positive=sorted.filter(x=>x.fail).length,negative=sorted.length-positive;
  if(!positive||!negative)return null;
  let rankSum=0;
  for(let i=0;i<sorted.length;){
   let j=i+1;while(j<sorted.length&&sorted[j][key]===sorted[i][key])j++;
   let positives=0;for(let k=i;k<j;k++)if(sorted[k].fail)positives++;
   rankSum+=positives*(i+1+j)/2;i=j;
  }
  return (rankSum-positive*(positive+1)/2)/(positive*negative);
 }
 function compareHistory(items,asOf=day()){
  const ids=new Map();
  for(const m of items){if(!m||m.sample===true||m.sample==='예')continue;const id=String(m.id||'');if(id)ids.set(id,(ids.get(id)||0)+1);}
  const eligible=items.filter(m=>m&&ids.get(String(m.id||''))===1&&m.sample!==true&&m.sample!=='예');
  const observations=[],unique=new Set();
  const past=walkForward(eligible,(m,history,date,shadow,fail)=>{
   observations.push({shadow,proxy:baselineProxy(history,date),fail});unique.add(String(m.id));
  },asOf);
  const n=observations.length,positive=observations.filter(x=>x.fail).length,negative=n-positive;
  // Conservative descriptive reporting gate, not a statistical power calculation.
  const ready=n>=100&&unique.size>=30&&positive>=20&&negative>=20;
  return {past,n,questions:unique.size,positive,negative,ready,
   proxyAuc:ready?rankAuc(observations,'proxy'):null,shadowAuc:ready?rankAuc(observations,'shadow'):null};
 }
 function render(){
  if(typeof state==='undefined'||!$('cpaV127Results'))return;
  const candidates=liveCandidates(),base=candidates.slice().sort((a,b)=>(typeof cpaV122Score==='function'?cpaV122Score(b)-cpaV122Score(a):0)||String(a.id).localeCompare(String(b.id)));
  const baselineRank=new Map(base.map((m,i)=>[String(m.id),i+1]));
  const shadow=candidates.map(m=>({m,risk:risk(m,normal(m,day()),day())})).sort((a,b)=>b.risk.points-a.risk.points||(a.m.nextReview||'9999').localeCompare(b.m.nextReview||'9999')||String(a.m.id).localeCompare(String(b.m.id)));
  const n=Math.min(20,candidates.length),first=new Set(base.slice(0,n).map(m=>String(m.id))),overlap=shadow.slice(0,n).filter(x=>first.has(String(x.m.id))).length;
  const comparison=compareHistory(rows(state.mistakes)),past=comparison.past;
  const summary=$('cpaV127Summary');
  if(summary)summary.textContent='현재 대상 '+candidates.length+'문제 · 상위 '+n+'개 추천 교집합 '+overlap+'개 · 오늘 기본 목표 200문제 · 실제 복습 순서/저장 내용 변경 없음';
  const stats=$('cpaV127Backtest');
  if(stats)stats.textContent=past.high>=10&&past.low>=10
   ?'과거 순차 관찰: 높은 점수 그룹 '+past.high+'회 중 비정답 '+(past.highFail/past.high*100).toFixed(1)+'%, 낮은 점수 그룹 '+past.low+'회 중 '+(past.lowFail/past.low*100).toFixed(1)+'%. 같은 날짜 복수 정규 기록과 현재 중요도는 과거 평가에서 제외했습니다. 동일 문항 반복 측정이 포함되어 인과관계나 모델 우수성을 입증하지 않습니다.'
   :'과거 순차 관찰 표본 부족 · 높은 점수 '+past.high+'회 / 낮은 점수 '+past.low+'회 (각 10회 이상 필요). 기록 축적 후 다시 평가하세요.';
  if(stats){
   const counts=' · 비교 표본 '+comparison.n+'회 / '+comparison.questions+'문항 · 비정답 '+comparison.positive+'회 / 정답 '+comparison.negative+'회';
   stats.textContent+=counts+(comparison.ready
    ?' · 순위 구분력 AUC: 기존 점수의 과거 재구성 대용치 '+comparison.proxyAuc.toFixed(3)+' / 대안 '+comparison.shadowAuc.toFixed(3)+'. 0.5는 무작위 수준, 1은 완전 구분. 실제 운영 점수 전체의 재현이 아니며 반복 문항·선택 편향이 있어 우수성을 확정할 수 없습니다.'
    :' · AUC 표시 보류 (100회·30문항·정답 및 비정답 각각 20회 이상 필요). 이 기준은 표시용이며 통계적 검정이 아닙니다.');
  }
  const body=$('cpaV127Rows');if(!body)return;body.replaceChildren();
  for(let i=0;i<Math.min(10,shadow.length);i++){
   const x=shadow[i],tr=document.createElement('tr'),name=String(x.m.subject||'미분류')+' · '+String(x.m.subsubject||x.m.chapter||'단원 미지정');
   const label=x.risk.points>=60?'집중 점검':x.risk.points>=30?'주의':'일반';
   const cells=[String(i+1),name,label+' ('+x.risk.points+'점)',String(baselineRank.get(String(x.m.id))||'—'),'최근 실패 '+x.risk.wrong+'회 · 간격 '+x.risk.gap+'일'];
   for(let j=0;j<cells.length;j++){const td=document.createElement('td');td.textContent=cells[j];if(j===1)td.className='cpa-v127-topic';tr.append(td)}
   body.append(tr);
  }
  if(!shadow.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='현재 분석 가능한 복습 대상이 없습니다.';tr.append(td);body.append(tr)}
  window.CPA_V127_LAST_DIAGNOSTICS={eligible:candidates.length,overlap,topN:n,historyHigh:past.high,historyLow:past.low};
 }
 window.CPA_V127_SHADOW=Object.freeze({risk,walkForward,baselineProxy,rankAuc,compareHistory});
 window.CPA_V127_RENDER=render;
 $('cpaV127Shadow')?.addEventListener('toggle',e=>{if(e.target.open)render()});
 $('cpaV127Refresh')?.addEventListener('click',render);
 $('tabs')?.addEventListener('click',e=>{if(e.target?.closest('[data-tab="mistakes"]')&&$('cpaV127Shadow')?.open)requestAnimationFrame(render)});
})();