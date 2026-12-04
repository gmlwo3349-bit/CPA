const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const source = html.slice(html.indexOf('const CPA_V85_PREFIX='), html.indexOf('// Normalize legacy review dates'));
const key = 'cpaPassTrackerLocalV1';
const journal = key + ':restore';
const timer = 'cpa_timer_results_v1';
const calendar = 'cpa_calendar_events_v1';
const oldApp = JSON.stringify({logs: [{id: 'old'}], mistakes: []});
const newApp = {logs: [{id: 'new'}], mistakes: [], extension: '한글'.repeat(24000)};

function fixture() {
  const values = new Map([[key, oldApp], [timer, 'old-timer']]);
  const localStorage = {
    getItem: k => values.get(k) ?? null,
    setItem: (k, value) => values.set(k, value),
    removeItem: k => values.delete(k)
  };
  const api = vm.runInNewContext(source + '\nif(typeof cpaV85KnownRaw !== "undefined")cpaV85KnownRaw=localStorage.getItem(key); ({cpaV19CommitRestore,cpaV19ReadRestoreJournal,cpaV19RollbackRestore,cpaV85ReadState,cpaV85WriteState})',
    {localStorage, key, btoa, atob, TextEncoder, TextDecoder, navigator: {},
      window: {addEventListener() {}}, document: {addEventListener() {}}});
  return {values, localStorage, api};
}

test('full restore verifies the v85 app and auxiliary values before discarding its journal', () => {
  const {values, api} = fixture();
  api.cpaV19CommitRestore(newApp, [[timer, 'new-timer'], [calendar, 'new-calendar']]);
  assert.match(values.get(key), /^~CPA85LZW16~/);
  assert.deepEqual(JSON.parse(api.cpaV85ReadState()), newApp);
  assert.equal(values.get(timer), 'new-timer');
  assert.equal(values.get(calendar), 'new-calendar');
  assert.equal(values.has(journal), false);
});

test('a failure in an auxiliary write verifies rollback of both replaced and new keys', () => {
  const {values, api, localStorage} = fixture();
  const write = localStorage.setItem;
  localStorage.setItem = (k, value) => {
    if (k === timer && value === 'new-timer') throw Error('QuotaExceededError');
    write(k, value);
  };
  assert.throws(() => api.cpaV19CommitRestore(newApp, [[calendar, 'new-calendar'], [timer, 'new-timer']]), /QuotaExceededError/);
  assert.deepEqual([...values], [[timer, 'old-timer'], [key, oldApp]]);
});

test('a failed rollback retains the journal and an interrupted restore can be retried', () => {
  const {values, api, localStorage} = fixture();
  const write = localStorage.setItem;
  localStorage.setItem = (k, value) => {
    if ((k === timer && value === 'new-timer') || (k === key && value === oldApp)) throw Error('storage unavailable');
    write(k, value);
  };
  assert.throws(() => api.cpaV19CommitRestore(newApp, [[timer, 'new-timer']]), /원복을 완료하지 못했습니다/);
  assert.ok(values.has(journal));
  assert.equal(api.cpaV85ReadState(), oldApp);
  assert.throws(() => api.cpaV85WriteState(newApp), /복원 트랜잭션/);
  localStorage.setItem = write;
  api.cpaV19RollbackRestore(api.cpaV19ReadRestoreJournal());
  assert.equal(values.get(key), oldApp);
  assert.equal(values.get(timer), 'old-timer');
  assert.equal(values.has(journal), false);
});

test('quota failure before the journal is stored leaves the live keys untouched', () => {
  const {values, api, localStorage} = fixture();
  localStorage.setItem = () => { throw Error('QuotaExceededError'); };
  assert.throws(() => api.cpaV19CommitRestore(newApp, [[timer, 'new-timer']]), /QuotaExceededError/);
  assert.deepEqual([...values], [[key, oldApp], [timer, 'old-timer']]);
});
