'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const marker='<script id="yptScreenshotImportModule">';
const i=html.indexOf(marker);assert.ok(i>=0);
const source=html.slice(i+marker.length,html.indexOf('</script>',i));
const part=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);
 assert.ok(i>=0&&j>i,'Missing '+a);return source.slice(i,j);};
const aliases=part(' const subjectNames=','  function showCorrections()').replace(/ let parsed=\{\},[^\n]*\n/, '');
const time=part(' function normalizeOcrTimeText','  const status=t=>');
const numeric=part(' function yptStrictNumericMinutes('," $('yptReadImage').onclick=");
const mockCanvas=()=>({width:1,height:1,getContext:()=>({
 imageSmoothingEnabled:true,imageSmoothingQuality:'high',
 fillStyle:'#fff',fillRect(){},drawImage(){}
})});
const parsed={세법:120};
const document={createElement:(kind)=>kind==='canvas'?mockCanvas():null};
let captureVersion=2;
const api=new Function('document','parsed','captureVersion',aliases+time+numeric+
 'return {yptStrictNumericMinutes,yptNumericRegions,yptNumericRecheck,yptNumericCrop}')(
 document,parsed,captureVersion);
const line=(text,x0,x1,y0,y1,words)=>({text,bbox:{x0,x1,y0,y1},words});
const sample=(lines)=>({blocks:[{paragraphs:[{lines}]}]});
const rect=()=>sample([
 line('세법',20,70,100,120,[{text:'세법',bbox:{x0:20,x1:70,y0:100,y1:120}}]),
 line('경제학',20,95,145,165,[{text:'경제학',bbox:{x0:20,x1:95,y0:145,y1:165}}])
]);
test('Strict timer HH:MM:SS reading',()=>{
 assert.equal(api.yptStrictNumericMinutes('02:30:00'),150);
 assert.equal(api.yptStrictNumericMinutes('00 : 30 : 35'),31);
});
test('Full-width digits and colon normalized',()=>{
 assert.equal(api.yptStrictNumericMinutes('０１：０５：００'),65);
});
test('Malformed numbers never silently corrected',()=>{
 assert.equal(api.yptStrictNumericMinutes('02:3O'),null);
 assert.equal(api.yptStrictNumericMinutes('12:78'),null);
 assert.equal(api.yptStrictNumericMinutes('00:00'),null);
});
test('Multiple time fields are ambiguous and rejected',()=>{
 assert.equal(api.yptStrictNumericMinutes('02:30 01:45'),null);
 assert.equal(api.yptStrictNumericMinutes('세법 02:30'),null);
});
test('Missing subject prioritized for crop budget',()=>{
 const regions=api.yptNumericRegions(rect(),400,600,{세법:80},4);
 assert.deepEqual(regions.map(x=>x.subject),['경제학','세법']);
});
test('Crop coordinates stay right of subject name',()=>{
 const regions=api.yptNumericRegions(rect(),400,600,{});
 assert.ok(regions[0].rect.x>=95);
 assert.ok(regions[0].rect.width>50);
});
test('Crop stays within screenshot boundary',()=>{
 for(const r of api.yptNumericRegions(rect(),400,600,{})){
  const v=r.rect;assert.ok(v.y>=0&&v.x>=0&&v.width>0&&v.height>=10);
  assert.ok(v.y+v.height<=600&&v.x+v.width<=400);
 }
});
test('Repeated subject labels do not yield conflicting crop proposals',()=>{
 const data=sample([line('세법',20,70,100,120),line('세법',20,70,145,165)]);
 assert.equal(api.yptNumericRegions(data,400,600,{}).length,0);
});
test('Non-subject labels are not numeric candidates',()=>{
 const data=sample([line('총 공부시간',20,110,100,120)]);
 assert.equal(api.yptNumericRegions(data,400,600,{}).length,0);
});
test('Missing box metadata gracefully skips crop proposals',()=>{
 const data=sample([{text:'세법'}]);
 assert.deepEqual(api.yptNumericRegions(data,400,600,{}),[]);
});
test('At most four numeric areas per capture',()=>{
 const names=['세법','재무관리','경제학','재무회계','경영학','정부회계'];
 const data=sample(names.map((name,k)=>line(name,15,95,60+k*45,80+k*45)));
 assert.equal(api.yptNumericRegions(data,400,500,{},4).length,4);
});
test('Impossible screenshot dimensions return no candidate',()=>{
 assert.deepEqual(api.yptNumericRegions(rect(),0,0,{}),[]);
});
test('Numeric recheck is suggestion-only and never changes original parsed values',async()=>{
 const worker={
  setParameters:async values=>{assert.equal(values.tessedit_char_whitelist,'0123456789:：')},
  recognize:async()=>({data:{text:'02:30:00'}})
 };
 const before=JSON.stringify(parsed);
 const proposals=await api.yptNumericRecheck(worker,{width:400,height:600},sample([
  line('세법',20,70,100,120)
 ]),2);
 assert.equal(proposals.length,1);
 assert.deepEqual(proposals[0],{subject:'세법',minutes:150});
 assert.equal(JSON.stringify(parsed),before);
});
test('Without OCR worker or preprocessed pixels, numeric recheck is skipped',async()=>{
 assert.deepEqual(await api.yptNumericRecheck(null,{width:400,height:600},rect(),2),[]);
 assert.deepEqual(await api.yptNumericRecheck({},null,rect(),2),[]);
});
test('Only temporary input is updated after explicit button click',()=>{
 const logic=part(' function yptShowNumericSuggestions('," $('yptReadImage').onclick=");
 assert.ok(logic.includes("button.addEventListener('click'"));
 const click=logic.indexOf("button.addEventListener('click'");
 const update=logic.indexOf('parsed[candidate.subject]=candidate.minutes;');
 assert.ok(click>=0&&update>click);
});
test('Numeric recheck never writes persisted study logs or cloud data',()=>{
 const logic=part(' function yptStrictNumericMinutes('," $('yptReadImage').onclick=");
 assert.ok(!logic.includes("state.logs="));
 assert.ok(!logic.includes("queueCloudSave("));
 assert.ok(!logic.includes("localStorage.setItem("));
});
test('Photo replacement and text editing clear stale proposals',()=>{
 assert.match(source,/captureVersion\+\+;ocrBaseline=null;yptClearNumericSuggestions\(\)/);
 assert.match(source,/textDirty=true;yptResetReview\(\);yptClearNumericSuggestions\(\)/);
});


test('A multi-subject OCR line does not produce a numeric crop candidate',()=>{
 const data=sample([line('세법 경제학',20,120,100,120)]);
 assert.deepEqual(api.yptNumericRegions(data,400,600,{}),[]);
});
