const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const take = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const source = [
  take('const V72_OFFSETS=', 'function v72ProgressLabel('),
  take('const REVIEW_INTERVALS=', 'function v82SpreadExisting('),
  take('function v73ConfidenceResult(', 'const V73_DRAFT_KEY='),
  take('function recordReview(', 'function showReviewFeedback(')
].join('\n');
const day = '2026-12-04';

function fixture(mistakes,today=day) {
  const state = {mistakes};
  const window = {cpaV101Focus: {active: false}};
  const context = vm.createContext({state, window, doc: {}, document: {getElementById: () => null},
    dateISO: () => today, v73IsOX: () => true, v73AnswerOf: () => 'O', v73ReviewChoice: null, v73ReviewConfidence: null,
    sessionStorage: {getItem: () => null, setItem() {}}, save: () => true, showReviewFeedback() {}
  });
  return vm.runInContext(source + '\n({v82DueQueue,v125DailyStats,v72Count,v72EnablePlan,v72Due,record(id,result){activeReviewId=id;v73ReviewChoice="O";v73ReviewConfidence="high";recordReview(result);}})', context);
}

test('focused practice does not remove a due review or count a second unique item at the 200 limit', () => {
  const due = {id: 'due', nextReview: day, reviewHistory: [], memoryPlan: {kind: 'spaced5-v72', anchorDate: '2026-12-03'}};
  const other = {id: 'new-due', nextReview: day, reviewHistory: [], memoryPlan: {kind: 'spaced5-v72', anchorDate: '2026-12-03'}};
  const reviewed = Array.from({length: 199}, (_, i) => ({id: String(i), reviewHistory: [{date: day, schedule: 'practice-v80'}]}));
  const state = {mistakes: [due, other, ...reviewed]};
  const window = {cpaV101Focus: {active: true}};
  const api = vm.runInNewContext(source + '\n({v82DueQueue,v125DailyStats,v72Count,record(id,result){activeReviewId=id;v73ReviewChoice="O";v73ReviewConfidence="high";recordReview(result);}})',
    {state, window, document: {getElementById: () => null}, dateISO: () => day, v73IsOX: () => true, v73AnswerOf: () => 'O',
      v73ReviewChoice: null, v73ReviewConfidence: null, sessionStorage: {getItem: () => null, setItem() {}}, save: () => true, showReviewFeedback() {}});
  api.record('due', '정답');
  window.cpaV101Focus.active = false;
  assert.equal(due.nextReview, day);
  assert.equal(api.v72Count(due), 0);
  assert.equal(api.v125DailyStats().uniqueDone, 200);
  assert.equal(api.v82DueQueue().queue.map(item => item.id).join(','), 'due');
  api.record('due', '정답');
  assert.equal(api.v125DailyStats().uniqueDone, 200);
  assert.equal(api.v125DailyStats().regularDone, 1);
  assert.equal(api.v72Count(due), 1);
  assert.ok(due.nextReview > day);
  assert.equal(api.v82DueQueue().queue.length, 0);
});

test('the ordinary queue still prioritizes due items and fills the goal with supplements', () => {
  const due = Array.from({length: 80}, (_, i) => ({id: 'due-' + i, nextReview: day, reviewHistory: []}));
  const future = Array.from({length: 130}, (_, i) => ({id: 'future-' + i, nextReview: '2026-12-10', reviewHistory: []}));
  const queue = fixture([...due, ...future]).v82DueQueue();
  assert.equal(queue.queue.length, 200);
  assert.equal(queue.supplementCount, 120);
  assert.ok(queue.queue.slice(0, 80).every(item => item.id.startsWith('due-')));
});

test('five scheduled retrievals lead to maintenance and never repeat on the same day', () => {
  const item = {id: 'five-pass', reviewHistory: [], reviewCount: 0};
  const dueDates = ['2026-12-05','2026-12-08','2026-12-12','2026-12-18','2026-12-25','2027-01-01'];
  assert.equal(fixture([item]).v72EnablePlan(item, day), true);
  for (const [index, date] of dueDates.slice(0, -1).entries()) {
    const api = fixture([item], date);
    assert.equal(item.nextReview, date);
    assert.equal(api.v72Due(item, date), true);
    api.record(item.id, '정답');
    assert.equal(api.v72Count(item), index + 1);
    assert.equal(item.memoryPlan.phase, index < 4 ? 'initial' : 'maintenance');
    assert.equal(item.nextReview, dueDates[index + 1]);
    assert.equal(api.v72Due(item, date), false);
  }
});

 test('250 daily quota fills due first and supplements without counting closing records',()=>{
 const d='2026-12-09';const due=Array.from({length:100},(_,i)=>({id:'due-'+i,nextReview:d,reviewHistory:[]}));
 const future=Array.from({length:160},(_,i)=>({id:'future-'+i,nextReview:'2026-12-12',reviewHistory:[],camoClosing:{first:{day:d,result:'정답'}}}));
 const api=fixture([...due,...future],d),q=api.v82DueQueue();assert.equal(q.queue.length,250);assert.equal(q.supplementCount,150);assert.equal(api.v125DailyStats().uniqueDone,0);assert.ok(q.queue.slice(0,100).every(x=>x.id.startsWith('due-')));
});
