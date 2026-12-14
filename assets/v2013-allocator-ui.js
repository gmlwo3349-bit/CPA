/* V201.3.0: read-only UI controller for study-time allocator comparison (A0 baseline; A1/A2 comparison only). */
(function(){
 'use strict';
 const panel=document.getElementById('cpaV2013Allocator');
 if(!panel)return;
 const out=document.getElementById('cpaV2013Results');
 const kindSel=document.getElementById('cpaV2013Kind');
 const refreshBtn=document.getElementById('cpaV2013Refresh');

 const REASON_LABELS={
  INVALID_INPUT:'입력 날짜 또는 하루 목표 시간(6~16시간) 오류',
  INSUFFICIENT_BUDGET:'추가 배분 가능 시간이 30분 미만',
  INFEASIBLE_CONSTRAINTS:'최소·최대 제약 충돌',
  ZERO_REMAINING_WEIGHT:'잔여 배분 가능 과목의 가중치 합이 0',
  UNCONFIRMED_TODAY_STUDY:'오늘 공부시간 미기록(명시적 0시간과 구분·확인 전 배분 보류)',
  DUPLICATE_ITEM_ID:'오답 문항 중복 ID 감지',
  BLOCKED_OX_ITEMS:'정답 미입력 OX 복습 문항으로 필수 복습시간 산출 불가',
  MANDATORY_QUEUE_SHORTFALL:'필수 복습 목표 대비 가용 문항 부족(부족분 0분 대체 금지)',
  MISSING_CAMO_COST:'필수 복습시간 CAMO 표본 부족',
  MISSING_PLAN:'주간 계획 시간 미설정',
  MISSING_SUBJECT_PLAN:'공식 5과목 중 주간 계획 0시간 과목 존재',
  INCOMPLETE_LAST_7_DAYS:'직전 완료 7일 기록 불완전(미기록·과목 누락·합계 불일치)',
  INSUFFICIENT_28D_HISTORY:'최근 28일 기록 14일 미만',
  MISSING_SCORE_SERIES:'선택 시험 유형의 과목별 순차검증 표본 부족',
  MISSING_TOPIC_METRICS:'과목별 유효 취약단원(4지표 모두 유효 3개 이상·관측 50% 이상) 부족'
 };

 const el=(tag,text,cls)=>{
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
 };
 const fmtMin=m=>m==null?'보류':(m/60).toFixed(1)+'시간 ('+m+'분)';
 const fmtReasons=rs=>(rs||[]).map(r=>REASON_LABELS[r]||r).join(' · ')||'사유 없음';

 function renderTable(res){
  const wrap=el('div',null,'cpa-v2013-table-wrap');
  const tbl=el('table',null,'cpa-v2013-table');
  const thead=el('thead');
  const hr=el('tr');
  ['과목','A0 기본 (중앙값)','A1 비교 (중앙값)','A2 비교 (중앙값)','A0 기본 (P75 비교)'].forEach(h=>hr.append(el('th',h)));
  thead.append(hr);
  tbl.append(thead);
  const tbody=el('tbody');
  for(const s of res.subjects){
   const tr=el('tr');
   tr.append(el('td',s));
   tr.append(el('td',res.models.A0.status==='ready'?fmtMin(res.models.A0.minutes[s]):'보류'));
   tr.append(el('td',res.models.A1.status==='ready'?fmtMin(res.models.A1.minutes[s]):'보류'));
   tr.append(el('td',res.models.A2.status==='ready'?fmtMin(res.models.A2.minutes[s]):'보류'));
   tr.append(el('td',res.p75Comparison.A0.status==='ready'?fmtMin(res.p75Comparison.A0.minutes[s]):'보류'));
   tbody.append(tr);
  }
  tbl.append(tbody);
  wrap.append(tbl);
  return wrap;
 }

 function renderSensitivity(sens){
  const det=el('details',null,'cpa-v2013-subfold');
  det.append(el('summary','A2 민감도 분석 (가용시간 ±60분 · MAE · 계획미달 · 취약도 · LOO)'));
  if(sens.status!=='ready'){
   det.append(el('p','A2 배분이 보류되어 민감도 분석을 표시하지 않습니다.','muted'));
   return det;
  }
  const wrap=el('div',null,'cpa-v2013-table-wrap');
  const tbl=el('table',null,'cpa-v2013-table');
  const thead=el('thead');
  const hr=el('tr');
  ['시나리오','최대 변동','총 이동','1순위 유지'].forEach(h=>hr.append(el('th',h)));
  thead.append(hr);
  tbl.append(thead);
  const tbody=el('tbody');
  const rows=[...sens.budget,...sens.mae,...sens.planDeficit,...sens.vulnerability,...sens.loo];
  for(const row of rows){
   const tr=el('tr');
   tr.append(el('td',row.label));
   tr.append(el('td',row.status==='ready'?row.maxDeltaMin+'분':'보류'));
   tr.append(el('td',row.status==='ready'?row.totalShiftMin+'분':'보류'));
   tr.append(el('td',row.status==='ready'?(row.topSubjectStable?'유지':'변경'):'보류'));
   tbody.append(tr);
  }
  tbl.append(tbody);
  wrap.append(tbl);
  det.append(wrap);
  return det;
 }

 function render(){
  if(!panel.open||!out)return;
  if(!window.CPA_STUDY_ALLOCATOR||!window.CPA_D_EVIDENCE||!window.CPA_TOPIC_ANALYSIS||!window.CPA_CAMO_ReviewCost){
   out.textContent='분석 모듈을 불러오는 중입니다. 열리지 않으면 온라인에서 새로고침해 주세요.';
   return;
  }
  const asOf=typeof dateISO==='function'?dateISO():new Date().toISOString().slice(0,10);
  const kind=kindSel?.value||'기출';
  const res=window.CPA_STUDY_ALLOCATOR.allocate({
   state:typeof state!=='undefined'?state:{},
   asOf,kind,
   priorityMode:document.getElementById('v122PriorityMode')?.value,
   activeReviewId:typeof activeReviewId==='undefined'?null:activeReviewId
  });
  const b=res.budget,q=res.inputs?.queue,st=res.inputs?.study;
  const nodes=[];
  nodes.push(el('p',`${res.asOf} 기준 · 시험 유형: ${res.kind} (유형 혼합 없음) · ${res.planBasisNote}`,'cpa-v2013-note'));
  if(b){
   const todayText=b.todayConfirmed?`${b.todayMinutes}분 (${b.todaySource==='yptDaily'?'열품타 우선':b.todaySource==='logs'?'과목 기록':'명시 0시간'})`:'미기록(확인 필요)';
   nodes.push(el('p',`예산 ${b.dailyBudgetHours}h (${b.dailyBudgetMinutes}분) − 오늘 기록 ${todayText} − 잔여 필수 복습 ${q.queue.length}문항(정규 ${q.dueCount}·보충 ${q.supplementCount}·차단OX ${q.blockedOxDueCount}·부족 ${q.shortfallCount}) [중앙값 ${b.reviewMedianMinutes??'보류'}분 / P75 ${b.reviewP75Minutes??'보류'}분] → 추가 배분 가능: 중앙값 ${res.models.allocatableMinutes}분 (잔여 ${b.unallocatedMedianBuffer??'-'}분) / P75 ${res.p75Comparison.allocatableMinutes}분`,'cpa-v2013-summary'));
   const cRule=res.models.constraints?.ruleText||'추가 배분 가능 시간 부족 또는 보류로 제약 미적용';
   nodes.push(el('p',`제약 근거 · ${cRule}`,'cpa-v2013-note'));
   nodes.push(el('p',`기록 검증 · 최근 28일 ${st.recordedDays28}/28일 (${st.last28Ready?'충족':'14일 미만'}) · 직전 7일 완전성 ${st.last7Complete?'충족':'미충족'}${st.last7ExplicitZeroDays.length?' (명시 0시간 '+st.last7ExplicitZeroDays.length+'일 포함)':''}`,'cpa-v2013-note'));
   nodes.push(renderTable(res));
   const statuses=[
    ['A0 기본',res.models.A0],
    ['A1 비교 전용',res.models.A1],
    ['A2 비교 전용',res.models.A2]
   ];
   for(const [label,m] of statuses){
    if(m.status!=='ready'){
     nodes.push(el('p',`${label} 보류: ${fmtReasons(m.reasons)}`,'cpa-v2013-hold'));
    }
   }
   nodes.push(renderSensitivity(res.sensitivity));
  }else{
   nodes.push(el('p','배분 보류: '+fmtReasons(res.reasons),'cpa-v2013-hold'));
  }
  out.replaceChildren(...nodes);
 }

 panel.addEventListener('toggle',render);
 kindSel?.addEventListener('change',render);
 refreshBtn?.addEventListener('click',render);
 document.getElementById('tabs')?.addEventListener('click',e=>{
  if(e.target?.closest('[data-tab="analytics"]'))requestAnimationFrame(render);
 });
})();
