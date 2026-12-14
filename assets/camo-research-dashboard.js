/* CAMO v2.0-E — read-only aggregate local research dashboard. */
(function(){
'use strict';
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const id=x=>x==null?'':String(x).trim();
const statistics=typeof module!=='undefined'&&module.exports?require('./camo-research-statistics.js'):
 typeof window!=='undefined'?window.CPA_CAMO_ResearchStatistics:null;
function summarize(input,asOf,examDay,api){
 if(!valid(asOf))throw Error('Invalid date');
 // Filter before duplicate detection so a future ID cannot suppress an earlier item.
 const arr=(Array.isArray(input)?input:[]).filter(m=>{
  for(const stamp of [m?.createdAt,m?.camoRegisteredAt]){
   if(!stamp)continue; // Legacy items may have no registration metadata.
   if(valid(stamp)){if(stamp>asOf)return false;continue}
   if(typeof stamp!=='string'||!valid(stamp.slice(0,10))||stamp[10]!=='T'||!Number.isFinite(Date.parse(stamp)))return false;
   if(api.memory.localDay(new Date(stamp))>asOf)return false;
  }
  return true;
 }),counts=new Map();
 for(const m of arr){const k=id(m?.id);counts.set(k,(counts.get(k)||0)+1)}
 const items=arr.filter(m=>m&&id(m.id)&&counts.get(id(m.id))===1&&m.sample!==true&&m.sample!=='예');
 const fs=api.memory.evaluate(items,asOf),cal=api.calibration.evaluate(api.calibration.collect(items,asOf,api.memory)),u=api.uncertainty.summarize(items,asOf),k=api.knowledge.evaluate(items,asOf),cost=api.cost.fit(items,asOf).summary;
 const pred=valid(examDay)&&examDay>=asOf?api.memory.examProjection(items,asOf,examDay):[];
 const subjects=new Map();
 for(const m of items){
  const name=typeof m.subject==='string'&&m.subject.trim()?m.subject.trim():'미분류';
  const s=subjects.get(name)||{subject:name,items:0,today:0,regular:0,practiceOnly:0};s.items++;
  const today=(Array.isArray(m.reviewHistory)?m.reviewHistory:[]).filter(h=>h&&h.date===asOf&&['정답','오답','헷갈림'].includes(h.result));
  if(today.length){s.today++;if(today.some(h=>h.schedule!=='practice-v80'))s.regular++;else s.practiceOnly++}
  subjects.set(name,s);
 }
 const mean=(xs,key)=>xs.length?xs.reduce((a,x)=>a+x[key],0)/xs.length:null;
 const statisticsReport=statistics.summarize(cal.paired,k.paired,api.uncertainty.collect(items,asOf));
 return {asOf,examDay:valid(examDay)&&examDay>=asOf?examDay:null,items:items.length,excluded:arr.length-items.length,reference:{n:fs.n,brier:fs.brier,logLoss:fs.logLoss,baselineBrier:fs.baseBrier,baselineLogLoss:fs.baseLogLoss},calibration:{n:cal.n,total:cal.total,raw:cal.raw,adjusted:cal.calibrated,baseline:cal.baseline},knowledge:{metrics:k.metrics,newToLog:k.newToLog},uncertainty:{pairCount:u.pairCount,groups:u.groups.map(g=>({band:g.band,prior:g.prior,n:g.n,unique:g.unique,rate:g.displayRate}))},statistics:statisticsReport,cost,projection:{n:pred.length,without:mean(pred,'without'),withReview:mean(pred,'withReview')},subjects:[...subjects.values()].sort((a,b)=>b.today-a.today||a.subject.localeCompare(b.subject))};
}
if(typeof module!=='undefined'&&module.exports){module.exports={summarize};return}
if(typeof window==='undefined'||typeof document==='undefined')return;
const panel=document.getElementById('camoResearchDashboard'),out=document.getElementById('camoResearchResults'),button=document.getElementById('camoResearchRefresh');
if(!panel||!out||!button)return;
const el=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=String(value);return e};
const num=v=>Number.isFinite(v)?v.toFixed(4):'—';
const pct=v=>Number.isFinite(v)?(v*100).toFixed(1)+'%':'—';
const secs=v=>Number.isFinite(v)?(v/1000).toFixed(1)+'초':'—';
const pp=v=>Number.isFinite(v)?(v*100).toFixed(1)+'%p':'—';
const modelLabels={raw:'FSRS 참고',calibrated:'FSRS 보정',bkt:'BKT',pfa:'PFA',baseline:'기준'};
const withInterval=(result,format=num)=>!result||result.value===null?'—':
 format(result.value)+(result.interval?' ['+result.interval.map(format).join(', ')+']':'');
function block(parent,title,desc,headers,rows){
 const section=el('section');section.className='camo-research-block';section.append(el('h3',title),el('p',desc));
 const wrap=el('div');wrap.className='camo-research-table';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',title+' 표');
 const table=el('table'),head=el('thead'),tr=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';tr.append(th)}head.append(tr);table.append(head);
 const body=el('tbody');for(const row of rows){const r=el('tr');row.forEach((v,i)=>{const cell=el(i===0?'th':'td',v);if(i===0)cell.scope='row';r.append(cell)});body.append(r)}table.append(body);wrap.append(table);section.append(wrap);parent.append(section);
}
function showStatistics(parent,report){
 const cohorts=[['calibration','FSRS 보정 표본'],['knowledge','단원 표본'],['matched','공통 표본']];
 const trends=cohorts.flatMap(([key,label])=>report.trends[key].flatMap(r=>Object.entries(r.values||{'보류':null})
  .map(([model,score])=>[r.month,label,r.n+' / '+r.items,modelLabels[model]||model,num(score?.brier),num(score?.logLoss)])));
 block(parent,'시간순 검증 · 모델별 월간 추이','각 날짜의 예측에는 전날까지의 기록만 사용합니다. 월별 수치는 해당 월 예측의 오차입니다. 표본을 달리하는 행은 직접 비교하지 않습니다.',
  ['월','비교 표본','응답 / 문항','모델','Brier','Log Loss'],trends.length?trends:[['—','—','0 / 0','표본 부족','—','—']]);
 const matched=report.matched[0].brier;
 block(parent,'공통 표본 · 모델 오차 비교','동일 문항·날짜·결과에 한정한 '+matched.n+'건 / '+matched.items+'문항. Δ는 같은 응답에서 날짜별 누적 정답률 기준 대비 차이입니다. 낮을수록 오차가 작습니다.',
  ['모델','Brier','Log Loss','Δ Brier [95% 구간]','Δ Log Loss [95% 구간]'],
  report.matched.map(r=>[modelLabels[r.model],num(r.brier.value),num(r.logLoss.value),withInterval(r.deltaBrier),withInterval(r.deltaLogLoss)]));
 block(parent,'PFA 과신 점검','단원 표본에서 평균 예측 − 관측 정답률로 계산합니다. 양수는 과신 방향이며 구간 전체가 0보다 클 때 별도로 표시합니다.',
  ['예측 구간','응답 / 문항','평균 예측','정답률','차이 [95% 구간]','판정'],
  report.pfa.map(r=>[pct(r.from)+'–'+pct(r.to),r.gap.n+' / '+r.gap.items,pct(r.meanPrediction),pct(r.observed),
   withInterval(r.gap,pp),r.gap.value===null?'표본 부족':r.gap.interval?.[0]>0?'과신 신호':'—']));
 block(parent,'이전 결과·간격별 다음 정규 복습','다음 확실한 정답의 관측 비율입니다. 실제 복습 시점에 관측된 기록을 집계합니다.',
  ['간격 (일)','이전 결과','응답 / 문항','다음 정답률 [95% 구간]'],
  report.retention.map(r=>[r.band,r.prior,r.correct.n+' / '+r.correct.items,withInterval(r.correct,pct)]));
 parent.append(el('p','20건·10문항 미만은 보류합니다. 95% 구간은 문항 전체 이력을 600회 복원 추출한 탐색적 범위입니다. 문항 간 변동이 없으면 구간을 생략합니다.'));
}
function downloadSnapshot(snapshot){
 const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));
 const link=el('a');link.href=url;link.download='CPA_CAMO_연구_'+snapshot.asOf+'.json';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function refresh(){
 try{
  const api={memory:window.CPA_CAMO,calibration:window.CPA_CAMO_Calibration,uncertainty:window.CPA_CAMO_Uncertainty,knowledge:window.CPA_CAMO_Knowledge,cost:window.CPA_CAMO_ReviewCost};
  if(Object.values(api).some(x=>!x)||typeof state==='undefined')throw Error('Module unavailable');
  const today=api.memory.localDay(new Date()),exam=document.querySelector('#daysLeft + span time')?.getAttribute('datetime');
  const r=summarize(state.mistakes,today,exam,api),f=document.createDocumentFragment(),ref=r.reference,c=r.calibration,k=r.knowledge.metrics;
  f.append(el('p',r.asOf+' 기준 · 실제 문항 '+r.items+'개 · 제외 '+r.excluded+'개 · 읽기 전용'));
  block(f,'기억 예측 · FSRS 참고 모델','동일 표본 '+ref.n+'건 · 확실한 정답 여부 · 낮을수록 우수',['모델','Brier','Log Loss'],[['FSRS 참고',num(ref.brier),num(ref.logLoss)],['전체 기준',num(ref.baselineBrier),num(ref.baselineLogLoss)]]);
  block(f,'개인화 보정','동일 표본 '+c.n+' / '+c.total+'건 · 운영 미적용',['모델','Brier','Log Loss'],[['보정 전',num(c.raw?.brier),num(c.raw?.logLoss)],['보정 후',num(c.adjusted?.brier),num(c.adjusted?.logLoss)],['기준',num(c.baseline?.brier),num(c.baseline?.logLoss)]]);
  block(f,'단원별 지식 추적','동일 표본 '+k.n+'건 · 헷갈림 제외 · 기억 예측 표와 직접 비교 불가',['모델','Brier','Log Loss'],[['BKT',num(k.bkt?.brier),num(k.bkt?.logLoss)],['PFA',num(k.pfa?.brier),num(k.pfa?.logLoss)],['단원 기준',num(k.baseline?.brier),num(k.baseline?.logLoss)]]);
  showStatistics(f,r.statistics);
  const snapshot=statistics.snapshot({asOf:r.asOf,...r.statistics},new Date().toISOString());
  if(snapshot){
   const exportButton=el('button','연구 스냅샷 JSON 저장');
   exportButton.type='button';exportButton.className='secondary';
   exportButton.addEventListener('click',()=>downloadSnapshot(snapshot));f.append(exportButton);
  }else f.append(el('p','표본 부족 · 저장할 연구 스냅샷이 없습니다.'));
  block(f,'복습시간 · 최근 30일','오늘 제외 정규 OX 측정 '+r.cost.global.n+'건 · 관찰 시간은 집중 시간과 다름',['과목','표본','중앙값','비용 추정'],[['전체',r.cost.global.n,secs(r.cost.global.medianMs),r.cost.globalReady?'충족':'보류'],...r.cost.subjects.map(s=>[s.subject,s.n,secs(s.medianMs),s.ready?'충족':'보류'])]);
  block(f,'오늘 과목별 복습 분포','고유 문항 기준 · 마감 복습 제외 · 배정 제한 미적용',['과목','정규','보충만','전체'],r.subjects.map(s=>[s.subject,s.regular,s.practiceOnly,s.today]));
  block(f,'시험일 기억 개선 참고','시험일 '+(r.examDay||'미확인')+' · 표본 '+r.projection.n+'개 · 단일 추가 복습 및 이후 복습 없음 가정',['구분','평균 참고 추정치'],[['추가 복습 없음',pct(r.projection.without)],['오늘 1회 추가',pct(r.projection.withReview)]]);
  f.append(el('p','— 는 유효한 지표 부족을 의미합니다. 교차·변형·자기설명·과목 균형은 별도 실험 필요. 예측 정확도는 학습효과나 합격률의 증거가 아닙니다.'));
  out.replaceChildren(f);
 }catch(_){out.textContent='CAMO 분석을 실행할 수 없습니다. 앱을 최신화한 뒤 다시 시도하세요. 기존 학습 기록에는 영향이 없습니다.'}
}
button.addEventListener('click',refresh);
})();
