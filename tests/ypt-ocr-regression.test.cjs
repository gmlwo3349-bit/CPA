'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const marker='<script id="yptScreenshotImportModule">';
const offset=html.indexOf(marker);
assert.ok(offset>=0,'YPT OCR module must exist');
const src=html.slice(offset+marker.length,html.indexOf('</script>',offset));
function part(a,b){const i=src.indexOf(a),j=src.indexOf(b,i);
  assert.ok(i>=0&&j>i,'Missing OCR section: '+a);return src.slice(i,j)}
const api=new Function(
 part(' const subjectNames=','  function showCorrections()')+
 part(' function normalizeOcrTimeText','  const status=t=>')+
 part(' function yptVisualRows'," $('yptReadImage').onclick=")+
 'return {getTime,yptCaptureScore,yptVisualRows,yptBestText,yptRowPair,yptRowSubject,yptRowMinutes}'
)();
const cases=[
 ['재무회계 02:30:00',150],['세법 3시간 15분',195],
 ['재무관리 01:20',80],['경제학 ００：４５：３２',46],
 ['정부회계 35분',35],['상법 10:3O',null],
 ['원가관리회계 12:77',null],['경제학 2시간 35',null],
 ['세법 24:00:00',1440],['세법 25:00',null],
 ['재무회계 05:10:59',311],['원가회계 1h 20m',80]
];
for(const [input,expected] of cases)
 test('Time '+input,()=>assert.equal(api.getTime(input),expected));
test('Split columns are rejoined by row',()=>{
 const data={text:'재무회계\n세법\n02:30:00\n01:15:40',lines:[
  {text:'재무회계',bbox:{x0:20,y0:40,y1:52}},
  {text:'02:30:00',bbox:{x0:200,y0:41,y1:53}},
  {text:'세법',bbox:{x0:20,y0:80,y1:92}},
  {text:'01:15:40',bbox:{x0:200,y0:81,y1:93}}
 ]};
 const reconstructed='재무회계 02:30:00\n세법 01:15:40';
 assert.equal(api.yptVisualRows(data),reconstructed);
 assert.ok(api.yptCaptureScore(reconstructed)>api.yptCaptureScore(data.text));
 assert.equal(api.yptBestText({data}),reconstructed);
});
test('Different visual rows remain separate',()=>{
 assert.equal(api.yptVisualRows({lines:[
  {text:'세법',bbox:{x0:10,y0:10,y1:30}},
  {text:'01:30:00',bbox:{x0:160,y0:100,y1:120}}
 ]}),'세법\n01:30:00');
});


test('Two subject labels in one OCR row are rejected rather than picking the first',()=>{
 assert.equal(api.yptRowPair('세법 재무관리 01:30'),null);
 assert.equal(api.yptCaptureScore('세법 재무관리 01:30'),0);
});
test('Multiple aliases of the same subject still identify one subject',()=>{
 const pair=api.yptRowPair('일반경영 경영학 01:20');
 assert.equal(pair.info.name,'경영학');assert.equal(pair.minutes,80);
});
test('Two colon times in one row require manual review',()=>{
 assert.equal(api.yptRowPair('세법 01:30 02:10').minutes,null);
 assert.equal(api.yptCaptureScore('세법 01:30 02:10'),0);
});
test('Two independent unit durations in one row are ambiguous',()=>{
 assert.equal(api.yptRowMinutes('세법 30분 20분'),null);
 assert.equal(api.yptRowMinutes('세법 1시간 20분 40분'),null);
});
test('A normal hours and minutes expression remains one duration',()=>{
 assert.equal(api.yptRowPair('경제학 1시간 20분').minutes,80);
 assert.equal(api.yptRowPair('경제학 1h 20m').minutes,80);
});
test('Malformed same-row duration must not borrow the next row value',()=>{
 assert.equal(api.yptRowPair('경제학 12:77','01:20').minutes,null);
 assert.equal(api.yptRowPair('경제학 10:3O','01:20').minutes,null);
});
test('Full-width standalone next-line duration is supported consistently',()=>{
 assert.equal(api.yptRowPair('경제학','０１：２０：３０').minutes,81);
 assert.equal(api.yptCaptureScore('경제학\n０１：２０：３０'),10);
});
test('A visual row with multiple times does not increase OCR score',()=>{
 const data={text:'세법 01:30',lines:[
  {text:'세법',bbox:{x0:10,y0:20,y1:30}},
  {text:'01:30',bbox:{x0:150,y0:20,y1:30}},
  {text:'02:40',bbox:{x0:260,y0:20,y1:30}}
 ]};
 assert.equal(api.yptCaptureScore(api.yptVisualRows(data)),0);
 assert.equal(api.yptBestText({data}),'세법 01:30');
});
