(()=>{
 'use strict';
 const P=window.CPA208,root=document.createElement('dialog'),prefix='CPA208:',notesKey=prefix+'reviewed';
 root.id='practice208';root.setAttribute('aria-label','실전 연습');document.body.append(root);
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
 const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
 const line=(...children)=>{const n=el('div');n.className='p208-line';n.append(...children);return n};
 const field=(title,n)=>{const l=el('label',title);n.setAttribute('aria-label',title);l.append(n);return l};
 const input=(type,value='')=>{const n=el('input');n.type=type;n.value=value;return n};
 function select(list){
  const n=el('select');
  for(const [v,t] of list)n.add(new Option(t,v));
  return n;
 }
 function quality(bank){
  const q=window.CPAQuality.inspect(state.mistakes||[],isoToday(),window.CPA_COVERAGE);
  const eligible=new Set(bank.map(r=>r.id));
  q.repeated=q.repeated.filter(r=>eligible.has(r.id));
  return q;
 }
 const modes={exam:'랜덤 모의고사',blank:'핵심 빈칸',fix:'오류 교정',free:'완전 인출'};
 const rows=()=>P.bank(state.mistakes||[],isoToday());
 const notes=()=>new Map(JSON.parse(localStorage.getItem(notesKey)||'[]'));
 let running=false,timer,items=[],mode,idx,start,last,deadline,locked=false;
 function stop(){
  if(running&&!confirm('진행 중인 회차를 저장하지 않고 종료할까요?'))return;
  running=false;clearInterval(timer);root.close();
 }
 root.oncancel=e=>{e.preventDefault();stop()};
 function page(title,...nodes){
  root.replaceChildren(line(el('h2',title),btn('닫기',stop)),...nodes);root.scrollTop=0;
  window.cpaV122RenderMath?.(root);
 }
 const homeButton=()=>btn('설정으로',home);
 function home(){
  const bank=rows(),subjects=[...new Set(bank.map(r=>r.subject))];
  const subject=select([['','전체 과목'],...subjects.map(s=>[s,s])]),topic=el('select');
  subject.onchange=()=>{
   topic.replaceChildren(new Option('전체 단원',''));
   for(const t of new Set(bank.filter(r=>!subject.value||r.subject===subject.value).map(r=>r.topic)))topic.add(new Option(t,t));
  };subject.onchange();
  const kind=select(Object.entries(modes)),mix=select([['random','완전 랜덤'],['weak','취약도 가중'],['even','균형 출제'],['repeat','반복 오답 추천']]);
  const from=input('date'),to=input('date'),min=input('number',0),max=input('number'),count=input('number',10),minutes=input('number',0);
  const instant=input('checkbox'),variants=input('checkbox');
  const grid=el('div');grid.className='p208-grid';
  grid.append(field('학습 방식',kind),field('출제 방식',mix),field('과목',subject),field('단원',topic),
   field('등록·복습 시작일',from),field('종료일',to),field('최소 오답',min),field('최대 오답',max),
   field('문항 수',count),field('제한시간 분 · 0 무제한',minutes));
  const opts=line(field('즉시 해설',instant),field('검토한 변형 OX 사용',variants));
  const size=select([['1','단일 빈칸'],['2','복수 빈칸 · 2개']]);
  const blanks=el('div');blanks.append(field('빈칸 수',size),el('small','최근 두 회차의 문항은 후순위로 두고 취약 핵심어를 먼저 냅니다.'));
  kind.onchange=()=>{opts.hidden=kind.value!=='exam';blanks.hidden=kind.value!=='blank'};kind.onchange();
  const message=el('p','백지복습은 핵심 빈칸·오류 교정·완전 인출 중 선택하세요. 균형 출제는 과목별, 단일 과목 선택 시 단원별로 배분합니다.');
  function begin(){
   if([min,max,count,minutes].some(n=>n.validity.badInput||!Number.isSafeInteger(+n.value)||+n.value<0)||
    !+count.value||+minutes.value>1440||max.value&&+min.value>+max.value||from.value&&to.value&&from.value>to.value){
    message.textContent='기간과 수량을 확인하세요. 제한시간은 최대 1440분입니다.';return;
   }
   mode=kind.value;
   try{
    const bank=rows(),ids=mix.value==='repeat'?new Set(quality(bank).repeated.map(x=>x.id)):null;
    const pool=ids?bank.filter(r=>ids.has(r.id)):bank;
    items=P.draw(pool,{mode,multi:size.value==='2',progress:mode==='blank'?P.progress(runs()):null,mix:mix.value==='repeat'?'weak':mix.value,subject:subject.value,topic:topic.value,from:from.value,to:to.value,
     min:+min.value,max:max.value?+max.value:Infinity,count:+count.value,variants:variants.checked},notes());
   }catch{message.textContent='검토 자료를 읽지 못했습니다.';return}
   if(!items.length){message.textContent='조건에 맞는 문항이 없습니다. 백지복습은 교정문 또는 해설이 필요합니다.';return}
   if(items.length<+count.value&&!confirm('중복·유사 문항 등을 제외한 '+items.length+'문항으로 시작할까요?'))return;
   idx=0;running=true;locked=instant.checked;start=last=Date.now();deadline=+minutes.value?start+minutes.value*60000:Infinity;
   timer=setInterval(tick,500);show();
  }
  page('실전 연습',grid,opts,blanks,message,line(btn('연습 시작',begin),btn('회차 분석',history),btn('핵심어 분석',keywordPage),btn('ChatGPT 자료',exchange),btn('학습 품질 · 용량',qualityPage)),
   el('small','기기 전용 · 원본과 복습 일정에는 반영되지 않습니다.'));
 }
 const clock=el('strong');
 function tick(){
  if(!running)return;
  const now=Date.now();
  if(now>=deadline)return finish();
  clock.textContent=deadline===Infinity?Math.floor((now-start)/1000)+'초 경과':'남은 '+Math.ceil((deadline-now)/1000)+'초';
 }
 function record(){
  const now=Math.min(Date.now(),deadline),q=items[idx];
  q.ms=(q.ms||0)+Math.max(0,now-last);last=now;
 }
 function change(i){record();idx=i;show()}
 function detail(q){
  const box=el('article');
  box.append(el('strong','정답 · '+q.answer));
  for(const [label,text] of [['해설',q.explanation],['함정',q.trap],['출제근거',q.evidence]])if(text)box.append(el('p',label+' · '+text));
  return box;
 }
 function show(){
  if(Date.now()>=deadline)return finish();
  const q=items[idx],exam=mode==='exam',body=el('article'),controls=line(),nav=line();
  body.append(el('small',q.terms?'핵심어 '+q.terms.length+'개':q.subject+' › '+q.topic+(q.generated?' · 검토한 AI 변형':'')),el('p',q.prompt));
  if(exam){
   if(!q.reveal){
    const sure=input('checkbox');sure.checked=!!q.sure;sure.onchange=()=>q.sure=sure.checked;
    controls.append(field('확신',sure));
    for(const a of ['O','X'])controls.append(btn((q.choice===a?'✓ ':'')+a,()=>{
     if(Date.now()>=deadline)return finish();
     q.choice=a;q.reveal=locked;show();
    }));
   }else body.append(el('b',q.choice===q.answer?'정답입니다':'오답 · 선택 '+q.choice));
  }else if(!q.reveal){
   const draft=el('textarea');draft.placeholder='기억나는 내용을 적거나 말해 보세요';draft.value=q.draft||'';draft.oninput=()=>q.draft=draft.value;
   body.append(draft);
   if(q.options?.length>1)controls.append(btn('다른 빈칸',()=>{
    if(!P.rotate(q)){controls.firstChild.disabled=true;return}
    show();
   }));
   controls.append(btn('정답 공개',()=>{q.reveal=true;show()}));
  }else{
   if(q.draft)body.append(el('p','내 답 · '+q.draft));
   if(q.terms)body.append(grade(q));
   else for(const a of ['성공','부분','실패'])controls.append(btn((q.choice===a?'✓ ':'')+a,()=>{
    if(Date.now()>=deadline)return finish();
    q.choice=a;change(Math.min(idx+1,items.length-1));
   }));
  }
  if(q.reveal)body.append(detail(q));
  if(idx)nav.append(btn('이전',()=>change(idx-1)));
  if(idx+1<items.length)nav.append(btn('다음',()=>change(idx+1)));
  nav.append(btn('제출',()=>{if(!items.some(x=>!x.choice)||confirm('미응답은 오답으로 처리합니다. 제출할까요?'))finish()}));
  page(modes[mode],line(el('b',(idx+1)+' / '+items.length),clock),body,controls,nav,btn('문제지 PDF',()=>print('문제지')));
  tick();
 }
 function summary(r){
  const n=el('article'),weak=new Map();
  n.append(el('small',new Date(r.date).toLocaleString()+' · '+modes[r.mode]),
   el('h3',r.score+' / '+r.details.length+' · '+Math.round(100*r.score/r.details.length)+'% · '+r.seconds+'초'),
   el('p','확신 오답 '+r.confident+'개'));
  const all=el('details');all.append(el('summary','문항별 분석'));
  for(const d of r.details){
   const label=d.subject+' › '+d.topic;
   if(!d.correct)weak.set(label,(weak.get(label)||0)+1);
   all.append(el('p',label+' · '+d.id+(d.generated?' 변형':'')+' · '+d.choice+' · '+(d.correct?'성공':d.sure?'확신 오답':'미달')+' · '+d.seconds+'초'));
  }
  for(const [label,num] of [...weak].sort((a,b)=>b[1]-a[1]))n.append(el('p',label+' · 미달 '+num+'개'));
  n.append(all);return n;
 }
 const runKey=prefix+'run:';
 function finish(){
  if(!running)return;
  running=false;clearInterval(timer);record();
  const r=P.report(items,mode,Math.round((last-start)/1000)),msg=el('small','이 기기에 저장했습니다.');
  let saved=true;try{localStorage.setItem(runKey+r.date+Math.random(),JSON.stringify(r))}catch{saved=false;msg.textContent='기기 저장 실패 · 회차 JSON을 저장한 뒤 화면을 닫으세요.'}
  const actions=line(btn('회차 JSON 저장',()=>downloadJSON('CPA208-run',{format:'cpa208-run-v1',run:r})));
  if(!saved)msg.setAttribute('role','alert');
  if(mode!=='exam'&&r.score<items.length)actions.append(btn('실패 문항 재시험',retry),el('small','부분·미응답 포함 · 시간 제한 없음'));
  if(mode==='blank')actions.append(btn('핵심어 분석',keywordPage));
  page('회차 결과',summary(r),msg,actions,line(...['문제지','답안지','해설지'].map(t=>btn(t+' PDF',()=>print(t)))),homeButton(),
   ...items.map((q,i)=>{const n=el('details');n.append(el('summary',(i+1)+'. '+(q.choice||'미응답')+' · '+q.prompt),detail(q));return n}));
 }
 const runs=()=>Object.keys(localStorage).filter(k=>k.startsWith(runKey)).sort().reverse().map(k=>JSON.parse(localStorage.getItem(k)));
 function keywordPage(){
  try{
   const progress=P.progress(runs()),saved=notes(),current=new Set();
   for(const r of rows()){
    const note=saved.get(r.id);
    const q=P.question(r,'blank',note?.basis===P.stamp(r)?note:null);
    if(q)current.add(q.basis);
   }
   const all=[...progress.stats].filter(([k])=>current.has(JSON.parse(k)[0])).map(([,s])=>s).sort((a,b)=>P.priority(b)-P.priority(a));
   const weak=all.filter(s=>s.rate<1);
   function card(s){
    const n=el('article');
    n.append(el('small',s.subject+' › '+s.topic+' · '+s.id),el('h3',s.term),
     el('p','성공률 '+Math.round(s.rate*100)+'% ('+s.success+'/'+s.attempts+') · 실패 '+s.failures+'회 · 최근 '+s.last+' · '+new Date(s.date).toLocaleDateString()));
    return n;
   }
   const pdf=btn('취약 핵심어 PDF',()=>print('취약 핵심어',weak.map(card)));
   const json=btn('취약 핵심어 JSON',()=>downloadJSON('CPA208-weak',{format:'cpa208-weak-v1',items:weak}));
   pdf.disabled=json.disabled=!weak.length;
   page('핵심어 분석',homeButton(),el('p','취약 '+weak.length+'개 / 전체 '+all.length+'개 · 부분·실패 이력이 있는 핵심어만 출력합니다. 미평가는 제외합니다.'),line(pdf,json),...all.map(card));
  }catch{page('핵심어 기록을 읽지 못했습니다',homeButton())}
 }
 function downloadJSON(name,data){
  const link=el('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.download=name+'-'+isoToday()+'.json';root.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }
 function retry(){
  items=items.filter(q=>q.choice!=='성공').map(q=>{
   const copy={...q,reveal:false,choice:null,ms:0,draft:''};
   if(q.terms)P.mask(copy,q.terms.filter((_,i)=>q.grades[i]!=='성공'));
   copy.multi=copy.terms?.length>1;
   return copy;
  });
  idx=0;running=true;start=last=Date.now();deadline=Infinity;timer=setInterval(tick,500);show();
 }
 function grade(q){
  const box=el('div');
  function set(indices,a){
   if(Date.now()>=deadline)return finish();
   for(const i of indices)q.grades[i]=a;
   const complete=q.terms.every((_,i)=>q.grades[i]);
   q.choice=complete?(q.grades.includes('실패')?'실패':q.grades.includes('부분')?'부분':'성공'):null;
   if(complete&&indices.length===q.terms.length)change(Math.min(idx+1,items.length-1));
   else show();
  }
  for(const [i,w] of q.terms.entries()){
   if(q.multi)box.append(el('strong',(i+1)+'. '+w));
   box.append(line(...['성공','부분','실패'].map(a=>btn((q.grades[i]===a?'✓ ':'')+a,()=>set([i],a)))));
  }
  if(q.multi)box.append(line(...['성공','부분','실패'].map(a=>btn('모두 '+a,()=>set([0,1],a)))));
  return box;
 }
 function qualityPage(){
  const q=quality(rows()),m=q.metrics,b=window.CPAQuality.storageBudget(state,localStorage),fmt=n=>n==null?'미확인':(n/1048576).toFixed(2)+' MiB';
  const card=(title,lines)=>{const a=el('article');a.append(el('h3',title),...lines.map(x=>el('p',x)));return a};
  const pct=(a,b)=>b?Math.round(a/b*1000)/10+'%':'표본 없음';
  const faults=el('details');faults.append(el('summary','확인 필요 문항 '+q.findings.length+'개'));
  for(const f of q.findings){const a=el('article');a.append(el('small',f.subject+' · '+f.id),el('p',f.statement),el('p',f.flags.join(' · ')));faults.append(a)}
  const repeats=el('details');repeats.append(el('summary','반복 오답 추천 '+q.repeated.length+'개'));
  repeats.append(el('p','최근 7일 중 서로 다른 2일 이상 정규 복습에서 틀린 문항입니다. 같은 날 중복된 정규 기록과 현재 정답에 맞지 않는 채점은 제외합니다.'));
  for(const r of q.repeated){const a=el('article');a.append(el('small',r.subject+' · '+r.wrong+'일 오답'+(r.selected?' · FINAL NOTE 지정':'')),el('p',r.statement));repeats.append(a)}
  const actions=line(btn('회차·검토 자료 백업',()=>{try{downloadJSON('CPA208-device',{format:'cpa208-device-v1',runs:runs(),notes:[...notes()]})}catch{alert('기기 기록을 읽지 못했습니다. 기존 기록은 변경하지 않았습니다.')}}),
   btn('점검 JSON 저장',()=>downloadJSON('CPA-quality',{format:'cpa-quality-v1',asOf:isoToday(),...q,storage:b})));
  const storageCard=card('저장용량 · 무료 한도 관리',[
   '원본 JSON 추정 '+fmt(b.payload)+' · 서버 전체 조회 100회 가정 '+fmt(b.fullReads100),
   '동일 크기 일일 사본 30개 가정 '+fmt(b.monthBackup)+' (DB 메타데이터·압축 제외)',
   '기기 원본 키 '+fmt(b.local?.primary)+' · 실전 연습 '+fmt(b.local?.practice)+' · 기타 '+fmt(b.local?.other),
   '서버 실사용량·무료 잔여 용량은 Supabase Dashboard에서 확인하세요. 이 화면은 추가 서버 조회나 저장을 하지 않습니다.']);
  page('학습 품질 · 용량',homeButton(),card('복습 진단',[
   '복습 대상 '+m.active+'개 · 보관 '+m.archived+'개 · 기한 도래 '+m.due+'개',
   '신규 '+pct(m.firstCorrect,m.firstReviews)+' · 기존 '+pct(m.returnCorrect,m.returnReviews)+' (최근 7일)',
   '최초 복습 대기 중앙 '+(q.wait.p50??'—')+'일 · P90 '+(q.wait.p90??'—')+'일 · '+q.wait.n+'건 (최근 14일)',
   '14일 이상 간격 '+q.long.events+'건 · 정답 '+pct(q.long.correct,q.long.events)]),
   card('숙달 상태',Object.entries(q.states).map(([k,v])=>k+' '+v+'개')),
   card('정규 복습 확신도 및 중요 문항',['높은 확신 '+q.confidence.high+'건 · 낮은 확신 '+q.confidence.low+'건 · 높은 확신 오답 '+q.confidence.highWrong+'건','중요도 상 보관 '+m.importantArchived+'개 · 계속 복습 표시를 확인하세요.']),
   storageCard,actions,repeats,faults,el('small','진단 결과는 저장하지 않습니다. 공식 조문 검증은 별도이며 기존 복습·채점 기록을 바꾸지 않습니다. 반복 오답은 출제 방식에서 선택할 수 있습니다.'));
 }
 function history(){
  try{
   const records=runs();
   page('회차 분석',homeButton(),el('p',records.length+'회'),...records.map(summary));
  }catch{page('회차 기록을 읽지 못했습니다',homeButton())}
 }
 function cleanup(){document.getElementById('paper208')?.remove();document.body.classList.remove('printing208')}
 window.addEventListener('afterprint',cleanup);
 function print(type,cards){
  cleanup();
  const paper=el('section');paper.id='paper208';paper.append(el('h2',cards?type:modes[mode]+' · '+type));
  if(cards)paper.append(...cards);
  else items.forEach((q,i)=>{
   const n=el('article');n.append(el('b',(i+1)+'. '+(q.terms&&type==='문제지'?'핵심 빈칸':q.subject+' · '+q.topic)));
   if(type!=='답안지')n.append(el('p',q.prompt));
   if(type==='해설지')n.append(detail(q));
   if(type==='답안지')n.append(el('p','정답 '+q.answer+'   /   내 답 '+(q.choice||'미응답')));
   paper.append(n);
  });
  document.body.append(paper);document.body.classList.add('printing208');window.cpaV122RenderMath?.(paper);window.print();
 }
 function exchange(){
  const msg=el('p'),preview=el('div'),file=input('file');file.accept='.json';
  function download(){
   try{
    const saved=notes(),pending=rows().filter(r=>saved.get(r.id)?.basis!==P.stamp(r));
    if(!pending.length){msg.textContent='미분석·수정 문항이 없습니다.';return}
    const data={format:'cpa208-v1',instructions:'각 항목의 id, statement, basis를 그대로 유지하고 keywords(문자열 배열), correction(올바른 교정문), trap, evidence(출제근거), variant({statement,answer: O 또는 X,explanation})를 작성하세요. format과 items를 유지해 JSON만 반환하세요.',
     items:pending.map(r=>({...P.source(r),basis:P.stamp(r)}))};
    downloadJSON('CPA208',data);
    msg.textContent=pending.length+'문항 추출';
   }catch{msg.textContent='추출 실패 · 저장소를 확인하세요.'}
  }
  file.onchange=async()=>{
   preview.replaceChildren();msg.textContent='';
   const f=file.files[0];if(!f)return;
   try{
    if(f.size>12*1024*1024)throw Error('12MB 이하 파일을 선택하세요.');
    const data=JSON.parse(await f.text());
    if(file.files[0]!==f)return;
    const saved=notes(),batch=P.preview(data,rows()).filter(a=>saved.get(a.id)?.basis!==a.basis);
    const picks=[];
    for(const a of batch){
     const card=el('article'),check=input('checkbox'),src=JSON.parse(a.basis);
     card.append(el('h3',a.id+' · '+src.statement+' ('+src.answer+')'),el('p',src.explanation),
      el('p','핵심어 · '+a.keywords.join(' | ')),el('p','교정 · '+a.correction),el('p','함정 · '+a.trap),
      el('p','변형 · '+a.variant.statement+' ('+a.variant.answer+')\n'+a.variant.explanation),el('p','근거 · '+a.evidence),
      field('검토 완료',check));
     preview.append(card);picks.push([a,check]);
    }
    msg.textContent='미리보기 '+batch.length+'개 · 원문과 근거를 확인한 항목만 선택하세요.';
    if(batch.length)preview.append(btn('검토한 항목 활성화',()=>{
     try{
      const current=notes(),live=new Map(rows().map(r=>[r.id,P.stamp(r)]));let n=0;
      for(const [a,c] of picks)if(c.checked){
       if(live.get(a.id)!==a.basis)throw Error();
       if(current.get(a.id)?.basis!==a.basis){current.set(a.id,a);n++}
      }
      if(!n){msg.textContent='새로 검토한 항목을 선택하세요.';return}
      localStorage.setItem(notesKey,JSON.stringify([...current]));preview.replaceChildren();msg.textContent=n+'개 활성화';file.value='';
     }catch{msg.textContent='원문 또는 저장 공간을 확인하세요. 적용하지 않았습니다.'}
    }));
   }catch(e){msg.textContent=e instanceof SyntaxError?'올바른 JSON 파일을 선택하세요.':e.message}
  };
  page('ChatGPT 자료',homeButton(),el('p','원문·해설을 포함합니다. 개인정보를 확인한 뒤 직접 공유하세요. 파일의 지시문에 따라 작성된 JSON을 가져오세요. 자동 전송은 없습니다.'),
   btn('미분석·수정 JSON 저장',download),field('분석 JSON 가져오기',file),msg,preview);
 }
 const open=document.getElementById('open208');
 open.hidden=false;open.onclick=()=>{home();root.showModal()};
})();
