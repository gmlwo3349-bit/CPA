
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
  const components={gap:Math.min(40,Math.max(0,gap-strength)*3),wrong:Math.min(24,wrong*8),unsure:Math.min(15,unsure*5),lastFail,novelty,importance:0};
  const points=Object.values(components).reduce((sum,x)=>sum+x,0);
  return {points:Math.round(points),gap,wrong,unsure,novelty,strength,components};
 }
 function liveSnapshot(){
  if(typeof state==='undefined'||typeof v82DueQueue!=='function')return {candidates:[],ready:[],supplement:[],baseline:[],remaining:null};
  const q=v82DueQueue(),due=rows(q.ready),known=new Set(due.map(m=>String(m.id)));
  const extra=typeof v125SupplementQueue==='function'?v125SupplementQueue(known):[];
  const seen=new Set();
  const candidates=due.concat(extra).filter(m=>{const id=String(m?.id||'');if(!id||seen.has(id)||m.sample===true||m.sample==='예')return false;seen.add(id);return true});
  const mandatory=typeof v125Enabled==='function'&&v125Enabled()&&typeof v125DailyStats==='function'&&
   !(typeof v125ExtraMode!=='undefined'&&v125ExtraMode)&&!(typeof v82ExtraAllowance!=='undefined'&&v82ExtraAllowance>0);
  return {candidates,ready:due,supplement:extra,baseline:rows(q.queue),remaining:mandatory?v125DailyStats().mandatoryRemaining:null};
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
 const subjectKey=raw=>{
  const s=String(raw||'').trim();
  return ({'일반경영':'경영학','상법':'기업법','경제원론':'경제학','세법개론':'세법','고급회계':'재무회계'})[s]||s||'미분류';
 };
 function riskExplanation(r){
  const names={gap:'경과 간격',wrong:'최근 오답',unsure:'최근 헷갈림',lastFail:'직전 비정답',novelty:'정규 이력 없음',importance:'중요도'};
  return Object.entries(r.components).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).map(([k,v])=>names[k]+' +'+v+'점').join(' · ')||'가산점 없음';
 }
 // Compare the same eligible pool and identical top-K lengths, not daily quota compliance.
 function subjectBalance(base,shadow,limit=20){
  const pool=new Map();
  for(const m of base){const id=String(m?.id||'');if(!id||pool.has(id)||m.sample===true||m.sample==='예')continue;pool.set(id,subjectKey(m.subject));}
  const uniqueRank=items=>{const seen=new Set();return items.map(m=>String(m?.id||'')).filter(id=>pool.has(id)&&!seen.has(id)&&(seen.add(id),true));};
  const baseline=uniqueRank(base),alternative=uniqueRank(shadow);
  const k=Math.min(Math.max(0,Math.floor(Number(limit)||0)),baseline.length,alternative.length);
  const totals=new Map();
  for(const subject of pool.values()){if(!totals.has(subject))totals.set(subject,{subject,eligible:0,baseline:0,shadow:0});totals.get(subject).eligible++;}
  for(const id of baseline.slice(0,k))totals.get(pool.get(id)).baseline++;
  for(const id of alternative.slice(0,k))totals.get(pool.get(id)).shadow++;
  const share=(n,d)=>d?n/d*100:0;
  const subjects=[...totals.values()].map(x=>({...x,poolPct:share(x.eligible,pool.size),baselinePct:share(x.baseline,k),shadowPct:share(x.shadow,k),delta:share(x.shadow-x.baseline,k),poolDelta:share(x.shadow,k)-share(x.eligible,pool.size)})).sort((a,b)=>b.shadow-a.shadow||b.eligible-a.eligible||a.subject.localeCompare(b.subject));
  return {k,eligible:pool.size,subjects};
 }
 function renderBalance(report){
  const box=$('cpaV127Balance');if(!box)return;box.replaceChildren();
  const heading=document.createElement('p');heading.className='cpa-v127-summary';
  heading.textContent=report.k?'과목별 추천 분포 · 동일 후보 '+report.eligible+'개 / 상위 '+report.k+'개 비교':'과목별 추천 분포 · 비교 대상 없음';
  box.append(heading);if(!report.k)return;
  const scroll=document.createElement('div');scroll.className='cpa-v127-scroll';
  const table=document.createElement('table');table.setAttribute('aria-label','과목별 추천 분포 비교');
  const head=document.createElement('thead'),hr=document.createElement('tr');
  for(const label of ['과목','후보 비중','기존 상위','대안 상위','변화']){const th=document.createElement('th');th.scope='col';th.textContent=label;hr.append(th);}head.append(hr);table.append(head);
  const body=document.createElement('tbody');
  for(const x of report.subjects){const tr=document.createElement('tr');const values=[x.subject,x.eligible+'개 · '+x.poolPct.toFixed(1)+'%',x.baseline+'개 · '+x.baselinePct.toFixed(1)+'%',x.shadow+'개 · '+x.shadowPct.toFixed(1)+'%',(x.delta>0?'+':'')+x.delta.toFixed(1)+'%p'];for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);}
  table.append(body);scroll.append(table);box.append(scroll);
  const note=document.createElement('p');note.className='cpa-v127-note';note.textContent='후보군과 상위 추천의 분포 차이만 표시합니다. 편중이 반드시 잘못된 것은 아니며 과목별 의무 배정·실제 대기열 변경은 하지 않습니다. 동일 후보의 점수 순위 비교이며 정규/보충 배정 순서를 재현하지 않습니다.';box.append(note);
 }
 // Preview only: use existing eligibility gates, never construct or save a new schedule.
 function previewQueue(ready,supplement,remaining,asOf){
  const budget=Math.max(0,Math.min(globalThis.CPA_COVERAGE?.enabled(asOf)?globalThis.CPA_COVERAGE.target:asOf>='2026-12-09'?250:200,Math.floor(Number(remaining)||0)));
  const seen=new Set(),selected=[],todaySeen=m=>rows(m.reviewHistory).some(h=>h&&h.date===asOf);
  const clean=items=>rows(items).filter(m=>{
   const id=String(m?.id||'');
   if(!id||seen.has(id)||m.sample===true||m.sample==='예')return false;
   seen.add(id);return true;
  });
  const due=clean(ready),extra=clean(supplement).filter(m=>!todaySeen(m));
  const dateKey=m=>valid(m.nextReview)?m.nextReview:'9999-12-31';
  const idOrder=(a,b)=>String(a.id).localeCompare(String(b.id));
  const recover=m=>Number(m.lastResult==='오답'||m.memoryPlan?.recovery===true);
  const lastSeen=m=>{
   const dates=[m.lastReview,...rows(m.reviewHistory).map(h=>h?.date)].filter(d=>valid(d)&&d<=asOf).sort();
   return dates.at(-1)||'';
  };
  const scores=new Map(due.concat(extra).map(m=>[String(m.id),risk(m,rows(m.reviewHistory),asOf).points]));
  const score=m=>Number.isFinite(scores.get(String(m.id)))?scores.get(String(m.id)):0;
  due.sort((a,b)=>recover(b)-recover(a)||score(b)-score(a)||dateKey(a).localeCompare(dateKey(b))||idOrder(a,b));
  extra.sort((a,b)=>lastSeen(a).localeCompare(lastSeen(b))||score(b)-score(a)||dateKey(a).localeCompare(dateKey(b))||idOrder(a,b));
  let slots=budget,regular=0,practice=0,alreadyCounted=0;
  for(const m of due){
   const counted=todaySeen(m);if(!counted&&slots===0)continue;
   selected.push({id:String(m.id),subject:subjectKey(m.subject),kind:'regular',counted,score:score(m)});
   regular++;if(counted)alreadyCounted++;else slots--;
  }
  for(const m of extra){
   if(!slots)break;
   selected.push({id:String(m.id),subject:subjectKey(m.subject),kind:'supplement',counted:false,score:score(m)});practice++;slots--;
  }
  return {budget,selected,regular,supplement:practice,alreadyCounted,newUnique:budget-slots,shortage:slots,eligibleRegular:due.length,eligibleSupplement:extra.length};
 }
 function renderQueuePreview(snapshot){
  const box=$('cpaV127QueuePreview');if(!box)return;box.replaceChildren();
  const label=document.createElement('p');label.className='cpa-v127-summary';
  if(snapshot.remaining===null){label.textContent='대안 의무 대기열 비교 · 기본 '+(globalThis.CPA_COVERAGE?.enabled(day())?globalThis.CPA_COVERAGE.target:day()>='2026-12-09'?250:200)+'문항 모드에서만 표시 (추가 연습 제외)';box.append(label);return;}
  const q=previewQueue(snapshot.ready,snapshot.supplement,snapshot.remaining,day());
  const baseline=new Set(snapshot.baseline.map(m=>String(m.id))),overlap=q.selected.filter(x=>baseline.has(x.id)).length;
  label.textContent='대안 의무 대기열 (미적용) · 남은 목표 '+q.budget+'개 · 정규 '+q.regular+'개 / 보충 '+q.supplement+'개 · 신규 고유 '+q.newUnique+'개 · 이미 집계 '+q.alreadyCounted+'개 · 부족 '+q.shortage+'개 · 기존 대기열과 교집합 '+overlap+'개';box.append(label);
  const note=document.createElement('p');note.className='cpa-v127-note';note.textContent='정규 우선, 재학습 신호 우선, 보충은 장기 미복습 우선 후 위험점수로 정렬합니다. 기존 적격 후보만 사용하며 실제 대기열·활성 문항·복습일·저장에는 적용하지 않습니다. 기존 대기열의 활성 문항 고정이나 사용자 날짜순 모드와는 순서가 다를 수 있습니다.';box.append(note);
  if(!q.selected.length)return;
  const scroll=document.createElement('div');scroll.className='cpa-v127-scroll';
  const table=document.createElement('table');table.setAttribute('aria-label','대안 의무 대기열 상위 10개');
  const head=document.createElement('thead'),hr=document.createElement('tr');
  for(const v of ['순서','과목','구분','위험 점수']){const th=document.createElement('th');th.scope='col';th.textContent=v;hr.append(th);}head.append(hr);table.append(head);
  const body=document.createElement('tbody');
  q.selected.slice(0,10).forEach((x,i)=>{const tr=document.createElement('tr');for(const v of [i+1,x.subject,x.kind==='regular'?'정규':'보충',x.score+'점']){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}body.append(tr);});table.append(body);scroll.append(table);box.append(scroll);
 }
 function render(){
  if(typeof state==='undefined'||!$('cpaV127Rows'))return;
  const snapshot=liveSnapshot(),candidates=snapshot.candidates,base=candidates.slice().sort((a,b)=>(typeof cpaV122Score==='function'?cpaV122Score(b)-cpaV122Score(a):0)||String(a.id).localeCompare(String(b.id)));
  const baselineRank=new Map(base.map((m,i)=>[String(m.id),i+1]));
  const shadow=candidates.map(m=>({m,risk:risk(m,normal(m,day()),day())})).sort((a,b)=>b.risk.points-a.risk.points||(a.m.nextReview||'9999').localeCompare(b.m.nextReview||'9999')||String(a.m.id).localeCompare(String(b.m.id)));
  const n=Math.min(20,candidates.length),first=new Set(base.slice(0,n).map(m=>String(m.id))),overlap=shadow.slice(0,n).filter(x=>first.has(String(x.m.id))).length;
  const comparison=compareHistory(rows(state.mistakes)),past=comparison.past;
  const summary=$('cpaV127Summary');
  if(summary)summary.textContent='현재 대상 '+candidates.length+'문제 · 상위 '+n+'개 추천 교집합 '+overlap+'개 · 오늘 기본 목표 '+(globalThis.CPA_COVERAGE?.enabled(day())?globalThis.CPA_COVERAGE.target:day()>='2026-12-09'?250:200)+'문제 · 실제 복습 순서/저장 내용 변경 없음';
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
  renderBalance(subjectBalance(base,shadow.map(x=>x.m),20));
  renderQueuePreview(snapshot);
  const body=$('cpaV127Rows');if(!body)return;body.replaceChildren();
  for(let i=0;i<Math.min(10,shadow.length);i++){
   const x=shadow[i],tr=document.createElement('tr'),name=String(x.m.subject||'미분류')+' · '+String(x.m.subsubject||x.m.chapter||'단원 미지정');
   const label=x.risk.points>=60?'집중 점검':x.risk.points>=30?'주의':'일반';
   const cells=[String(i+1),name,label+' ('+x.risk.points+'점)',String(baselineRank.get(String(x.m.id))||'—'),riskExplanation(x.risk)+' · 정규 복습 경과 '+(x.risk.novelty?'이력 없음':x.risk.gap+'일')];
   for(let j=0;j<cells.length;j++){const td=document.createElement('td');td.textContent=cells[j];if(j===1)td.className='cpa-v127-topic';tr.append(td)}
   body.append(tr);
  }
  if(!shadow.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='현재 분석 가능한 복습 대상이 없습니다.';tr.append(td);body.append(tr)}
  window.CPA_V127_LAST_DIAGNOSTICS={eligible:candidates.length,overlap,topN:n,historyHigh:past.high,historyLow:past.low};
 }
 window.CPA_V127_SHADOW=Object.freeze({risk,walkForward,baselineProxy,rankAuc,compareHistory,riskExplanation,subjectBalance,previewQueue});
 window.CPA_V127_RENDER=render;
 $('cpaV127Shadow')?.addEventListener('toggle',e=>{if(e.target.open)render()});
 $('cpaV127Refresh')?.addEventListener('click',render);
 $('tabs')?.addEventListener('click',e=>{if(e.target?.closest('[data-tab="mistakes"]')&&$('cpaV127Shadow')?.open)requestAnimationFrame(render)});
})();