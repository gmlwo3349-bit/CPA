/* CAMO v2.1-A — manual, non-persistent shadow comparison. */
(function(){
'use strict';
const id=m=>m?.id==null?'':String(m.id).trim();
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
function compare({items,mandatory,baseline,pool,asOf,examDay,subjectLimits},api){
 const out={mode:'shadow-only',status:'invalid-input',mandatoryCount:0,baselineCount:0,poolCount:0,eligibleCount:0,baselineCovered:0,baseline:null,alternative:null,overlap:null,subjectDistribution:[],comparable:false};
 if(![items,mandatory,baseline,pool].every(Array.isArray)||!valid(asOf)||!valid(examDay)||examDay<asOf)return out;
 const all=new Map(),counts=new Map();
 for(const m of items){const k=id(m);counts.set(k,(counts.get(k)||0)+1);all.set(k,m)}
 const resolve=xs=>{
  const ids=xs.map(id);
  if(ids.some(k=>!k||counts.get(k)!==1||all.get(k)?.sample===true||all.get(k)?.sample==='예')||new Set(ids).size!==ids.length)return null;
  return ids.map(k=>all.get(k));
 };
 const must=resolve(mandatory),base=resolve(baseline),candidates=resolve(pool);
 if(!must||!base||!candidates)return out;
 const mustIds=new Set(must.map(id)),poolIds=new Set(candidates.map(id));
 out.mandatoryCount=must.length;out.baselineCount=base.length;out.poolCount=candidates.length;
 if(candidates.some(m=>mustIds.has(id(m)))||base.some(m=>!poolIds.has(id(m)))||base.length+must.length>(globalThis.CPA_COVERAGE?.enabled(asOf)?globalThis.CPA_COVERAGE.target:250))return out;
 if(!base.length)return {...out,status:'no-baseline-optional'};
 const model=api.cost.fit(items,asOf),pred=api.memory.examProjection(candidates,asOf,examDay),byPred=new Map(pred.map(x=>[String(x.id),x]));
 const projections=[],lookup=new Map();
 for(const m of candidates){
  const k=id(m),r=byPred.get(k),c=model.estimate(k);
  if(!r||!c||!Number.isInteger(c.seconds)||c.seconds<1||c.seconds>600||!Number.isFinite(r.without)||!Number.isFinite(r.withReview)||r.without<0||r.without>1||r.withReview<0||r.withReview>1)continue;
  const v={id:k,asOf,examDay,method:'single-review-reference',without:r.without,withReview:r.withReview,seconds:c.seconds,weight:1};
  projections.push(v);lookup.set(k,v);
 }
 out.eligibleCount=projections.length;out.baselineCovered=base.filter(m=>lookup.has(id(m))).length;
 if(out.baselineCovered!==base.length)return {...out,status:'insufficient-baseline-coverage'};
 const metrics=xs=>({count:xs.length,seconds:xs.reduce((s,m)=>s+lookup.get(id(m)).seconds,0),gain:xs.reduce((s,m)=>{const p=lookup.get(id(m));return s+p.withReview-p.without},0)});
 out.baseline=metrics(base);
 if(out.baseline.seconds>36000)return {...out,status:'budget-out-of-range'};
 const z=api.optimizer.preview({mandatory:must,optional:candidates,projections,asOf,examDay,maxUnique:must.length+base.length,secondsBudget:out.baseline.seconds,subjectLimits});
 if(z.status!=='ok')return {...out,status:z.status};
 const alt=z.optionalIds.map(k=>all.get(k));
 out.alternative=metrics(alt);out.overlap=alt.filter(m=>base.some(b=>id(b)===id(m))).length;
 const groups=new Map();
 for(const [xs,key] of [[base,'baseline'],[alt,'alternative']])for(const m of xs){const subject=String(m.subject||'미분류'),row=groups.get(subject)||{subject,baseline:0,alternative:0};row[key]++;groups.set(subject,row)}
 out.subjectDistribution=[...groups.values()].sort((a,b)=>a.subject.localeCompare(b.subject));
 out.comparable=alt.length===base.length;
 out.status=out.comparable?'ok':'partial-alternative';out.balance=z.balance||null;
 if(out.comparable){
  const perMinute=m=>60*m.gain/m.seconds;
  out.costGain={
   baselineGainPerMinute:perMinute(out.baseline),
   alternativeGainPerMinute:perMinute(out.alternative),
   secondsSaved:out.baseline.seconds-out.alternative.seconds,
   gainDelta:out.alternative.gain-out.baseline.gain,
   replacements:base.length-out.overlap
  };
 }
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports={compare};return}
if(typeof window==='undefined'||typeof document==='undefined')return;
const button=document.getElementById('camoShadowRun'),out=document.getElementById('camoShadowResults');
if(!button||!out)return;
function run(){
 try{
  const api={memory:window.CPA_CAMO,cost:window.CPA_CAMO_ReviewCost,optimizer:window.CPA_CAMO_Optimizer};
  if(Object.values(api).some(x=>!x)||typeof state==='undefined')throw Error('Unavailable');
  // Only ordinary mandatory daily mode. Explicit extra/repeat/focus and filtered
  // views are not compared to a different candidate universe.
  if(!v125Enabled()||v125ExtraMode||v125AllowRepeat||v82ExtraAllowance||window.cpaV101Focus?.active||document.getElementById('reviewSubject')?.value||document.getElementById('reviewFilter')?.value!=='due'){
   out.textContent='전체 과목 · 복습 예정 · 일반 필수 복습 모드에서만 비교합니다.';return;
  }
  const today=isoToday(),exam=document.querySelector('#daysLeft + span time')?.getAttribute('datetime');
  // Existing queue accessor may reset expired day-only session flags, but does not save records.
  const q=v82DueQueue(),due=new Set(q.ready.map(id)),must=q.queue.filter(m=>due.has(id(m))),base=q.queue.filter(m=>!due.has(id(m)));
  const pool=v125SupplementQueue(due).filter(m=>!v125Seen(m,today));
  const r=compare({items:state.mistakes,mandatory:must,baseline:base,pool,asOf:today,examDay:exam},api);
  const el=(tag,s)=>{const e=document.createElement(tag);e.textContent=String(s);return e};
  const nodes=[el('p','기존 정규 '+r.mandatoryCount+'개 보존 · 기존 보충 '+r.baselineCount+'개 · 후보 '+r.poolCount+'개 · 비용/예측 충족 '+r.eligibleCount+'개'),el('p','기존 보충 비교 가능 '+r.baselineCovered+'/'+r.baselineCount+'개')];
  if(!r.alternative){nodes.push(el('p',r.status==='no-baseline-optional'?'현재 비교할 보충 문항이 없습니다.':r.status==='insufficient-baseline-coverage'?'비교 보류: 기존 보충 문항의 시간비용 또는 기억 예측 표본 부족.':'비교 보류: 현재 조건으로 비교할 수 없습니다.'))}
  else{
   const fmt=x=>x.toFixed(3);
   nodes.push(el('p','기존 '+r.baseline.count+'개 / '+r.baseline.seconds+'초 · 대안 '+r.alternative.count+'개 / '+r.alternative.seconds+'초 · 공통 '+r.overlap+'개'));
   nodes.push(el('p','기존 기억 개선 참고합 '+fmt(r.baseline.gain)+' · 대안 '+fmt(r.alternative.gain)+(r.comparable?'':' · 문항 수 불일치: 우열 판단 보류')));
   if(r.costGain){
    const c=r.costGain;
    nodes.push(el('p','추정 1분당 기억 개선 참고합 · 기존 '+fmt(c.baselineGainPerMinute)+' / 대안 '+fmt(c.alternativeGainPerMinute)));
    nodes.push(el('p','대안 − 기존 개선 참고합 '+fmt(c.gainDelta)+' · 추정 절약 '+c.secondsSaved+'초 · 교체 '+c.replacements+'개'));
   }
   for(const s of r.subjectDistribution)nodes.push(el('p',s.subject+' · 기존 '+s.baseline+' / 대안 '+s.alternative));
  }
  nodes.push(el('p','동일 중요도 가정 · 과목별 배정 제한 없음 · 추정 시간과 단일 추가 복습 참고값 비교. 실제 복습 순서·기록·다음 복습일 미변경. 학습효과 증명 아님.'));
  out.replaceChildren(...nodes);
 }catch(_){out.textContent='Shadow 비교를 실행할 수 없습니다. 기존 기록에는 영향이 없습니다.'}
}
button.addEventListener('click',run);
})();
