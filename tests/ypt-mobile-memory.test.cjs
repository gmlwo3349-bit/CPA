'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const a=html.indexOf(' function yptNormalizeCapturePixels('),z=html.indexOf(' function yptStrictNumericMinutes(',a);
assert.ok(a>=0&&z>a);
const make=(createImageBitmap,document)=>new Function('createImageBitmap','document',html.slice(a,z)+'return {yptNormalizeCapturePixels,yptPrepareCapture};')(createImageBitmap,document);
function legacy(input){
 const p=input.slice();let total=0,dark=0,samples=0;
 const stride=Math.max(4,Math.floor(p.length/16000/4)*4);
 for(let i=0;i<p.length;i+=stride){const lum=p[i]*.299+p[i+1]*.587+p[i+2]*.114;total+=lum;dark+=Number(lum<110);samples++;}
 const invert=samples>0&&total/samples<118&&dark/samples>.57;
 for(let i=0;i<p.length;i+=4){let lum=p[i]*.299+p[i+1]*.587+p[i+2]*.114;if(invert)lum=255-lum;const v=Math.max(0,Math.min(255,Math.round((lum-128)*1.26+136)));p[i]=p[i+1]=p[i+2]=v;p[i+3]=255;}
 return p;
}
function image(w,h,dark=false){
 const p=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<p.length;i+=4){let k=i/4;const base=dark?15:160;p[i]=base+k%61;p[i+1]=base+(k*7)%73;p[i+2]=base+(k*11)%81;p[i+3]=255;}
 return p;
}
function context(w,h,input){
 const data=input.slice(),calls=[];
 return {data,calls,ctx:{getImageData(x,y,width,rows){assert.equal(x,0);assert.equal(width,w);assert.ok(y+rows<=h);calls.push(width*rows*4);return {data:data.slice(y*w*4,(y+rows)*w*4)};},putImageData(p,x,y){assert.equal(x,0);data.set(p.data,y*w*4);}}};
}
for(const [w,h,dark] of [[93,71,false],[1001,777,false],[901,888,true],[1440,2800,false]]){
 test('Strip preprocessing matches legacy pixels '+w+'x'+h+' dark='+dark,()=>{
  const p=image(w,h,dark),c=context(w,h,p);
  make().yptNormalizeCapturePixels(c.ctx,w,h);
  assert.deepEqual(c.data,legacy(p));
  assert.ok(c.calls.every(n=>n<=1048576));
  if(w*h<=262144)assert.equal(c.calls.length,1);
 });
}
test('Preprocessing failure releases canvas and closes decoded bitmap',async()=>{
 let closed=0;const canvas={width:0,height:0,getContext(){return {fillRect(){},drawImage(){},getImageData(){throw Error('memory pressure');}};}};
 const api=make(async()=>({width:1200,height:2000,close(){closed++;}}),{createElement(){return canvas;}});
 await assert.rejects(api.yptPrepareCapture({}),/memory pressure/);
 assert.equal(canvas.width,0);assert.equal(canvas.height,0);assert.equal(closed,1);
});
test('Successful preprocessing preserves canvas and closes decoded bitmap',async()=>{
 let closed=0;const canvas={width:0,height:0,getContext(){return {...context(this.width,this.height,image(this.width,this.height)).ctx,fillRect(){},drawImage(){}};}};
 const api=make(async()=>({width:60,height:100,close(){closed++;}}),{createElement(){return canvas;}});
 assert.equal(await api.yptPrepareCapture({}),canvas);
 assert.equal(canvas.width,120);assert.equal(canvas.height,200);assert.equal(closed,1);
});
