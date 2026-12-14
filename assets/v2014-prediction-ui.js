(()=>{
 'use strict';
 const get=id=>document.getElementById('cpaV2014'+id);
 const panel=get('Prediction'),out=get('Results'),kind=get('Kind'),subject=get('Subject');
 if(!panel||!out)return;
 const fmt=n=>Number.isFinite(n)?n.toFixed(2):'—';
 function node(tag,text){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  return e;
 }
 function table(headers,rows){
  const wrap=node('div'),t=node('table');
  wrap.className='camo-research-table';
  for(const [i,values] of [headers,...rows].entries()){
   const tr=node('tr');
   for(const v of values)tr.append(node(i?'td':'th',v));
   t.append(tr);
  }
  wrap.append(t);
  return wrap;
 }
 const errors=(label,x)=>[label,fmt(x?.mae),fmt(x?.rmse),fmt(x?.bias)];
 const header=['모델','MAE','RMSE','Bias'];
 function verdict(m){
  if(!m.ci)return '보류 · 검증 20회 미만';
  const gain=m.gain===null?'기준 MAE 0점':fmt(Math.abs(100*m.gain))+(m.gain<0?'% 악화':'% 개선');
  const rmse=m.model.rmse<=m.benchmarks[m.best].rmse?'비악화':'악화';
  return m.status+' · '+m.best+' 대비 MAE '+gain+' · RMSE '+rmse+' · 개선 95% CI ['+m.ci.map(fmt).join(', ')+']점';
 }
 function render(){
  if(!panel.open)return;
  try{
   const api=window.CPA_INTEGRATED_PREDICTION;
   const r=api.analyze(state,dateISO(),kind.value,subject.value);
   const models=Object.entries(r.models);
   const nodes=[
    node('p',r.asOf+' 시험 가정 · '+r.subject+' '+r.kind+' · 이전 독립 시험 '+r.count+'회 · '+r.cap+'점 만점'),
    table(['모델','예측점수','학습 표본','검증 횟수'],[
     ...Object.entries(r.baseline).map(([name,p])=>[name,fmt(p),'직전 4회','별도 비교']),
     ...models.map(([name,m])=>[name,fmt(m.prediction),m.train,m.n])
    ]),
    node('p','— 는 표본 또는 입력 부족입니다. 기존 예측은 독립 시험 9회 이상, 최근 90일 이내 기록이 필요합니다. Ridge는 학습 '+api.TRAIN+'회부터 예측하며 채택 판정은 별도입니다.')
   ];
   for(const [name,m] of models){
    nodes.push(node('h4',name+' · 동일 시험 '+m.n+'회'),node('p',verdict(m)));
    if(m.prediction===null){
     const reason=m.train<api.TRAIN?'완전한 학습 표본 부족':r.baseline.M0===null?'최근 성적 부족':'오늘 기준 설명변수 부족';
     nodes.push(node('p','예측 보류 · '+reason));
    }
    if(!m.n)continue;
    nodes.push(table(header,[...Object.entries(m.benchmarks).map(([k,v])=>errors(k,v)),errors(name,m.model)]));
    const details=node('details');
    details.append(node('summary','변수별 제거 및 정규화 강도 비교'+(m.lambda===null?'':' · 현재 λ '+m.lambda)),
     table(['제거 변수',...header.slice(1)],m.ablation.map(v=>errors(v.removed,v))),
     table(['고정 λ',...header.slice(1)],m.sensitivity.map(v=>errors(v.lambda,v))));
    nodes.push(details);
   }
   const shared=r.common.M5;
   nodes.push(node('h4','6개 모델 공통 검증 · '+shared.n+'회'));
   if(shared.n){
    nodes.push(table(header,[...Object.entries(shared.benchmarks).map(([k,v])=>errors(k,v)),
     ...Object.entries(r.common).map(([k,v])=>errors(k,v.model))]));
    for(const [k,v] of Object.entries(r.common))nodes.push(node('p',k+' '+verdict(v)));
   }else nodes.push(node('p','보류 · 여섯 모델이 모두 예측한 시험이 없습니다.'));
   out.replaceChildren(...nodes);
  }catch{
   out.replaceChildren(node('p','예측 보류 · 연구 모듈과 기록을 확인하세요.'));
  }
 }
 panel.addEventListener('toggle',render);
 kind.addEventListener('change',render);
 subject.addEventListener('change',render);
 get('Refresh').addEventListener('click',render);
})();
