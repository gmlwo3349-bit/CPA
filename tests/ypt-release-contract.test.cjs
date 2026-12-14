'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html'),sw=read('sw.js'),v=JSON.parse(read('version.json'));
test('App title, version metadata and service worker cache namespace match',()=>{
 assert.ok(html.includes('<title>CPA PASS TRACKER</title>'));
 for(const region of ['rail-identity','drawer-head']){
  const line=html.split('\n').find(l=>l.includes('<div class="cpa-v107-'+region+'">'));
  assert.ok(line?.includes('class="cpa-v107-brand-glyph"><img src="./icon-v42-192.png"'));
 }
 assert.ok(sw.includes("'icon-v42-192.png'"));
 assert.ok(html.includes('content="'+v.version+'" name="cpa-tracker-version"'));
 assert.equal(sw.match(/const CACHE_NAME = '([^']+)'/)[1],"cpa-pass-tracker-network-"+v.version.replace(/\./g,'-'));
});
test('Every inline executable script compiles',()=>{
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
 let count=0;
 for(const [_,attrs,body] of scripts){if(/\bsrc\s*=/.test(attrs)||/\btype\s*=\s*["'](?:application\/json|application\/ld\+json|module)["']/i.test(attrs)||!body.trim())continue;assert.doesNotThrow(()=>new Function(body),attrs);count++;}
 assert.ok(count>=30);
});
test('Core external scripts compile and follow inline scripts',()=>{
 const scripts=['v126-core.js','v127-shadow.js','v128-app.js','v1289-evidence-core.js','v1287-analytics.js','camo-v1.js'];
 let previous=-1;
 for(const name of scripts){const at=html.indexOf('./assets/'+name);assert.ok(at>previous&&at>=0);previous=at;assert.doesNotThrow(()=>new Function(read('assets/'+name)));assert.ok(sw.includes("'assets/"+name+"'"));}
 assert.doesNotThrow(()=>new Function(sw));
});
test('Release preserves legacy sync and disables record-wise migration',()=>{
 assert.equal(v.liveServerSyncMode,'existing_legacy_user_data_only');
 assert.equal(v.recordWiseMigrationEnabled,false);
 assert.ok(html.includes('cpaPassTrackerLocalV1'));
 assert.ok(html.includes("const CPA_V125_START='2026-12-04'"));
});

test('Integrated release retains D evidence and the required PWA test contracts',()=>{
 assert.ok(read('assets/v1289-evidence-core.js').includes('CPA_D_EVIDENCE'));
 for(const p of ['tests/d-evidence-analytics.test.cjs','tests/pwa-install-policy.test.cjs','tests/pwa-browser-smoke.cjs'])assert.ok(read(p).length>0);
 assert.ok(v.requiresAfterMain.some(x=>x.includes('iPhone')));
});

test('Evidence module is loaded before its UI, cached and independent of the DOM',()=>{
 const core=read('assets/v1289-evidence-core.js');
 assert.ok(!/\bdocument\b|\blocalStorage\b|\bsessionStorage\b/.test(core));
 assert.ok(html.indexOf('./assets/v1289-evidence-core.js')<html.indexOf('./assets/v1287-analytics.js'));
 assert.ok(sw.includes("'assets/v1289-evidence-core.js'"));
});
