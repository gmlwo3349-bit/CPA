/* CAMO v2.0-E — read-only aggregate local research dashboard. */
(function(){
'use strict';
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const id=x=>x==null?'':String(x).trim();
function summarize(input,asOf,examDay,api){
 if(!valid(asOf))throw Error('Invalid date');
 const arr=Array.isArray(input)?input:[],counts=new Map();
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
 return {asOf,examDay:valid(examDay)&&examDay>=asOf?examDay:null,items:items.length,excluded:arr.length-items.length,reference:{n:fs.n,brier:fs.brier,logLoss:fs.logLoss,baselineBrier:fs.baseBrier,baselineLogLoss:fs.baseLogLoss},calibration:{n:cal.n,total:cal.total,raw:cal.raw,adjusted:cal.calibrated,baseline:cal.baseline},knowledge:{metrics:k.metrics,newToLog:k.newToLog},uncertainty:{pairCount:u.pairCount,groups:u.groups.map(g=>({band:g.band,prior:g.prior,n:g.n,unique:g.unique,rate:g.displayRate}))},cost,projection:{n:pred.length,without:mean(pred,'without'),withReview:mean(pred,'withReview')},subjects:[...subjects.values()].sort((a,b)=>b.today-a.today||a.subject.localeCompare(b.subject))};
}
if(typeof module!=='undefined'&&module.exports){module.exports={summarize};return}
if(typeof window==='undefined'||typeof document==='undefined')return;
const panel=document.getElementById('camoResearchDashboard'),out=document.getElementById('camoResearchResults'),button=document.getElementById('camoResearchRefresh');
if(!panel||!out||!button)return;
const el=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=String(value);return e};
const num=v=>Number.isFinite(v)?v.toFixed(4):'—';
const pct=v=>Number.isFinite(v)?(v*100).toFixed(1)+'%':'—';
const secs=v=>Number.isFinite(v)?(v/1000).toFixed(1)+'초':'—';
function block(parent,title,desc,headers,rows){
 const section=el('section');section.className='camo-research-block';section.append(el('h3',title),el('p',desc));
 const wrap=el('div');wrap.className='camo-research-table';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',title+' 표');
 const table=el('table'),head=el('thead'),tr=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';tr.append(th)}head.append(tr);table.append(head);
 const body=el('tbody');for(const row of rows){const r=el('tr');row.forEach((v,i)=>{const cell=el(i===0?'th':'td',v);if(i===0)cell.scope='row';r.append(cell)});body.append(r)}table.append(body);wrap.append(table);section.append(wrap);parent.append(section);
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
  block(f,'이전 결과별 다음 복습','1~3일 간격 · 최소 20건 및 10개 문항 충족 시 표시',['이전 결과','표본','다음 정답률'],r.uncertainty.groups.filter(g=>g.band==='1-3').map(g=>[g.prior,g.n,pct(g.rate)]));
  block(f,'복습시간 · 최근 30일','오늘 제외 정규 OX 측정 '+r.cost.global.n+'건 · 관찰 시간은 집중 시간과 다름',['과목','표본','중앙값','비용 추정'],[['전체',r.cost.global.n,secs(r.cost.global.medianMs),r.cost.globalReady?'충족':'보류'],...r.cost.subjects.map(s=>[s.subject,s.n,secs(s.medianMs),s.ready?'충족':'보류'])]);
  block(f,'오늘 과목별 복습 분포','고유 문항 기준 · 마감 복습 제외 · 배정 제한 미적용',['과목','정규','보충만','전체'],r.subjects.map(s=>[s.subject,s.regular,s.practiceOnly,s.today]));
  block(f,'시험일 기억 개선 참고','시험일 '+(r.examDay||'미확인')+' · 표본 '+r.projection.n+'개 · 단일 추가 복습 및 이후 복습 없음 가정',['구분','평균 참고 추정치'],[['추가 복습 없음',pct(r.projection.without)],['오늘 1회 추가',pct(r.projection.withReview)]]);
  f.append(el('p','— 는 유효한 지표 부족을 의미합니다. 교차·변형·자기설명·과목 균형은 별도 실험 필요. 예측 정확도는 학습효과나 합격률의 증거가 아닙니다.'));
  out.replaceChildren(f);
 }catch(_){out.textContent='CAMO 분석을 실행할 수 없습니다. 앱을 최신화한 뒤 다시 시도하세요. 기존 학습 기록에는 영향이 없습니다.'}
}
button.addEventListener('click',refresh);
})();
