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
 'return {getTime,yptCaptureScore,yptVisualRows,yptBestText}'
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
