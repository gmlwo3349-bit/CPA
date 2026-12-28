// A separate local edition. No writes to the tracker, review scheduler or sync payload.
(()=>{
 'use strict';
 const F=window.CPAFinalNote,$=id=>document.getElementById('fn'+id);
 if(!F||!$('Book')||!$('Open'))return;
 const book=$('Book'),editor=$('Editor'),key='CPA_FINAL_BOOK_V1';
 // Review hotkeys on document must never reach the practice panel behind either modal.
 for(const dialog of [book,editor])dialog.addEventListener('keydown',e=>e.stopPropagation());
 const labels={full:'단권화 교재',eve:'전날 압축',quick:'시험 직전'};
 let bank=[],edits=[],revision=null,mode='full',rows=[],editing,trigger,blocked=false;
 function node(tag,value,cls){
  const el=document.createElement(tag);
  if(value!=null)el.textContent=String(value);
  if(cls)el.className=cls;
  return el;
 }
 function button(title,cls,action){
  const el=node('button',title,cls);el.type='button';el.addEventListener('click',action);return el;
 }
 function status(t){$('Status').textContent=t}
 function build(){return F.build(state.mistakes||[],isoToday(),edits)}
 // Compare and replace inside one transaction, away from the study payload's localStorage quota.
 function edition(data){
  const expected=revision;
  return new Promise((resolve,reject)=>{
   const failed=()=>reject(Error('기기 저장 공간 또는 권한을 확인하세요. 변경을 저장하지 못했습니다.'));
   const request=indexedDB.open(key,1);
   request.onupgradeneeded=()=>request.result.createObjectStore('books');
   request.onerror=request.onblocked=failed;
   request.onsuccess=()=>{
    const db=request.result;
    try{
     const tx=db.transaction('books',data?'readwrite':'readonly'),store=tx.objectStore('books');
     const get=store.get('edition');
     let value;
     tx.onabort=failed;
     tx.oncomplete=()=>resolve(value);
     get.onsuccess=()=>{
      value=get.result??{revision:0,edits:[]};
      if(!data)return;
      if(value.revision!==expected){
       reject(Error('다른 창에서 교재가 바뀌었습니다. 서재를 다시 열어 주세요.'));tx.abort();return;
      }
      value={revision:expected+1,edits:data};
      try{store.put(value,'edition')}catch{tx.abort()}
     };
    }catch{failed()}finally{db.close()}
   };
  });
 }
 async function load(){
  blocked=false;
  try{
   const saved=await edition();
   revision=saved.revision;edits=saved.edits;
   if(!Number.isSafeInteger(revision))throw Error();
   if(!Array.isArray(edits)||edits.some(e=>!e||typeof e.id!=='string'||typeof e.basis!=='string'||
    ['concept','summary','cue'].some(k=>typeof e[k]!=='string')||typeof e.pin!=='boolean'))throw Error();
  }catch{edits=[];blocked=true}
  bank=build();
 }
 async function save(changes){
  if(blocked)throw Error('교재 저장소를 읽지 못했습니다. 원본은 유지됩니다.');
  const current=new Map(build().map(r=>[r.id,r]));
  const next=new Map(edits.map(e=>[e.id,e]));
  for(const e of changes){
   const now=current.get(e.id);
   if(!now?.editable||now.basis!==e.basis)throw Error('원문이 바뀌었습니다. 서재를 다시 열어 주세요.');
   if(e.pin||e.summary||e.cue||e.concept)next.set(e.id,e);
   else next.delete(e.id);
  }
  const saved=await edition([...next.values()]);
  revision=saved.revision;edits=saved.edits;bank=build();
 }
 let dayRows=[],morningDay='',rollover;
 function revealLabel(){
  const box=$('MorningList');
  const expanded=box.childElementCount>0&&!box.querySelector('details:not([open])');
  $('MorningReveal').textContent=expanded?'모두 접기':'모두 펼치기';
 }
 function showMorning(){
  const subject=$('MorningSubject').value,scope=$('MorningScope').value,list=$('MorningList');
  const selected=dayRows.filter(r=>!subject||r.subject===subject);
  const wrong=selected.filter(r=>r.wrong).length,fresh=selected.filter(r=>r.fresh).length;
  const shown=selected.filter(r=>scope==='all'||(scope==='new'?r.fresh:r.wrong));
  const opts=$('MorningScope').options;
  opts[0].text='전체 '+selected.length;opts[1].text='어제 오답 '+wrong;opts[2].text='신규 등록 '+fresh;
  $('MorningCount').textContent=shown.length+'문항'+(scope==='all'&&wrong+fresh>shown.length?' · 중복 '+(wrong+fresh-shown.length)+'개 통합':'');
  $('MorningReveal').hidden=!shown.length;
  list.replaceChildren();
  if(!shown.length){
   list.append(node('p',dayRows.length?'현재 조건에 해당하는 지문이 없습니다.':'어제 틀리거나 새로 등록한 지문이 없습니다.'));
   return;
  }
  const frag=document.createDocumentFragment();
  for(const r of shown){
   const m=r.source,card=node('details'),front=node('summary');
   const tag=r.wrong&&r.fresh?'오답 · 신규':r.wrong?'오답':'신규';
   const topic=[r.subject,m.subsubject,m.chapter].filter(Boolean);
   front.append(node('span',[...new Set(topic)].join(' › ')+'  /  '+tag,'fn-meta'),node('span',m.statement,'fn-prompt'));
   const answer=node('div',null,'fn-source');
   answer.append(node('div','정답 '+(v73AnswerOf(m)||m.correctAnswer||'미설정'),'fn-summary'),
    node('div',m.explanation||'등록된 해설 없음'));
   if(m.trap)answer.append(node('div','함정 · '+m.trap,'fn-trap'));
   if(m.why)answer.append(node('div','틀린 이유 · '+m.why));
   if(m.memo)answer.append(node('div','메모 · '+m.memo));
   card.append(front,answer);frag.append(card);
  }
  list.append(frag);window.cpaV122RenderMath?.(list);revealLabel();
 }
 function startMorning(){
  clearTimeout(rollover);
  morningDay=isoToday();
  const day=addDaysISO(morningDay,-1);
  dayRows=F.morning(state.mistakes||[],day);
  $('Shelf').hidden=$('Reader').hidden=$('Print').hidden=true;
  $('Morning').hidden=$('Back').hidden=false;
  $('MorningTitle').textContent='하루 시작  ·  '+day;
  $('MorningSubject').replaceChildren(new Option('전체 과목',''));
  for(const name of new Set(dayRows.map(r=>r.subject)))$('MorningSubject').add(new Option(name,name));
  $('MorningScope').value='all';showMorning();
  if(!book.open)book.showModal();
  book.scrollTop=0;
  const midnight=new Date();midnight.setHours(24,0,0,0);
  rollover=setTimeout(()=>{if(book.open&&!$('Morning').hidden)startMorning()},Math.max(100,midnight-Date.now()+100));
 }
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&book.open&&!$('Morning').hidden&&morningDay!==isoToday())startMorning();
 });
 $('MorningSubject').onchange=$('MorningScope').onchange=showMorning;
 $('MorningList').addEventListener('toggle',revealLabel,true);
 $('MorningReveal').onclick=()=>{
  const list=$('MorningList'),expand=!!list.querySelector('details:not([open])');
  for(const card of list.children)card.open=expand;
  revealLabel();
 };
 $('MorningOpen').onclick=startMorning;$('MorningOpen').hidden=false;
 async function shelf(){
  $('Open').disabled=true;$('Back').disabled=true;
  try{await load()}finally{$('Open').disabled=false;$('Back').disabled=false}
  mode='full';$('Scope').value='book';$('Limit').value='0';$('Search').value='';
  $('Tools').open=false;$('Reader').hidden=$('Back').hidden=$('Print').hidden=true;
  $('Morning').hidden=true;clearTimeout(rollover);$('Shelf').hidden=false;book.scrollTop=0;
  const root=$('Shelf'),select=$('Subject');
  const names=[...new Set([...F.subjects,...bank.map(r=>r.subject)])];
  select.replaceChildren(new Option('전체 과목','all'));
  root.replaceChildren(node('h3','과목별 서재'),node('p','과목을 선택해 단권화 교재를 열거나, 교시별로 모아보세요.'));
  const morningLink=button('하루 시작  ·  어제 오답과 신규 등록  ›','',startMorning);
  morningLink.id='fnMorningShelf';root.append(morningLink);
  if(blocked)root.append(node('p','저장된 교재를 읽지 못해 오답 원문만 표시합니다.','fn-warn'));
  if(bank.some(r=>r.stale))root.append(node('p','원문이 바뀐 항목에는 기존 요약과 고정을 적용하지 않았습니다.','fn-warn'));
  const selected=F.select(bank,{});
  for(const p of [1,2,3,0]){
   const entries=names.filter((name,i)=>(F.periods[i]||(name==='회계학'?3:0))===p);
   if(!entries.length)continue;
   const head=node('div',null,'fn-period'),grid=node('div',null,'fn-grid');
   head.append(node('h4',p?p+'교시':'그 외 과목'));
   if(p){
    select.add(new Option(p+'교시 전체','p'+p));
    head.append(button('교시 전체 보기 ›','',()=>read('p'+p)));
   }
   for(const name of entries){
    const id='s'+names.indexOf(name);
    select.add(new Option(name,id));
    const a=selected.filter(r=>r.subject===name),pins=a.filter(r=>r.pin).length;
    const btn=button('','fn-subject',()=>read(id));btn.dataset.subject=name;
    btn.append(node('span',name),node('small','교재 '+a.length+' · 고정 '+pins));
    grid.append(btn);
   }
   root.append(head,grid);
  }
  root.append(button('전체 과목 모아보기','fn-all',()=>read('all')),
   node('p','기존 FINAL NOTE 선택을 유지합니다. 교재를 읽어도 복습 횟수와 일정은 그대로입니다.'));
 }
 function read(id){
  $('Shelf').hidden=true;$('Reader').hidden=$('Back').hidden=$('Print').hidden=false;
  $('Subject').value=id;book.scrollTop=0;status('');render();
 }
 function options(){
  const s=$('Subject');
  return {mode,subject:s.value.startsWith('s')?s.selectedOptions[0].text:'',
   period:s.value.startsWith('p')?Number(s.value.slice(1)):0,
   scope:$('Scope').value,minutes:Number($('Limit').value),query:$('Search').value};
 }
 function original(r){
  const m=r.source,box=node('div',null,'fn-source');
  box.append(node('div',m.statement||'지문 미등록'),node('div','정답 '+r.answer+' · '+(m.explanation||'해설 미등록'),'fn-ground'));
  if(m.why)box.append(node('div','틀린 이유 · '+m.why));
  if(m.memo)box.append(node('div','메모 · '+m.memo));
  return box;
 }
 function entry(r,compare,printing){
  const el=node('div',null,'fn-row'),m=r.source;
  if(mode!=='quick'){
   const meta=node('div',null,'fn-meta');
   const tags=[r.pin?'직전 고정':'',r.star?'직접 선택':'',r.stale?'원문 변경':'',r.reason];
   meta.append(node('span',tags.filter(Boolean).join(' · ')));
   if(mode==='full')meta.append(node('span','정규 '+r.count+'회  /  오답 '+r.wrong+'  /  헷갈림 '+r.unsure));
   el.append(meta);
  }
  if(mode==='full'){
   el.append(original(r));
   if(r.edit?.summary)el.append(node('div','핵심 · '+r.summary,'fn-summary'));
  }else{
   if(compare||r.summary==='근거 미등록 · 원문 확인')el.append(node('div',r.answer+'  ·  '+(m.statement||'지문 미등록'),'fn-ground'));
   const summary=mode==='quick'?r.cue:r.summary;
   if(!compare&&summary===String(m.explanation||'').trim()&&m.statement&&
      (summary.length<18||/^(맞|틀|그렇|위 |해당|옳)/.test(summary)))el.append(node('div',r.answer+'  ·  '+m.statement,'fn-ground'));
   el.append(node('div',summary,'fn-summary'));
  }
  if(m.trap&&mode!=='quick')el.append(node('div','함정 · '+m.trap,'fn-trap'));
  if(!printing){
   const tools=node('div',null,'fn-actions');
   if(mode!=='full'){
    const detail=node('details');detail.append(node('summary','원문 · 근거'));
    detail.ontoggle=()=>{
     if(detail.open&&detail.children.length===1){detail.append(original(r));window.cpaV122RenderMath?.(detail)}
    };
    tools.append(detail);
   }
   const change=button(r.pin?'고정됨 · 편집':'편집 · 고정','fn-edit',()=>edit(r,change));
   change.disabled=blocked||!r.editable;
   if(!r.editable)change.textContent='문항 ID 확인 필요';
   tools.append(change);el.append(tools);
  }
  return el;
 }
 function pages(target,items,printing=false){
  const groups=F.group(items);
  let subject='',topic='',chapter;
  for(const g of groups){
   const r=g.rows[0];
   if(subject!==r.subject){
    subject=r.subject;topic='';
    chapter=node('div',null,'fn-chapter');
    chapter.append(node('h3',(r.period?r.period+'교시  /  ':'')+subject));target.append(chapter);
   }
   if(topic!==r.topic){topic=r.topic;chapter.append(node('h4',topic))}
   const card=node('article');
   if(r.concept)card.append(node('h5',r.concept));
   if(g.rows.length>1)card.append(node('div',g.conflict?'정답이 다른 지문 · 원문 대조':'관련 지문 '+g.rows.length+'개 비교','fn-warn'));
   for(const x of g.rows)card.append(entry(x,g.rows.length>1,printing));
   chapter.append(card);
  }
  window.cpaV122RenderMath?.(target);
 }
 function render(max=60){
  const opts=options(),list=$('List');
  for(const b of $('Modes').children)b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
  rows=F.select(bank,opts);
  const mins=Math.ceil(rows.reduce((n,r)=>n+F.cost(r,mode),0)/300);
  const total=opts.minutes?F.select(bank,{...opts,minutes:0}).length:rows.length;
  $('Count').textContent=(total>rows.length?total+'개 중 ':'')+rows.length+'개 · 약 '+mins+'분'+
   (opts.minutes&&mins>opts.minutes?' · 설정 시간 초과':'')+(max<rows.length?' · '+max+'개 표시':'');
  $('Print').disabled=$('Export').disabled=!rows.length;
  $('Import').disabled=blocked;
  list.replaceChildren();
  if(!rows.length){
   list.append(node('p','현재 조건에 맞는 지문이 없습니다.'));
   if(opts.scope!=='all'||opts.query)list.append(button('이 범위의 모든 오답 보기','',()=>{
    $('Search').value='';$('Scope').value='all';render();
   }));
   return;
  }
  pages(list,rows.slice(0,max));
  if(max<rows.length)list.append(button('다음 지문 더 보기','fn-all',()=>render(max+60)));
 }
 function edit(r,btn){
  editing=r;trigger=btn;
  $('Original').replaceChildren(original(r));
  if(r.source.trap)$('Original').append(node('div','함정 · '+r.source.trap));
  window.cpaV122RenderMath?.($('Original'));
  $('Summary').placeholder='기본값 · '+r.summary.slice(0,70)+(r.summary.length>70?'…':'');
  $('Cue').placeholder='비우면 직전 표시 문구 또는 전날 핵심 사용';
  $('Concept').value=r.concept;$('Summary').value=r.edit?.summary||'';$('Cue').value=r.edit?.cue||'';
  $('Pin').checked=r.pin;$('EditStatus').textContent='';editor.showModal();editor.scrollTop=0;
 }
 $('Save').onclick=async()=>{
  $('Save').disabled=$('Cancel').disabled=true;
  try{
   const index=[...$('List').querySelectorAll('.fn-edit')].indexOf(trigger);
   await save([F.edit(editing,{concept:$('Concept').value,summary:$('Summary').value,cue:$('Cue').value,pin:$('Pin').checked})]);
   editor.close();render(Math.max(60,Math.ceil((index+1)/60)*60));status('이 기기에 저장했습니다.');
   $('List').querySelectorAll('.fn-edit')[index]?.focus({preventScroll:true});
  }catch(e){$('EditStatus').textContent=e.message}
  finally{$('Save').disabled=$('Cancel').disabled=false}
 };
 $('Cancel').onclick=()=>editor.close();
 $('Open').onclick=async()=>{await shelf();book.showModal()};
 editor.oncancel=e=>{if($('Save').disabled)e.preventDefault()};
 $('Open').hidden=false;
 $('Tools').querySelector('summary').after(node('p','해설의 [핵심]부터 뒤에 이어지는 예외까지 전날용으로 표시하고, [직전] 줄은 직전용으로 사용합니다. 별도 표시가 없으면 해설을 유지합니다. 직접 편집한 문구가 우선입니다.'));
 $('Back').onclick=shelf;$('Close').onclick=()=>book.close();
 for(const btn of $('Modes').children)btn.onclick=()=>{mode=btn.dataset.mode;status('');render()};
 for(const name of ['Subject','Limit','Scope'])$(name).onchange=()=>{status('');render()};
 let timer;
 $('Search').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{status('');render()},180)};
 $('Export').onclick=()=>{
  try{
   const file=F.exportBook(rows);
   file.guide='basis 순서 = 과목, 단원, 지문, 정답, 해설, 함정, 이유, 메모. id 및 basis 원형 유지. concept(논점 100자), summary(핵심 2000자), cue(직전 500자), pin(고정 여부)만 편집.';
   const blob=new Blob([JSON.stringify(file,null,2)],{type:'application/json;charset=utf-8'});
   const a=node('a');a.href=URL.createObjectURL(blob);a.download='FINAL_NOTE_'+$('Subject').selectedOptions[0].text+'_'+labels[mode]+'_'+isoToday()+'.json';
   book.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }catch(e){status(e.message)}
 };
 $('Import').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
   if(file.size>20*1024*1024)throw Error('20 MB 이하의 교재 JSON을 선택하세요.');
   const changes=F.parse(JSON.parse(await file.text()),bank);
   const old=new Map(edits.map(x=>[x.id,x]));
   const replaced=changes.filter(x=>old.has(x.id)).length;
   if(!book.open||!confirm('파일 전체 '+changes.length+'개를 적용할까요? 기존 교재 편집 '+replaced+'개를 교체합니다. 오답 원문과 복습 기록은 유지됩니다.'))return;
   await save(changes);render();status(changes.length+'개를 가져왔습니다.');
  }catch(err){status(err instanceof SyntaxError?'교재 JSON을 읽을 수 없습니다.':err.message)}
 };
 function cleanup(){ $('Paper')?.remove();document.body.classList.remove('fn-printing') }
 $('Print').onclick=()=>{
  cleanup();
  const paper=node('div');paper.id='fnPaper';
  paper.append(node('h2','FINAL NOTE  /  '+labels[mode]),node('p',$('Subject').selectedOptions[0].text+' · '+rows.length+'개 · '+isoToday()));
  pages(paper,rows,true);
  document.body.append(paper);document.body.classList.add('fn-printing');
  window.print();
 };
 window.addEventListener('afterprint',cleanup);
 book.onclose=()=>{clearTimeout(rollover);dayRows=[];$('MorningList').replaceChildren();cleanup();clearTimeout(timer);$('List').replaceChildren();$('Original').replaceChildren();bank=[];rows=[];edits=[]};
})();
