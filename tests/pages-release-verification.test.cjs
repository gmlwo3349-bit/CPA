'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {compare,paths}=require('../scripts/check-pages-release.cjs');
const files=()=>new Map(paths.map(x=>[x,Buffer.from(x)]));
test('public deployment digest contract passes matching files',()=>assert.ok(compare(files(),files()).every(x=>x.match)));
test('missing and stale resources fail individually even when version descriptor matches',()=>{
 const expected=files(),actual=files();
 actual.delete('sw.js');actual.set('assets/v1289-evidence-core.js',Buffer.from('stale'));
 assert.deepEqual(compare(expected,actual).filter(x=>!x.match).map(x=>x.file),['sw.js','assets/v1289-evidence-core.js']);
});
