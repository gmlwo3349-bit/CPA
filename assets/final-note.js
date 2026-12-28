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
  a.sort((a,b)=>b.pin-a.pin||b.star-a.star||b.level-a.level||(b.stats?.score||0)-(a.stats?.score||0)||b.rate-a.rate||
   b.lastDay.localeCompare(a.lastDay)||a.id.localeCompare(b.id));
  const shown=limit>0?a.slice(0,Math.max(limit,a.filter(r=>r.pin).length)):a;
  let remaining=minutes*300;
  const budgeted=minutes?shown.filter((r,i)=>{
   const n=cost(r,mode);
   if(!r.pin&&i>0&&n>remaining)return false;
   remaining-=n;return true;
  }):shown;
  return budgeted.sort((a,b)=>(a.period||4)-(b.period||4)||a.order-b.order||a.subject.localeCompare(b.subject,'ko')||a.topic.localeCompare(b.topic,'ko'));
 }
 function cost(r,mode){
  const m=r.source;
  const cue=mode==='quick'?r.cue:r.summary;
  const parts=mode!=='full'?[m.statement,cue,m.trap,mode==='eve'&&cue!==m.explanation?m.explanation:'']:[m.statement,m.explanation,m.why,m.memo,m.trap,r.edit?.summary];
  return [...parts,m.exception,m.correction].map(text).join('').length+20;
 }
 function group(rows){
  const chapters=new Map(),groups=[];
  // Index group representatives only. Skip expensive pair comparisons without six shared trigrams.
  for(const r of rows){
   const key=JSON.stringify([r.subject,r.topic]);
   if(!chapters.has(key))chapters.set(key,{topics:new Map(),exact:new Map(),grams:new Map()});
   const {topics,exact,grams}=chapters.get(key);
   const lex=r.lex;
   let match=r.concept?topics.get(r.concept):lex&&exact.get(lex.key);
   if(!match&&!r.concept&&lex?.key.length>=9){
    const hits=new Map();
    lex.tokens??=new Set();
    if(!lex.tokens.size)for(let i=0;i<lex.key.length-2;i++)lex.tokens.add(lex.key.slice(i,i+3));
    for(const gram of lex.tokens)for(const g of grams.get(gram)||[])hits.set(g,(hits.get(g)||0)+1);
    for(const [g,n] of hits)if(n>=6&&similar.score(g.rows[0].lex,lex,n)>=0.7){match=g;break}
   }
   if(match){
    match.rows.push(r);
    if(match.rows[0].answer!==r.answer)match.conflict=true;
   }else{
    const g={rows:[r],conflict:false};groups.push(g);
    if(r.concept)topics.set(r.concept,g);
    else if(lex){
     exact.set(lex.key,g);
     for(const gram of lex.tokens||[]){
      if(!grams.has(gram))grams.set(gram,[]);
      grams.get(gram).push(g);
     }
    }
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
 // One practice row holds counters and a final result. Never replay its counters as ordered attempts.
 function evidence(m,day){
  const events=new Map(),times=new Map();
  const valid=d=>typeof d==='string'&&d<=day&&Number.isFinite(dateMs(d))&&new Date(dateMs(d)).toISOString().slice(0,10)===d;
  function add(h,date,kind){
   if(!valid(date)||!h)return;
   const result=['정답','헷갈림','오답'].includes(h.result)?h.result:null;
   const practice=kind==='practice';
   const count=(key,label)=>Math.max(Number(result===label),practice&&Number.isSafeInteger(h[key])?h[key]:0);
   const wrong=count('wrongAttempts','오답'),unsure=count('unsureAttempts','헷갈림'),correct=count('correctAttempts','정답');
   if(!wrong&&!unsure&&!correct)return;
   const confidence=h.camoConfidenceV1?.level,t=h.camoTimingV1;
   const e={date,kind,result,wrong,unsure,correct};
   if(['low','medium','high'].includes(confidence))e.confidence=confidence;
   if(t)for(const k of ['totalMs','decisionMs','reviewMs'])if(Number.isSafeInteger(t[k])&&t[k]>=0)e[k]=t[k];
   if(practice){
    if(h.attempts!=null&&h.attempts!==wrong+unsure+correct)e.incomplete=true;
    for(const [k,n] of [['wrongAttempts',wrong],['correctAttempts',correct],['unsureAttempts',unsure]])
     if(h[k]!=null&&h[k]!==n)e.incomplete=true;
   }
   const key=date+kind,prev=events.get(key);
   if(prev){
    if(kind.startsWith('closing'))return; // Dated store wins over legacy mirror.
    for(const k of ['wrong','correct','unsure'])e[k]=Math.max(prev[k],e[k]);
    if(prev.incomplete)e.incomplete=true;
    if(kind==='regular'&&prev.result!==result)e.incomplete=true;
   }
   if(typeof h.at==='string'&&Number.isFinite(Date.parse(h.at)))times.set(e,Date.parse(h.at));
   events.set(key,e);
  }
  for(const h of Array.isArray(m.reviewHistory)?m.reviewHistory:[]){
   if(!h)continue;
   if(h.schedule==='practice-v80')add(h,h.date,'practice');
   else if(h.schedule==null||['legacy','v72'].includes(h.schedule))add(h,h.date,'regular');
  }
  function closing(c,d){
   for(const slot of ['first','retry']){
    const h=c?.[slot];
    if(h&&(!d||h.day===d))add(h,h.day,'closing-'+slot);
   }
  }
  for(const [d,c] of Object.entries(m.camoReviewClosingV1||{}))if(valid(d))closing(c,d);
  closing(m.camoClosing);
  const history=[...events.values()].sort((a,b)=>a.date.localeCompare(b.date));
  const wrongDays=new Set(),byKind={};
  let wrong=0,correct=0,unsure=0,streak=0,relapse=false,corrected=null,last='',recent=0;
  // Different channels may have no comparable timestamps. Only infer order across days or inside one result.
  for(let i=0;i<history.length;){
   const date=history[i].date,start=i;
   while(history[i]?.date===date)i++;
   const batch=history.slice(start,i);
   const timed=batch.every(e=>times.has(e))&&new Set(batch.map(e=>times.get(e))).size===batch.length;
   if(timed){
    batch.sort((a,b)=>times.get(a)-times.get(b));
    batch.forEach((e,k)=>history[start+k]=e);
   }
   const ordered=timed||batch.length===1||batch.every(e=>e.kind.startsWith('closing'));
   let w=0,c=0,u=0;
   for(const [k,e] of batch.entries()){
    const s=byKind[e.kind]??={wrong:0,correct:0,unsure:0};
    if(e.wrong&&(correct||ordered&&c||!e.incomplete&&e.correct&&e.result==='오답'))relapse=true;
    w+=e.wrong;c+=e.correct;u+=e.unsure;
    s.wrong+=e.wrong;s.correct+=e.correct;s.unsure+=e.unsure;
    if(start+k>=history.length-5)recent+=e.wrong+e.unsure;
    if((wrong||w)&&(e.wrong||e.correct))corrected=e.incomplete||!e.result?null:
     e.result==='정답'?true:e.result==='오답'?false:null;
   }
   if(w)wrongDays.add(date);
   if(w&&c&&!ordered)corrected=null;
   streak=w&&!c&&!u?streak+1:0;
   wrong+=w;correct+=c;unsure+=u;last=date;
  }
  const n=wrong+correct+unsure,accuracy=n&&!history.some(e=>e.incomplete)?correct/n:null;
  const stale=!!last&&dateMs(day)-dateMs(last)>30*86400000;
  const score=wrong*3+unsure+recent*2+streak*2+Number(relapse)*4+Number(stale)*2+
   (accuracy===null?0:2*(1-accuracy))-(corrected?3:0);
  return {history,registered:registered(m),stats:{wrong,correct,unsure,accuracy,wrongDays:[...wrongDays],byKind,
   streakDays:streak,relapse,corrected,stale,score,bucket:wrong>=5?'5+':wrong?String(wrong):n?'0':'new'}};
 }
 function study(items,day,edits=[]){
  const seen=new Set();
  return build(items,day,edits).filter(r=>{
   if(!r.id||seen.has(r.id))return false;
   seen.add(r.id);return true;
  }).map(r=>{
   Object.assign(r,evidence(r.source,day));
   const s=r.stats;
   if(s.wrong||s.unsure){
    let level=1;
    if(!s.corrected){
     if(s.relapse||s.wrong>=3||s.streakDays>=2||s.unsure>=3)level=3;
     else if(s.wrong||s.unsure>=2||s.stale)level=2;
    }
    r.level=level;
    r.reason=s.corrected?'교정 확인':s.relapse?'재오답':s.stale?'장기 미확인':s.wrong>1?'반복 오답':s.wrong?'오답':'헷갈림';
   }
   return r;
  });
 }
 function recall(bank,day,include=false,to=day){
  const inside=d=>!!d&&d>=day&&d<=to;
  const out=[];
  for(const r of bank){
   if(!text(r.source.statement))continue;
   const logged=r.history.filter(e=>inside(e.date));
   const wrong=logged.some(e=>e.wrong),fresh=inside(r.registered),confused=logged.some(e=>e.unsure);
   if(wrong||fresh||include&&confused)out.push({...r,wrong,fresh,confused});
  }
  return out;
 }
 function morning(items,day,include=false){return recall(study(items,day),day,include)}
 function session(rows,minutes){
  const queues=new Map(),out=[];
  for(const r of [...rows].sort((a,b)=>b.stats.score-a.stats.score)){
   if(!queues.has(r.subject))queues.set(r.subject,[]);
   queues.get(r.subject).push(r);
  }
  let left=minutes*300;
  for(let i=0;queues.size;i++)for(const [name,q] of queues){
   const r=q[i];
   if(!r){queues.delete(name);continue}
   const n=cost(r,'full');
   if(minutes&&out.length&&n>left)continue;
   out.push(r);left-=n;
  }
  return out;
 }
 function range(bank,from,to){
  const inside=d=>!!d&&d>=from&&d<=to;
  return bank.filter(r=>inside(r.registered)||r.history.some(e=>inside(e.date)));
 }
 function analysis(rows,detailed=false){
  const links=new Map(),related=[];
  for(const g of group(rows))if(g.rows.length>1){
   const ids=g.rows.map(r=>r.id);
   const index=related.push(ids)-1;
   for(const id of ids)links.set(id,index);
  }
  const items=rows.map(r=>{
   const m=r.source;
   const item={id:r.id,subject:r.subject,period:r.period,topic:r.topic,answer:r.answer,registered:r.registered,
    concept:r.concept,selected:r.star,pinned:r.pin,stats:r.stats,history:detailed?r.history:r.history.slice(-5),relatedGroup:links.get(r.id)};
   for(const k of ['statement','explanation','trap','memo','why','source','book','page','correction','exception'])
    if(['number','string'].includes(typeof m[k]))item[k]=m[k];
   if(r.edit){item.summary=r.edit.summary;item.cue=r.edit.cue}
   return item;
  });
  const clean=v=>typeof v==='string'?v.replace(/[\w.+-]+@[\w.-]+\.\w+|(?:\+82[- ]?|0)1\d[- ]?\d{3,4}[- ]?\d{4}|\d{6}-[1-4]\d{6}|(?:bearer\s+|(?:password|token|api[_-]?key|secret|authorization|비밀번호)\s*[:=]\s*)[^\s]+|(?:sk-|sb_secret_)[\w-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+/gi,'[삭제]'):v;
  return JSON.parse(JSON.stringify({format:'cpa-study-analysis-v1',detailed,related,items},(_,v)=>clean(v)));
 }
 return {subjects,periods,morning,study,recall,session,range,analysis,build,select,cost,group,edit,exportBook,parse};
});
