// Read-only projections. Only explicit book edits leave this module.
((factory)=>{
 if(typeof module!=='undefined'&&module.exports)module.exports=factory(require('./v2043-similar.js'));
 else window.CPAFinalNote=factory(window.cpaSimilar);
})(similar=>{
 'use strict';
 const subjects=['경영학','재무관리','경제학','기업법','세법','재무회계','원가관리회계','정부회계'];
 const periods=[1,1,1,2,2,3,3,3];
 const aliases=new Map([['상법','기업법'],['일반경영','경영학'],['일반경영학','경영학'],['경제원론','경제학'],['고급회계','재무회계'],['세법개론','세법']]);
 const format='cpa-final-book-v1';
 const text=v=>String(v??'').trim();
 const dateMs=d=>Date.parse(d+'T00:00:00Z');
 function history(m,day){
  const byDay=new Map();
  for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
   if(!['v72','legacy'].includes(h?.schedule)||!['정답','오답','헷갈림'].includes(h.result))continue;
   const t=dateMs(h.date);
   if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==h.date||h.date>day)continue;
   byDay.set(h.date,h.result);
  }
  const days=[...byDay.keys()].sort(),seq=days.map(d=>byDay.get(d));
  const wrong=seq.filter(v=>v==='오답').length,unsure=seq.filter(v=>v==='헷갈림').length;
  const count=seq.length,last=seq.at(-1),age=(dateMs(day)-dateMs(days.at(-1)))/86400000;
  const relapse=last==='오답'&&seq.includes('정답');
  const recovered=count>=2&&seq.slice(-2).every(v=>v==='정답');
  const weak=wrong+unsure>0;
  let level=0,reason='직접 확인';
  if(weak){
   if(recovered){level=1;reason='최근 연속 정답'}
   else if(age>30){level=1;reason='장기 미확인'}
   else if(relapse||last==='오답'&&wrong>=2){level=3;reason=relapse?'정답 후 재오답':'반복 오답'}
   else if(last==='오답'||unsure>=2){level=2;reason=last==='오답'?'최근 오답':'반복 헷갈림'}
   else {level=1;reason=last==='헷갈림'?'헷갈림':'회복 중'}
  }
  return {level,reason,wrong,unsure,count,rate:count?wrong/count:0,lastDay:days.at(-1)||''};
 }
 // Retain whole explanations when no explicit summary exists. Never cut an exception off mid-rule.
 function build(items,day,edits=[]){
  const bank=[],freq=new Map(),overlay=new Map(edits.map(e=>[e.id,e]));
  for(const m of items){
   if(!m||m.sample===true||m.sample==='예')continue;
   const id=text(m.id),name=text(m.subject),subject=aliases.get(name)||name||'과목 미지정';
   const topic=[...new Set([text(m.subsubject),text(m.chapter)].filter(Boolean))].join(' › ')||'단원 미지정';
   const lex=similar?.row({...m,subject});
   const answer=lex?.answer||text(m.correctAnswer)||'미설정';
   const index=subjects.indexOf(subject);
   const sourceFields=[subject,topic,text(m.statement),answer,text(m.explanation),text(m.trap),text(m.why),text(m.memo)];
   const basis=JSON.stringify(sourceFields);
   freq.set(id,(freq.get(id)||0)+1);
   bank.push({id,source:m,basis,subject,topic,answer,lex,period:periods[index]||(subject==='회계학'?3:0),order:index<0?99:index,
    star:m.finalNote===true,...history(m,day)});
  }
  for(const r of bank){
   const m=r.source;
   r.editable=!!r.id&&freq.get(r.id)===1;
   const local=overlay.get(r.id);
   r.edit=r.editable&&local?.basis===r.basis?local:null;
   r.stale=!!local&&!r.edit;
   r.pin=!!r.edit?.pin;
   const exp=text(m.explanation);
   const core=/^(?:\[핵심\]|핵심\s*[:：]|한 줄 요약\s*[:：])\s*/;
   const cue=/^(?:\[직전\]|시험 직전\s*[:：])\s*/;
   const lines=exp.split(/\r?\n/).map(text);
   const start=lines.findIndex(line=>core.test(line));
   const marked=start<0?'':lines.slice(start).filter(line=>!cue.test(line)).join('\n').replace(core,'').trim();
   const last=lines.find(line=>cue.test(line))?.replace(cue,'');
   r.summary=r.edit?.summary||marked||exp||text(m.why)||text(m.memo)||'근거 미등록 · 원문 확인';
   r.cue=r.edit?.cue||r.edit?.summary||last||r.summary;
   r.concept=r.edit?.concept||'';
  }
  return bank;
 }
 function select(bank,{mode='full',period=0,subject='',scope='book',limit=0,minutes=0,query=''}={}){
  const min={full:1,eve:2,quick:3}[mode],needle=text(query).toLowerCase();
  const a=bank.filter(r=>{
   if(period&&r.period!==period||subject&&r.subject!==subject)return false;
   if(needle&&![r.basis,r.concept,r.summary,r.cue].join(' ').toLowerCase().includes(needle))return false;
   if(scope==='pins')return r.pin;
   if(scope==='stars')return r.star;
   return scope==='all'||r.pin||r.star||!!r.edit||r.level>=min;
  });
  a.sort((a,b)=>b.pin-a.pin||b.star-a.star||b.level-a.level||b.rate-a.rate||
   b.lastDay.localeCompare(a.lastDay)||a.id.localeCompare(b.id));
  const shown=limit>0?a.slice(0,Math.max(limit,a.filter(r=>r.pin).length)):a;
  let remaining=minutes*300;
  const budgeted=minutes?shown.filter((r,i)=>{
   const n=cost(r,mode);
   if(!r.pin&&i>0&&n>remaining)return false;
   remaining-=n;return true;
  }):shown;
  return budgeted.sort((a,b)=>a.order-b.order||a.subject.localeCompare(b.subject,'ko')||a.topic.localeCompare(b.topic,'ko'));
 }
 function cost(r,mode){
  const m=r.source;
  const parts=mode==='quick'?[r.cue]:mode==='eve'?[r.summary,m.trap]:[m.statement,m.explanation,m.why,m.memo,m.trap,r.edit?.summary];
  return parts.map(text).join('').length+20;
 }
 function group(rows){
  const chapters=new Map(),groups=[];
  for(const r of rows){
   const key=JSON.stringify([r.subject,r.topic]);
   if(!chapters.has(key))chapters.set(key,[]);
   const list=chapters.get(key);
   const match=list.find(g=>{
    const first=g.rows[0];
    if(first.concept||r.concept)return !!r.concept&&first.concept===r.concept;
    return first.lex&&r.lex&&similar.score(first.lex,r.lex)>=0.7;
   });
   if(match){
    match.rows.push(r);
    if(match.rows[0].answer!==r.answer)match.conflict=true;
   }else{
    const g={rows:[r],conflict:false};list.push(g);groups.push(g);
   }
  }
  return groups;
 }
 function edit(r,{concept='',summary='',cue='',pin=false}){
  if(!r.editable||typeof pin!=='boolean'||[concept,summary,cue].some(x=>typeof x!=='string')||
     concept.length>100||summary.length>2000||cue.length>500)throw Error('교재 편집 형식이나 길이를 확인하세요.');
  return {id:r.id,basis:r.basis,concept:concept.trim(),summary:summary.trim(),cue:cue.trim(),pin};
 }
 function exportBook(rows){
  if(rows.some(r=>!r.editable))throw Error('문항 ID가 없거나 중복됩니다. 과목이나 검색 범위를 좁혀 주세요.');
  return {format,items:rows.map(r=>({...edit(r,r.edit||{}),basis:JSON.parse(r.basis)}))};
 }
 function parse(file,bank){
  if(file?.format!==format||!Array.isArray(file.items)||!file.items.length||file.items.length>bank.length)
   throw Error('FINAL NOTE 교재 JSON과 현재 오답 목록을 확인하세요.');
  const lookup=new Map(bank.map(r=>[r.id,r])),seen=new Set();
  return file.items.map(e=>{
   const r=lookup.get(e?.id);
   if(!r?.editable||seen.has(e.id)||r.basis!==JSON.stringify(e.basis))
    throw Error('원문 변경, 누락 또는 중복 문항이 있어 가져오지 않았습니다.');
   if(!['concept','summary','cue','pin'].every(k=>Object.hasOwn(e,k)))throw Error('교재 편집 항목이 누락되었습니다.');
   seen.add(e.id);return edit(r,e);
  });
 }
 // Use the same local calendar as isoToday(). A correction never erases an earlier miss.
 function registered(m){
  for(const v of [m.createdAt,m.camoRegisteredAt]){
   if(typeof v!=='string')continue;
   const stamp=dateMs(v.slice(0,10));
   if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==v.slice(0,10))continue;
   if(v.length===10)return v;
   if(!/^\d{4}-\d\d-\d\dT/.test(v)||!Number.isFinite(Date.parse(v)))continue;
   const d=new Date(v);
   return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  return '';
 }
 function morning(items,day){
  const rows=new Map();
  for(const m of items){
   const id=text(m?.id);
   if(!id||!text(m.statement)||m.sample===true||m.sample==='예')continue;
   const fresh=registered(m)===day;
   const history=Array.isArray(m.reviewHistory)?m.reviewHistory:[];
   const missed=history.some(h=>h?.date===day&&(
    ((h.schedule==null||['legacy','v72','practice-v80'].includes(h.schedule))&&h.result==='오답')||
    (h.schedule==='practice-v80'&&Number.isSafeInteger(h.wrongAttempts)&&h.wrongAttempts>0)
   ));
   const closing=[m.camoReviewClosingV1?.[day],m.camoClosing].some(c=>
    [c?.first,c?.retry].some(a=>a?.day===day&&a.result==='오답'));
   const wrong=missed||closing;
   if(!wrong&&!fresh)continue;
   const previous=rows.get(id);
   if(previous){previous.wrong||=wrong;previous.fresh||=fresh;continue}
   const name=text(m.subject),subject=aliases.get(name)||name||'과목 미지정';
   rows.set(id,{id,subject,fresh,wrong,source:m});
  }
  return [...rows.values()].sort((a,b)=>b.wrong-a.wrong||a.subject.localeCompare(b.subject,'ko'));
 }
 return {subjects,periods,morning,build,select,cost,group,edit,exportBook,parse};
});
