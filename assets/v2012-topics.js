/* Read-only transitions between confirmed regular reviews, by local calendar day. */
(()=>{
 'use strict';
 const labels={persistent:'지속 취약',forgot:'망각 주의',unstable:'불안정',recovered:'회복 중',
  short:'망각 1~2일',medium:'망각 3~7일',long:'망각 8일 이상'};
 const limits={persistent:60,forgot:40,unstable:50,recovered:60,short:40,medium:40,long:40};
 const states=new Map([['정답','C'],['오답','W'],['헷갈림','U']]);
 const dayNumber=d=>Date.parse(d+'T00:00:00Z')/86400000;
 const valid=d=>window.CPA_D_EVIDENCE.validDay(d);
 const clean=x=>String(x??'').trim();
 function timestamp(s){
  if(typeof s!=='string'||!valid(s.slice(0,10))||!/^.{10}T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s))return NaN;
  return Date.parse(s);
 }
 function registration(s){
  if(valid(s))return s;
  const t=timestamp(s);
  return Number.isFinite(t)?window.CPA_CAMO.localDay(new Date(t)):null;
 }
 function observations(item,start,end,skipped,detail=false){
  const byDay=new Map();
  for(const h of Array.isArray(item.m.reviewHistory)?item.m.reviewHistory:[]){
   if(!valid(h?.date)){skipped.invalid++;continue}
   if(h.date>end||dayNumber(h.date)<start)continue;
   if(h.schedule==='practice-v80')continue;
   if(!['v72','legacy'].includes(h.schedule)){
    skipped.unknown++;
    if(detail&&h.date>=item.registered)byDay.set(h.date,[{at:NaN,state:null}]);
    continue;
   }
   if(h.date<item.registered){skipped.invalid++;continue}
   const at=timestamp(h.at);
   if(Number.isFinite(at)&&window.CPA_CAMO.localDay(new Date(at))>end)continue;
   if(!byDay.has(h.date))byDay.set(h.date,[]);
   const state=states.get(h.result);
   if(!state)skipped.invalid++;
   byDay.get(h.date).push({at,state,schedule:h.schedule,source:h});
  }
  const rows=[];
  for(const date of [...byDay.keys()].sort()){
   const group=byDay.get(date);
   if(group.length>1){
    if(group.some(x=>!Number.isFinite(x.at))||new Set(group.map(x=>x.at)).size!==group.length){
     skipped.ambiguous++;rows.push(null);continue;
    }
    group.sort((a,b)=>a.at-b.at);
   }
   if(!group[0].state){rows.push(null);continue}
   rows.push(detail?{day:dayNumber(date),date,...group[0]}:{day:dayNumber(date),state:group[0].state});
  }
  return rows;
 }
 function addItem(topic,rows){
  const n=rows.filter(Boolean).length;
  if(!n)return;
  topic.items++;topic.responses+=n;
  const counts=new Map();
  function record(key,hit){
   const c=counts.get(key)||{hits:0,n:0};
   c.n++;if(hit)c.hits++;counts.set(key,c);
  }
  // A rejected day breaks the sequence. Never infer recovery across that gap.
  rows.forEach((a,i)=>{
   if(!a)return;
   const b=rows[i+1],c=rows[i+2];
   if(a.state!=='C'){
    if(b&&c)record('recovered',b.state==='C'&&c.state==='C');
    else topic.pending++;
   }
   if(!b)return;
   record('unstable',a.state!==b.state);
   if(a.state!=='C')record('persistent',b.state!=='C');
   else{
    record('forgot',b.state!=='C');
    const days=b.day-a.day;
    record(days<=2?'short':days<=7?'medium':'long',b.state!=='C');
   }
  });
  for(const [key,c] of counts){
   const m=topic.metrics[key];
   m.items++;m.n+=c.n;m.sum+=c.hits/c.n;
  }
 }
 function analyze(input,asOf){
  if(!valid(asOf))throw Error('Invalid as-of date');
  const start=dayNumber(asOf)-29,items=[],ids=new Map(),topics=new Map();
  const skipped={registration:0,id:0,duplicate:0,topic:0,invalid:0,unknown:0,ambiguous:0,noHistory:0};
  for(const m of Array.isArray(input)?input:[]){
   if(!m||m.sample===true||m.sample==='예')continue;
   const dates=[m.createdAt,m.camoRegisteredAt].filter(Boolean).map(registration);
   if(dates.some(d=>d>asOf))continue;
   if(!dates.length||dates.includes(null)){skipped.registration++;continue}
   const id=clean(m.id);
   if(!id){skipped.id++;continue}
   ids.set(id,(ids.get(id)||0)+1);
   items.push({id,m,registered:dates.sort().at(-1)});
  }
  for(const item of items){
   if(ids.get(item.id)>1){skipped.duplicate++;continue}
   const {m}=item;
   if(!clean(m.subject)||!(clean(m.subsubject)||clean(m.chapter))){skipped.topic++;continue}
   if(!Array.isArray(m.reviewHistory)||!m.reviewHistory.length){skipped.noHistory++;continue}
   const rows=observations(item,start,asOf,skipped);
   if(!rows.some(Boolean))continue;
   const {key,subject,topic}=window.cpaV35TopicParts({subject:m.subject,subsubject:clean(m.subsubject),chapter:clean(m.chapter)});
   if(!topics.has(key))topics.set(key,{subject,topic,items:0,responses:0,pending:0,
    metrics:Object.fromEntries(Object.keys(labels).map(k=>[k,{sum:0,n:0,items:0}]))});
   addItem(topics.get(key),rows);
  }
  for(const t of topics.values()){
   t.ready=t.items>=3&&t.responses>=5;
   for(const [k,m] of Object.entries(t.metrics)){
    const eligible=t.ready&&m.items>=3&&m.n>=5;
    m.rate=eligible?100*m.sum/m.items:null;
    delete m.sum;
    m.flags=eligible?[-10,0,10].map(delta=>m.rate+1e-10>=limits[k]+delta):null;
   }
  }
  return {asOf,skipped,topics:[...topics.values()]};
 }
 window.CPA_TOPIC_ANALYSIS=Object.freeze({analyze});
 // V204.2. Count each observed transition once, anchored on its outcome date.
 function retention(input,asOf,subject='',topic=''){
  if(!valid(asOf))throw Error('Invalid as-of date');
  const start=dayNumber(asOf)-89,ids=new Map(),items=[],subjects=new Set(),topics=new Set();
  const skipped={invalid:0,ambiguous:0,unknown:0};
  const followups=new Map();
  const groups=['정답 후 전체','1~3일','4~7일','8~14일','15~30일','31일 이상',
   '오답 교정 후','마감 첫 시도 정답 후','5회독 직후','반복 확신 오답 후','5회독 정답 후 7일 이상',
   '복습 10초 미만','복습 10~30초 미만','복습 30초 이상'].map(label=>({label,C:0,U:0,W:0,n:0,pending:0,items:0}));
  for(const m of Array.isArray(input)?input:[]){
   if(!m||m.sample===true||m.sample==='예')continue;
   const id=clean(m.id),dates=[m.createdAt,m.camoRegisteredAt].filter(Boolean).map(registration);
   if(!id||!dates.length||dates.some(d=>!d||d>asOf))continue;
   ids.set(id,(ids.get(id)||0)+1);
   items.push({id,m,registered:dates.sort().at(-1)});
  }
  for(const item of items){
   if(ids.get(item.id)!==1)continue;
   const {m}=item,s=clean(m.subject)||'미분류',t=clean(m.subsubject)||clean(m.chapter)||'미분류';
   subjects.add(s);
   if(subject&&subject!==s)continue;
   topics.add(t);
   if(topic&&topic!==t)continue;
   const rows=observations(item,-Infinity,asOf,skipped,true),seen=new Set();
   const lastWrong=rows.findLastIndex(r=>r?.state==='W'&&r.day>=start);
   if(lastWrong>=0){
    const next=rows[lastWrong+1];
    followups.set(item.id,next===null?'순서 확인 불가':next?next.date+' · '+next.source.result:'다음 복습 대기');
   }
   const fifth=[...new Set(rows.filter(r=>r?.schedule==='v72').map(r=>r.day))][4];
   for(let i=0;i<rows.length;i++){
    const a=rows[i],b=rows[i+1];
    if(!a||b===null||(b||a).day<start)continue;
    const count=k=>{
     const g=groups[k];
     if(!b){g.pending++;return}
     g[b.state]++;g.n++;
     if(!seen.has(k)){seen.add(k);g.items++}
    };
    const wrongChoice=r=>{
     const h=r?.source,c=h?.camoConfidenceV1;
     return r?.state==='W'&&c?.version===1&&c.level==='high'&&c.correct===false&&
      ['O','X'].includes(h.oxChoice)?h.oxChoice:null;
    };
    const choice=wrongChoice(a);
    if(choice&&rows.slice(Math.max(0,i-3),i).some(r=>wrongChoice(r)===choice))count(9);
    const t=a.source.camoTimingV1;
    if(t?.version===1&&[t.decisionMs,t.reviewMs,t.totalMs].every(v=>Number.isInteger(v)&&v>=0)
       &&t.totalMs===t.decisionMs+t.reviewMs&&t.totalMs>=500&&t.totalMs<=600000){
     count(t.totalMs<10000?11:t.totalMs<30000?12:13);
    }
    if(a.state==='C'){
     count(0);
     if(b){const gap=b.day-a.day;count(gap<=3?1:gap<=7?2:gap<=14?3:gap<=30?4:5)}
     if(rows[i-1]?.state==='W')count(6);
    }else{
     const first=m.camoReviewClosingV1?.[a.date]?.first;
     if(first?.day===a.date&&first.result==='정답'&&['O','X'].includes(first.choice)&&
        timestamp(first.at)>a.at&&registration(first.at)===a.date)count(7);
    }
    if(a.day===fifth&&(!b||b.schedule==='v72')&&!rows.slice(0,i+1).includes(null)){
     count(8);
     if(a.state==='C'&&b&&b.day-a.day>=7)count(10);
    }
   }
  }
  return {groups,followups,subjects:[...subjects].sort(),topics:[...topics].sort(),skipped};
 }
 window.CPA_RETENTION=Object.freeze({retention});
 const view=document.getElementById('cpaRetention');
 if(view){
  const out=document.getElementById('retentionRows'),subject=document.getElementById('retentionSubject'),topic=document.getElementById('retentionTopic');
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
  function options(select,values,label){
   const selected=select.value;
   select.replaceChildren(new Option(label,''),...values.map(v=>new Option(v,v)));
   if(values.includes(selected))select.value=selected;
  }
  function show(){
   if(!view.open)return;
   if(!window.CPA_D_EVIDENCE?.validDay||!window.CPA_CAMO?.localDay)return;
   const compute=()=>retention(state.mistakes,dateISO(),subject.value,topic.value);
   let data=compute();
   if(subject.value&&!data.subjects.includes(subject.value)){subject.value='';topic.value='';data=compute()}
   if(topic.value&&!data.topics.includes(topic.value)){topic.value='';data=compute()}
   options(subject,data.subjects,'전체 과목');options(topic,data.topics,'전체 단원');
   const grid=node('div','');grid.className='retentionGrid';
   for(const g of data.groups){
    const box=node('div',''),rate=g.items>=3&&g.n>=5;
    box.append(node('strong',g.label),node('b',rate?'정답 '+(100*g.C/g.n).toFixed(1)+'%':g.n?'표본 부족':'관측 전'));
    box.append(node('span','정답 '+g.C+' · 헷갈림 '+g.U+' · 오답 '+g.W),
     node('small',g.items+'문항 · '+g.n+'건'+(g.pending?' · 대기 '+g.pending+'건':'')));
    if(rate&&g===data.groups[6])box.append(node('small','다시 틀린 비율 '+(100*g.W/g.n).toFixed(1)+'%'));
    grid.append(box);
   }
   out.replaceChildren(grid);
   if(data.skipped.ambiguous)out.append(node('p','순서 불명확으로 제외한 문항별 복습일 '+data.skipped.ambiguous+'건'));
  }
  view.addEventListener('toggle',show);
  subject.addEventListener('change',()=>{topic.value='';show()});
  topic.addEventListener('change',show);
  document.getElementById('tabs')?.addEventListener('click',e=>{
   if(e.target.closest('[data-tab="analytics"]'))requestAnimationFrame(show);
  });
  document.getElementById('cpaV20Refresh')?.addEventListener('click',show);
 }
 const panel=document.getElementById('cpaTopicDetail');
 if(!panel)return;
 function render(){
  if(!panel.open)return;
  const out=document.getElementById('cpaTopicResults');
  if(!window.CPA_D_EVIDENCE?.validDay||!window.CPA_CAMO?.localDay||!window.cpaV35TopicParts){
   out.textContent='분석 업데이트를 위해 온라인에서 새로고침해 주세요.';return;
  }
  const {asOf,topics,skipped:s}=analyze(state.mistakes,dateISO());
  const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
  out.replaceChildren(el('p',asOf+' 포함 30일 · 문항별 동일 가중 · 정규 복습만 사용'),
   el('p','등록된 오답문항의 복습 결과입니다. 단원 전체 정답률이나 실제 시험 실력을 의미하지 않습니다.'),
   el('p','제외 문항 · 등록일 누락·오류 '+s.registration+' · ID 누락 '+s.id+' · 중복 '+s.duplicate+' · 분류 누락 '+s.topic+' · 이력 없음 '+s.noHistory),
   el('p','제외 기록 · 오류 '+s.invalid+'건 · 복습 유형 미확인 '+s.unknown+'건 · 당일 순서 불명확 '+s.ambiguous+'일(문항별)'));
  if(!topics.length)out.append(el('p','분석 가능한 정규 복습 기록이 없습니다.'));
  for(const t of topics){
   const section=document.createElement('details');
   const tags=Object.keys(labels).slice(0,4).filter(k=>t.metrics[k].flags?.[1]).map(k=>labels[k]);
   section.append(el('summary',t.subject+' · '+t.topic+' · '+t.items+'문항 '+t.responses+'회 · '+
    (!t.ready?'표본 부족':tags.join(' / ')||'지표별 결과 보기')));
   for(const [k,m] of Object.entries(t.metrics)){
    const value=m.flags?m.rate.toFixed(1)+'% · '+m.flags.map(v=>v?'해당':'미달').join(' / '):'표본 부족 · 판정 보류';
    section.append(el('p',labels[k]+' (기준 '+limits[k]+'%) · '+value+' · '+m.items+'문항 '+m.n+'건'));
   }
   section.append(el('p','회복 후속 관측 부족 '+t.pending+'건 · 실패로 집계하지 않음'));
   out.append(section);
  }
 }
 panel.addEventListener('toggle',render);
 document.getElementById('cpaV20Refresh')?.addEventListener('click',render);
 document.getElementById('tabs')?.addEventListener('click',e=>{
  if(e.target.closest('[data-tab="analytics"]'))requestAnimationFrame(render);
 });
})();
