'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=s=>fs.readFileSync(path.join(__dirname,'..',s),'utf8');
const html=src('index.html'),js=src('assets/review-observability.js');
test('review observability uses the common numbered disclosure without replacing the summary',()=>{
 const summary=html.slice(html.indexOf('id="reviewObservability"')).split('</summary>')[0];
 assert.match(html,/<details\b[^>]*id="reviewObservability"/);
 assert.match(summary,/class="v76-group-head"/);
 assert.match(summary,/class="v76-step">04</);
 assert.match(summary,/class="v76-group-label"/);
 assert.match(summary,/class="v76-toggle"/);
 assert.match(summary,/id="reviewObservabilityCaption"/);
 assert.match(html,/<div\b[^>]*id="reviewObservabilityBody"[^>]*class="v76-group-body"/);
 assert.doesNotMatch(js,/\bmount\.replaceChildren\(/);
 assert.match(js,/mount\.addEventListener\('toggle',/);
});
test('review observability report sections use shared panels inside the numbered group',()=>{
 const css=src('assets/review-observability.css');
 assert.match(js,/el\('section',null,'panel obs-card'\)/);
 assert.match(js,/el\('details',null,'panel obs-disclosure'\)/);
 assert.doesNotMatch(css,/#reviewObservability>details>summary/);
});
