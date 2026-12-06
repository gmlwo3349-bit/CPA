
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
 function walkForward(items){
  let high=0,highFail=0,low=0,lowFail=0,medium=0,ambiguousDays=0;
  for(const m of items){
   if(!m||m.sample===true||m.sample==='예')continue;
   const byDay=new Map();for(const x of normal(m,day())){if(!byDay.has(x.date))byDay.set(x.date,[]);byDay.get(x.date).push(x);}
   // Date-only history cannot establish within-day order. Omit ambiguous days entirely.
   const h=[];for(const arr of byDay.values()){if(arr.length===1)h.push(arr[0]);else ambiguousDays++;}
   if(h.length<3)continue;
   for(let i=2;i<h.length;i++){
    // Current importance is not a historical snapshot; omit it for retrospective scoring.
    const r=risk({},h.slice(0,i),h[i].date);
    const fail=h[i].result!=='정답';
    if(r.points>=50){high++;if(fail)highFail++}
    else if(r.points<=25){low++;if(fail)lowFail++}
    else medium++;
   }
  }
  return {high,highFail,low,lowFail,medium,ambiguousDays};
 }
 function render(){
  if(typeof state==='undefined'||!$('cpaV127Results'))return;
  const candidates=liveCandidates(),base=candidates.slice().sort((a,b)=>(typeof cpaV122Score==='function'?cpaV122Score(b)-cpaV122Score(a):0)||String(a.id).localeCompare(String(b.id)));
  const baselineRank=new Map(base.map((m,i)=>[String(m.id),i+1]));
  const shadow=candidates.map(m=>({m,risk:risk(m,normal(m,day()),day())})).sort((a,b)=>b.risk.points-a.risk.points||(a.m.nextReview||'9999').localeCompare(b.m.nextReview||'9999')||String(a.m.id).localeCompare(String(b.m.id)));
  const n=Math.min(20,candidates.length),first=new Set(base.slice(0,n).map(m=>String(m.id))),overlap=shadow.slice(0,n).filter(x=>first.has(String(x.m.id))).length;
  const past=walkForward(rows(state.mistakes).filter(m=>m&&m.sample!==true&&m.sample!=='예'));
  const summary=$('cpaV127Summary');
  if(summary)summary.textContent='현재 대상 '+candidates.length+'문제 · 상위 '+n+'개 추천 교집합 '+overlap+'개 · 오늘 기본 목표 200문제 · 실제 복습 순서/저장 내용 변경 없음';
  const stats=$('cpaV127Backtest');
  if(stats)stats.textContent=past.high>=10&&past.low>=10
   ?'과거 순차 관찰: 높은 점수 그룹 '+past.high+'회 중 비정답 '+(past.highFail/past.high*100).toFixed(1)+'%, 낮은 점수 그룹 '+past.low+'회 중 '+(past.lowFail/past.low*100).toFixed(1)+'%. 같은 날짜 복수 정규 기록과 현재 중요도는 과거 평가에서 제외했습니다. 동일 문항 반복 측정이 포함되어 인과관계나 모델 우수성을 입증하지 않습니다.'
   :'과거 순차 관찰 표본 부족 · 높은 점수 '+past.high+'회 / 낮은 점수 '+past.low+'회 (각 10회 이상 필요). 기록 축적 후 다시 평가하세요.';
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
 window.CPA_V127_SHADOW=Object.freeze({risk,walkForward});
 window.CPA_V127_RENDER=render;
 $('cpaV127Shadow')?.addEventListener('toggle',e=>{if(e.target.open)render()});
 $('cpaV127Refresh')?.addEventListener('click',render);
 $('tabs')?.addEventListener('click',e=>{if(e.target?.closest('[data-tab="mistakes"]')&&$('cpaV127Shadow')?.open)requestAnimationFrame(render)});
})();