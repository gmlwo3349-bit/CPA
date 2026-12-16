'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const html=fs.readFileSync('index.html','utf8'),style=fs.readFileSync('assets/v128-app.css','utf8');
const ids=['v76StudyGroup','v76ScoresGroup','v76ReviewGroup','reviewObservability','v76PracticeGroup'];
test('analysis uses one ordered five-card disclosure family plus unnumbered research',()=>{
 const group=ids.map(id=>{
  const m=html.match(new RegExp('<details\\s+class="v76-group"\\s+id="'+id+'"(?: [^>]+)?><summary class="v76-group-head"><span class="v76-step">([0-9]+)</span>'));
  assert.ok(m,id);return {number:m[1],position:m.index};
 });
 assert.deepEqual(group.map(g=>g.number),['01','02','03','04','05']);
 assert.deepEqual(group.map(g=>g.position),group.map(g=>g.position).sort((a,b)=>a-b));
 assert.ok(html.indexOf('id="analysisDetailsHeading"')<group[0].position);
 assert.ok(html.indexOf('id="cpa130AdvancedAnalysis"')>group[4].position);
 assert.match(html,/id="cpa130AdvancedAnalysis"[^>]*><summary class="v76-group-head">/);
 assert.match(html,/id="reviewObservabilityCaption"/);assert.match(html,/id="reviewObservabilityBody"/);
 assert.match(style,/#analytics details\s*>\s*summary::marker/);
 assert.match(style,/#analytics details\s*>\s*summary::after/);
});
test('V201.6.0 observability timing implementation stays byte-for-byte intact',()=>{
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync('assets/review-observability-timing.js')).digest('hex'),'03bf5403e776005b7488ad271baa39cf420a7cb1be93f41778c95a145fb1bfc0');
});
