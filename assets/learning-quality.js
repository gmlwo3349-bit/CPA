/* Read-only learning quality projections. No persistence, cloud calls or queue changes. */
(function(){
 'use strict';
 const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 const delta=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
 const ox=s=>s==='O'||s==='X';
 const real=m=>m&&m.sample!=='예'&&m.sample!==true;
 const normalize=s=>String(s??'').trim().toUpperCase();
 const recent=(d,day,n)=>date(d)&&delta(d,day)>=0&&delta(d,day)<n;
 function inspect(items,day,coverage){
  if(!date(day))throw Error('날짜 확인 필요');
  const findings=[],repeated=[],states=Object.create(null),seen=new Set(),ids=new Set(),waits=[],long={events:0,correct:0,items:0},confidence={high:0,low:0,highWrong:0};
  const metrics={total:0,active:0,archived:0,due:0,firstPending:0,importantArchived:0,firstReviews:0,firstCorrect:0,returnReviews:0,returnCorrect:0};
  for(const m of items||[]){
   if(!real(m))continue;
   metrics.total++;
   const id=String(m.id??'').trim(),flags=new Set();
   const actual=normalize(m.actualJudgment),key=normalize(m.correctAnswer);
   const answer=m.oxMode===false?'':ox(actual)?actual:m.oxMode===true&&ox(key)?key:'';
   if(!id||ids.has(id))flags.add('문항 ID 중복·누락');ids.add(id);
   if(ox(actual)&&ox(key)&&actual!==key)flags.add('정답 필드 불일치');
   if(m.oxMode===true&&!answer)flags.add('정답 미설정');
   if(!String(m.statement||'').trim())flags.add('지문 누락');
   if(!String(m.explanation||'').trim())flags.add('해설 누락');
   const history=Array.isArray(m.reviewHistory)?m.reviewHistory:[],regular=history.filter(h=>h&&h.schedule!=='practice-v80');
   if(m.reviewCount!=null&&regular.length!==Number(m.reviewCount))flags.add('복습 횟수 불일치');
   if(m.reviewHistory!=null&&!Array.isArray(m.reviewHistory))flags.add('복습 이력 형식 오류');
   const byDay=new Map(),changedGrades=new Set();
   for(const h of history){
    if(!h||typeof h!=='object'){flags.add('복습 이력 형식 오류');continue}
    if(h.schedule&&!['v72','legacy','practice-v80'].includes(h.schedule))continue;
    if(!date(h.date)||h.date>day){flags.add('복습 날짜 오류');continue}
    const practice=h.schedule==='practice-v80',c=h.camoConfidenceV1;
    let valid=['정답','헷갈림','오답'].includes(h.result);
    if(!valid)flags.add('복습 결과 오류');
    if(c!=null){
     if(!ox(h.oxChoice)||typeof c.correct!=='boolean'||!['high','low'].includes(c.level)||h.result!==(c.correct?(c.level==='high'?'정답':'헷갈림'):'오답')){
      flags.add('확신도 저장 불일치');valid=false;
     }
    }
    const correct=c==null?h.result!=='오답':c.correct;
    if(valid&&answer&&ox(h.oxChoice)&&(answer===h.oxChoice)!==correct){
     flags.add('현재 정답과 과거 채점 차이');
     changedGrades.add(h);
    }
    if(practice){
     const counts=[h.correctAttempts,h.unsureAttempts,h.wrongAttempts];
     if(h.attempts!=null&&(!Number.isSafeInteger(h.attempts)||h.attempts<1||
       !counts.every(n=>Number.isSafeInteger(n)&&n>=0)||counts.reduce((a,b)=>a+b,0)!==h.attempts||
       counts[['정답','헷갈림','오답'].indexOf(h.result)]===0))flags.add('보충 복습 횟수 불일치');
     continue;
    }
    if(byDay.has(h.date)){flags.add('같은 날 정규 복습 중복');byDay.set(h.date,null)}
    else byDay.set(h.date,valid?h:null);
   }
   const days=[...byDay.keys()].sort(),rows=days.map(d=>byDay.get(d));
   const latest=rows.at(-1),previous=rows.at(-2);
   if(latest&&((m.lastReview&&m.lastReview!==latest.date)||(m.lastResult&&m.lastResult!==latest.result)))flags.add('최근 복습 정보 불일치');
   const wrong=days.filter((d,i)=>recent(d,day,7)&&rows[i]?.result==='오답'&&!changedGrades.has(rows[i])).length;
   const stored=!!coverage?.archived(m,day),due=coverage?.dueDate(m,day)??m.nextReview;
   if(stored){metrics.archived++;if(m.importance==='상')metrics.importantArchived++}else{metrics.active++;if(date(due)&&due<=day&&!byDay.has(day))metrics.due++}
   if(!regular.length&&!stored)metrics.firstPending++;
   const first=rows[0],registered=m.createdAt;
   if(first&&recent(first.date,day,14)&&date(registered)&&delta(registered,first.date)>=0)waits.push(delta(registered,first.date));
   let longCorrect=false,longSeen=false;
   for(let i=0;i<rows.length;i++){
    const h=rows[i];if(!h){longCorrect=false;continue}
    const c=h.camoConfidenceV1;
    if(c){confidence[c.level]++;if(c.level==='high'&&!c.correct)confidence.highWrong++}
    if(recent(h.date,day,7)){
     const count=i?'returnReviews':'firstReviews',correct=i?'returnCorrect':'firstCorrect';
     metrics[count]++;if(h.result==='정답')metrics[correct]++;
    }
    if(h.result!=='정답')longCorrect=false;
    if(i&&rows[i-1]&&delta(rows[i-1].date,h.date)>=14){long.events++;longSeen=true;long.correct+=Number(h.result==='정답');if(h.result==='정답')longCorrect=true}
   }
   if(longSeen)long.items++;
   let stage=!days.length?'미학습':latest?.result!=='정답'?'학습 중':previous?.result!=='정답'?'단기 회복':'정답 안정화';
   if(stored||days.filter((d,i)=>rows[i]?.schedule==='v72').length>=5&&latest?.result==='정답')stage='5회독 완료';
   if(longCorrect&&latest?.result==='정답')stage='장기기억 확인';
   states[stage]=(states[stage]||0)+1;
   if(flags.size)findings.push({id,subject:String(m.subject||''),statement:String(m.statement||''),flags:[...flags]});
   if(wrong>=2&&!stored&&answer&&id&&!seen.has(id)&&!flags.has('정답 필드 불일치')&&!flags.has('지문 누락')&&!flags.has('해설 누락')&&!flags.has('문항 ID 중복·누락')){
    seen.add(id);repeated.push({id,wrong,selected:m.finalNote===true,subject:String(m.subject||''),statement:String(m.statement||'')});
   }
  }
  const duplicates=new Set(findings.filter(f=>f.flags.includes('문항 ID 중복·누락')).map(f=>f.id));
  waits.sort((a,b)=>a-b);const quantile=p=>waits.length?waits[Math.ceil(waits.length*p)-1]:null;
  return {metrics,findings,repeated:repeated.filter(r=>!duplicates.has(r.id)).sort((a,b)=>b.wrong-a.wrong||a.id.localeCompare(b.id)),states,long,confidence,wait:{n:waits.length,p50:quantile(.5),p90:quantile(.9),over3:waits.filter(x=>x>3).length}};
 }
 function bytes(s){return new TextEncoder().encode(String(s)).length}
 function storageBudget(state,storage){
  const payload=bytes(JSON.stringify(state)),total={practice:0,primary:0,other:0};
  let entries=0;
  try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key==null)continue;const val=storage.getItem(key);if(val==null)continue;entries++;total[key.startsWith('CPA208:')?'practice':key==='cpaPassTrackerLocalV1'?'primary':'other']+=bytes(key)+bytes(val)}}
  catch{return {payload,local:null,entries:null,monthBackup:payload*30,fullReads100:payload*100}}
  return {payload,local:total,entries,monthBackup:payload*30,fullReads100:payload*100};
 }
 const api={inspect,storageBudget,bytes};
 if(typeof module==='object')module.exports=api;else window.CPAQuality=api;
})();
