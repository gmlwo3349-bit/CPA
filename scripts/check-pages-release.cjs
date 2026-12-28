'use strict';
// E: Public deployment verification only. No account, credentials, storage or user data.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const base='https://gmlwo3349-bit.github.io/CPA/';
const root=path.resolve(__dirname,'..');
const paths=['version.json','index.html','sw.js','manifest.webmanifest','manifest-icon-v42.webmanifest','icon.svg','apple-touch-icon-v42.png','favicon-v42-32.png','icon-v42-192.png','icon-v42-512.png','icon-v42-maskable-512.png','assets/learning-quality.js','assets/practice208.js','assets/practice208-ui.js','assets/practice208.css','assets/final-note.css','assets/final-note.js','assets/final-note-ui.js','assets/v126-core.css','assets/v126-core.js','assets/v127-shadow.css','assets/v127-shadow.js','assets/v2013-allocator.js','assets/v128-app.css','assets/v128-app.js','assets/v1287-analytics.css','assets/v1287-analytics.js','assets/v1289-evidence-core.js','assets/camo-v1.js','assets/v2012-topics.js','assets/review-observability-timing.js','assets/review-observability.js','assets/review-observability.css'];
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
function compare(expected,received){return paths.map(file=>({file,match:expected.has(file)&&received.has(file)&&digest(expected.get(file))===digest(received.get(file))}))}
async function check(){
 const expected=new Map(paths.map(file=>[file,fs.readFileSync(path.join(root,file))]));
 const received=new Map(),failures=[];
 // Serial requests with independent bounded deadlines and no off-origin redirects.
 for(const file of paths){
  try{
   const u=new URL(file,base);u.searchParams.set('release_check',Date.now().toString());
   const r=await fetch(u,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Error('HTTP '+r.status);
   received.set(file,Buffer.from(await r.arrayBuffer()));
  }catch(e){failures.push({file,error:String(e.message||e)})}
 }
 const report=compare(expected,received);
 console.log(JSON.stringify({expectedVersion:JSON.parse(expected.get('version.json').toString()).version,files:report,failures},null,2));
 if(failures.length||report.some(x=>!x.match))process.exitCode=1;
}
module.exports={compare,paths};
if(require.main===module)check().catch(e=>{console.error(e);process.exitCode=1});
