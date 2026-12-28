/* Read-only learning quality projections. No persistence, cloud calls or queue changes. */
(function(){
 'use strict';
 const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 const delta=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
 const ox=s=>s==='O'||s==='X';
 const real=m=>m&&m.sample!=='예'&&m.sample!==true;
 const answer=m=>m.oxMode===false?'':ox(m.actualJudgment)?m.actualJudgment:m.oxMode===true&&ox(m.correctAnswer)?m.correctAnswer:'';
 const recent=(d,day,n)=>date(d)&&delta(d,day)>=0&&delta(d,day)<n;
 function inspect(items,day,coverage){
  if(!date(day))throw Error('날짜 확인 필요');
  const findings=[],repeated=[],states=Object.create(null),seen=new Set(),ids=new Set(),waits=[],long={events:0,correct:0,items:0},confidence={high:0,low:0,highWrong:0};
  const metrics={total:0,active:0,archived:0,due:0,firstPending:0,importantArchived:0,firstReviews:0,firstCorrect:0,returnReviews:0,returnCorrect:0};
  for(const m of items||[]){
   if(!real(m))continue;
   metrics.total++;
   const id=String(m.id||''),flags=new Set();
   if(!id||ids.has(id))flags.add('문항 ID 중복·누락');ids.add(id);
   if(ox(m.actualJudgment)&&ox(m.correctAnswer)&&m.actualJudgment!==m.correctAnswer)flags.add('정답 필드 불일치');
   if(m.oxMode===true&&!answer(m))flags.add('정답 미설정');
   if(!String(m.explanation||'').trim())flags.add('해설 누락');
   const history=Array.isArray(m.reviewHistory)?m.reviewHistory:[],regular=history.filter(h=>h&&h.schedule!=='practice-v80');
   if(Number.isFinite(Number(m.reviewCount))&&regular.length!==Number(m.reviewCount))flags.add('복습 횟수 불일치');
   const byDay=new Map();
   for(const h of regular){
    if(h.schedule&&h.schedule!=='v72'&&h.schedule!=='legacy')continue;
    if(!date(h.date)||h.date>day)continue;
    if(byDay.has(h.date))byDay.set(h.date,null);else byDay.set(h.date,h);
   }
   for(const h of history){
    const c=h?.camoConfidenceV1;if(!c)continue;
    if(c.level==='high'){confidence.high++;if(c.correct===false)confidence.highWrong++}
    else if(c.level==='low')confidence.low++;
    if(typeof c.correct!=='boolean'||!['high','low'].includes(c.level)||h.result!==(c.correct?(c.level==='high'?'정답':'헷갈림'):'오답'))flags.add('확신도 저장 불일치');
    if(answer(m)&&ox(h.oxChoice)&&typeof c.correct==='boolean'&&(answer(m)===h.oxChoice)!==c.correct)flags.add('현재 정답과 과거 채점 차이');
   }
   const days=[...byDay.keys()].sort(),rows=days.map(d=>byDay.get(d));
   const wrong=days.filter((d,i)=>recent(d,day,7)&&rows[i]?.result==='오답').length;
   const latest=rows.at(-1),previous=rows.at(-2),stored=!!coverage?.archived(m,day),due=coverage?.dueDate(m,day)??m.nextReview;
   if(stored){metrics.archived++;if(m.importance==='상')metrics.importantArchived++}else{metrics.active++;if(date(due)&&due<=day&&!byDay.has(day))metrics.due++}
   if(!regular.length&&!stored)metrics.firstPending++;
   const first=rows[0],registered=m.createdAt;
   if(first&&recent(first.date,day,14)&&date(registered)&&delta(registered,first.date)>=0)waits.push(delta(registered,first.date));
   let longCorrect=false,longSeen=false;
   for(let i=0;i<rows.length;i++){
    const h=rows[i];if(!h)continue;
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
   if(wrong>=2&&!stored&&id&&!seen.has(id)&&!flags.has('정답 필드 불일치')&&!flags.has('정답 미설정')&&!flags.has('해설 누락')&&!flags.has('문항 ID 중복·누락')){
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
