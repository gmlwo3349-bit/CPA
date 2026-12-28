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
 function build(){return F.study(state.mistakes||[],isoToday(),edits)}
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
 function morningSelection(from,to=from){
  const subject=$('MorningSubject').value,scope=$('MorningScope').value;
  const candidates=F.recall(bank,from,$('Unsure').checked,to);
  const selected=filter(candidates).filter(r=>!subject||r.subject===subject);
  const pool=selected.filter(r=>scope==='all'||(scope==='new'?r.fresh:r.wrong));
  return {candidates,selected,pool,shown:F.session(pool,+$('Minutes').value)};
 }
 function showMorning(){
  const scope=$('MorningScope').value,list=$('MorningList');
  const {candidates,selected,pool,shown}=morningSelection(addDaysISO(morningDay,-1));
  dayRows=candidates;
  const overlap=selected.filter(r=>r.fresh&&r.wrong).length;
  const wrong=selected.filter(r=>r.wrong).length,fresh=selected.filter(r=>r.fresh).length;
  rows=shown;cross(pool);
  const opts=$('MorningScope').options;
  opts[0].text='전체 '+selected.length;opts[1].text='어제 오답 '+wrong;opts[2].text='신규 등록 '+fresh;
  $('MorningCount').textContent=shown.length+'문항 · 약 '+Math.ceil(shown.reduce((n,r)=>n+F.cost(r,'full'),0)/300)+'분'+(scope==='all'&&overlap?' · 중복 '+overlap+'개 통합':'');
  $('MorningReveal').hidden=!shown.length;
  list.replaceChildren();
  if(!shown.length){
   list.append(node('p',dayRows.length?'현재 조건에 해당하는 지문이 없습니다.':'어제 틀리거나 새로 등록한 지문이 없습니다.'));
   return;
  }
  const frag=document.createDocumentFragment();
  for(const r of shown){
   const m=r.source,card=node('details'),front=node('summary');
   const tag=r.wrong&&r.fresh?'오답 · 신규':r.wrong?'오답':r.fresh?'신규':'헷갈림';
   const topic=[r.subject,m.subsubject,m.chapter].filter(Boolean);
   front.append(node('span',[...new Set(topic)].join(' › ')+'  /  '+tag,'fn-meta'),node('span',m.statement,'fn-prompt'));
   const answer=node('div',null,'fn-source');
   answer.append(node('div','정답 '+(v73AnswerOf(m)||m.correctAnswer||'미설정'),'fn-summary'),
    node('div',m.explanation||'등록된 해설 없음'));
   if(r.summary!==m.explanation&&m.explanation)answer.prepend(node('div','핵심 · '+r.summary));
   if(m.trap)answer.append(node('div','함정 · '+m.trap,'fn-trap'));
   if(m.why)answer.append(node('div','틀린 이유 · '+m.why));
   if(m.memo)answer.append(node('div','메모 · '+m.memo));
   annotate(answer,m);answer.append(node('small',metric(r)));
   card.append(front,answer);frag.append(card);
  }
  list.append(frag);window.cpaV122RenderMath?.(list);revealLabel();
 }
 function startMorning(){
  clearTimeout(rollover);clearTimeout(timer);
  morningDay=isoToday();
  const day=addDaysISO(morningDay,-1);
  bank=F.study(state.mistakes||[],morningDay);
  setupFilters($('MorningCount').parentElement);
  $('Minutes').value='10';$('Unsure').checked=false;
  dayRows=F.recall(bank,day,true);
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
 $('MorningSubject').onchange=$('MorningScope').onchange=$('Minutes').onchange=$('Unsure').onchange=showMorning;
 $('MorningList').addEventListener('toggle',revealLabel,true);
 $('MorningReveal').onclick=()=>{
  const list=$('MorningList'),expand=!!list.querySelector('details:not([open])');
  for(const card of list.children)card.open=expand;
  revealLabel();
 };
 $('MorningOpen').onclick=startMorning;$('MorningOpen').hidden=false;
 async function shelf(){
  clearTimeout(timer);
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
  setupFilters($('Tools'));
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
 function entry(r){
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
   el.append(node('div',r.answer+'  ·  '+(m.statement||'지문 미등록'),'fn-ground'));
   const summary=mode==='quick'?r.cue:r.summary;
   el.append(node('div',summary,'fn-summary'));
   // The cue is a navigation aid. The complete text remains in the original panel.
   if(mode==='eve'&&m.explanation&&summary!==m.explanation)el.append(node('div',m.explanation,'fn-ground'));
  }
  if(m.trap)el.append(node('div','함정 · '+m.trap,'fn-trap'));
  annotate(el,m);
  if(mode==='full')el.append(node('small',metric(r)));
  actions(el,r);
  return el;
 }
 function actions(el,r){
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
 function pages(target,items){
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
   for(const x of g.rows)card.append(entry(x));
   chapter.append(card);
  }
  window.cpaV122RenderMath?.(target);
 }
 function render(max=60){
  const opts=options(),list=$('List');
  for(const b of $('Modes').children)b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
  const filtered=filter(bank);
  rows=F.select(filtered,opts);
  const pool=opts.minutes?F.select(filtered,{...opts,minutes:0}):rows;cross(pool);
  const mins=Math.ceil(rows.reduce((n,r)=>n+F.cost(r,mode),0)/300);
  const total=pool.length;
  $('Count').textContent=(total>rows.length?total+'개 중 ':'')+rows.length+'개 · 약 '+mins+'분'+
   (opts.minutes&&mins>opts.minutes?' · 설정 시간 초과':'')+(max<rows.length?' · '+max+'개 표시':'');
  $('Print').disabled=$('Export').disabled=!rows.length;
  $('Import').disabled=blocked;
  list.replaceChildren();
  if(!rows.length){
   list.append(node('p','현재 조건에 맞는 지문이 없습니다.'));
   if(opts.scope!=='all'||opts.query)list.append(button('이 범위의 모든 오답 보기','',()=>{
    $('Search').value='';$('Scope').value='all';
    for(const id of ['Period','Area','Topic','Bucket'])$(id).value='';render();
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
 for(const btn of $('Modes').children)btn.onclick=()=>{mode=btn.dataset.mode;$('Layout').value=mode;status('');render()};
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
 const buckets=['5+','4','3','2','1','0','new'];
 function setupFilters(target){
  const panel=$('Analysis');
  target.before(panel);panel.hidden=false;panel.open=false;
  for(const [id,k,title] of [['Area','subject','전체 과목'],['Topic','topic','전체 단원']]){
   $(id).replaceChildren(new Option(title,''));
   for(const v of [...new Set(bank.map(r=>r[k]))].sort())$(id).add(new Option(v,v));
  }
  $('Bucket').replaceChildren(new Option('누적 오답 전체',''));
  for(const v of buckets)$('Bucket').add(new Option(v==='new'?'신규 · 기록 없음':'오답 '+v+'회',v));
  $('Range').value='view';$('Period').value='';$('Layout').value='full';
  $('From').hidden=$('To').hidden=true;
  $('Depth').value='light';
 }
 function filter(items){
  const p=$('Period').value,a=$('Area').value,t=$('Topic').value,b=$('Bucket').value;
  return items.filter(r=>(!p||r.period===+p)&&(!a||r.subject===a)&&(!t||r.topic===t)&&(!b||r.stats.bucket===b));
 }
 function cross(items){
  const groups=new Map(),table=node('table'),head=node('tr');
  for(const label of ['과목 / 단원',...buckets.slice(0,-1),'신규'])head.append(node('th',label));
  table.append(head);
  for(const r of items){
   const key=r.subject+' / '+r.topic;
   if(!groups.has(key))groups.set(key,Array(buckets.length).fill(0));
   groups.get(key)[buckets.indexOf(r.stats.bucket)]++;
  }
  for(const [k,counts] of groups){
   const tr=node('tr');tr.append(node('th',k));
   for(const n of counts)tr.append(node('td',n||'–'));
   table.append(tr);
  }
  $('Cross').replaceChildren(table);preview();
 }
 function output(){
  const v=$('Range').value,d=isoToday();
  if(v==='view')return rows;
  const from=v==='all'?'0001-01-01':v==='custom'?$('From').value:addDaysISO(d,v==='1'?-1:1-Number(v));
  const to=v==='all'?'9999-12-31':v==='custom'?$('To').value:v==='1'?addDaysISO(d,-1):d;
  if(!from||!to||from>to)return [];
  if(!$('Morning').hidden)return morningSelection(from,to).shown;
  return F.select(filter(v==='all'?bank:F.range(bank,from,to)),options());
 }
 function preview(){
  $('Files').replaceChildren();
  const n=output().length;
  $('Preview').textContent='출력 대상 '+n+'문항';
  for(const id of ['Pdf','Freeze','Json','Split'])$(id).disabled=!n;
 }
 function refresh(){
  if(!$('Morning').hidden)showMorning();else render();
 }
 for(const id of ['Period','Area','Topic','Bucket'])$(id).onchange=refresh;
 $('Analysis').onchange=()=>{
  $('From').hidden=$('To').hidden=$('Range').value!=='custom';
  preview();
 };
 function download(content,name,type){
  const a=node('a');a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=name;book.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function json(items,name){
  download(JSON.stringify(F.analysis(items,$('Depth').value==='all')),'CPA_analysis_'+name+'_'+isoToday()+'.json','application/json;charset=utf-8');
 }
 $('Json').onclick=()=>json(output(),'study');
 $('Split').onclick=()=>{
  const groups=new Map();
  for(const r of output()){
   if(!groups.has(r.subject))groups.set(r.subject,[]);
   groups.get(r.subject).push(r);
  }
  $('Files').replaceChildren();
  for(const [name,list] of groups)$('Files').append(button(name+' '+list.length+'개 저장','',()=>json(list,name)));
 };
 function metric(r){
  const s=r.stats;
  return '누적 오답 '+s.wrong+' · 헷갈림 '+s.unsure+' · 정답률 '+(s.accuracy==null?'–':Math.round(s.accuracy*100)+'%')+
   (s.corrected?' · 교정':'')+(s.relapse?' · 재오답':'')+(s.stale?' · 장기 미확인':'');
 }
 function annotate(el,m){
  if(m.correction)el.append(node('div','교정 표현 · '+m.correction));
  if(m.exception)el.append(node('div','예외 · '+m.exception,'fn-trap'));
 }
 function quickDetails(explanation,lead){
  // Preserve whole sections so a qualifier on the next line stays with its rule.
  const sections=String(explanation).replace(/\r\n?/g,'\n').split(/\n(?=[ \t]*(?:\[[^\]\n]+\]|(?:시험 직전|핵심|한 줄 요약|예외|함정|교정 표현|조건)\s*[:：]|다만\b|다만[, ]))/);
  const kept=[];
  for(const section of sections){
   const block=section.trim();
   if(!block||lead.includes(block))continue;
   const [first,...rest]=block.split('\n');
   const title=first.replace(/^(?:\[(?:직전|핵심)\]|(?:시험 직전|핵심|한 줄 요약)\s*[:：])\s*/,'');
   if(title!==first&&title===lead){
    if(rest.length)kept.push(rest.join('\n'));
   }else if(/예외|함정|교정|다만|단서|조건|경우|한하|때|아니|않|없|안\s*된|못|금지|불가|제외|이상|이하|미만|초과|\d/.test(block)){
    kept.push(block);
   }
  }
  return kept;
 }
 function paperFor(items,layout){
  const paper=node('div'),toc=node('ol'),split=layout==='split';
  paper.id='fnPaper';paper.className=$('Size').selectedIndex?'tablet':'';
  if(layout==='quick')paper.classList.add('fn-quick');
  paper.append(node('h2',($('Morning').hidden?'FINAL NOTE':'하루 시작')+' / '+(labels[layout]||'문제·해설 분리')),
   node('p',isoToday()+' · '+items.length+'문항'),node('h3','목차'),toc);
  const sorted=F.select(items,{scope:'all'});
  const groups=F.group(sorted);
  for(const part of split?['문제','해설']:['']){
   let chapter,subject,topic,index=0;
   for(const g of groups){
    const first=g.rows[0];
    if(subject!==first.subject){
     subject=first.subject;topic=null;chapter=node('section',null,'fn-chapter');
     chapter.id='chapter'+toc.childElementCount;
     const title=[part,first.period?first.period+'교시':'',subject].filter(Boolean).join(' · ');
     const li=node('li'),link=node('a',title);link.href='#'+chapter.id;li.append(link);toc.append(li);
     chapter.append(node('h3',title));paper.append(chapter);
    }
    if(topic!==first.topic){topic=first.topic;chapter.append(node('h4',topic))}
    if(first.concept&&part!=='문제')chapter.append(node('h5',first.concept));
    if(g.rows.length>1&&part!=='문제')chapter.append(node('div',g.conflict?'정답 대조':'관련 지문 비교','fn-warn'));
    for(const r of g.rows){
     const m=r.source,el=node('article',null,'fn-row');
     el.append(node('strong',++index+'. '+(part==='해설'?'정답 '+r.answer:m.statement||'지문 미등록')));
     if(part!=='문제'){
      if(!part)el.append(node('div','정답 '+r.answer));
      const lead=layout==='quick'?r.cue:r.summary;
      const separate=lead!==String(m.explanation??'').trim();
      if(separate)el.append(node('div','핵심 · '+lead));
      if(m.explanation&&layout==='quick'&&separate){
       for(const block of quickDetails(m.explanation,lead))el.append(node('div',block));
      }else if(m.explanation)el.append(node('div',m.explanation));
      if(m.trap)el.append(node('div','함정 · '+m.trap));
      annotate(el,m);
      if(layout!=='quick')el.append(node('small',metric(r)));
      if(layout==='full'||split)for(const k of ['why','memo'])if(m[k])el.append(node('div',(k==='why'?'이유 · ':'메모 · ')+m[k]));
     }
     chapter.append(el);
    }
   }
  }
  window.cpaV122RenderMath?.(paper);
  return paper;
 }
 function print(items,layout){
  cleanup();
  const paper=paperFor(items,layout);
  document.body.append(paper);document.body.classList.add('fn-printing');
  window.print();
 }
 $('Print').onclick=()=>print(rows,mode);
 $('Pdf').onclick=()=>print(output(),$('Layout').value);
 $('Freeze').onclick=()=>{
  const paper=paperFor(output(),$('Layout').value);
  // Self-contained text and MathML. No connection to the live edition store.
  const html='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>FINAL NOTE</title>'+
   '<style>html{color-scheme:light dark}body{font:17px/1.75 system-ui;margin:auto;padding:1em;max-width:46em;overflow-wrap:anywhere}article{white-space:pre-wrap;border-top:1px solid;padding:1em 0}section{break-before:page}math{max-width:100%;overflow:auto}</style><body>'+paper.outerHTML+'</body></html>';
  download(html,'FINAL_NOTE_'+isoToday()+'.html','text/html;charset=utf-8');
 };
 window.addEventListener('afterprint',cleanup);
 book.onclose=()=>{clearTimeout(rollover);dayRows=[];$('Files').replaceChildren();$('Cross').replaceChildren();$('MorningList').replaceChildren();cleanup();clearTimeout(timer);$('List').replaceChildren();$('Original').replaceChildren();bank=[];rows=[];edits=[]};
})();
