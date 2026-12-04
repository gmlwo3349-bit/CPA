const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const source = html.slice(html.indexOf('const CPA_V85_PREFIX='), html.indexOf('// Normalize legacy review dates'));
const key = 'cpaPassTrackerLocalV1';
const flush = () => new Promise(resolve => setImmediate(resolve));

function openTab(localStorage, locks) {
  const events = new Map();
  const on = {addEventListener: (event, listener) => events.set(event, listener)};
  const vmSource = source + '\ncpaV85KnownRaw=localStorage.getItem(key); ({cpaV85WriteState,cpaV85HasCurrentState})';
  const api = vm.runInNewContext(vmSource, {localStorage, key, navigator: {locks}, AbortController,
    window: on, document: {...on, visibilityState: 'visible'}, v77PersistInitialMigration() {},
    btoa, atob, TextEncoder, TextDecoder});
  return {api, emit: event => events.get(event)?.()};
}

test('simultaneous offline writes are exclusive and a newly active stale tab cannot overwrite', async () => {
  const rows = new Map();
  let quota = false;
  const localStorage = {getItem: k => rows.get(k) ?? null, setItem(k, value) {
    if (quota) throw Error('QuotaExceededError');
    rows.set(k, value);
  }};
  let tail = Promise.resolve();
  const locks = {request(name, {signal}, work) {
    assert.equal(name, key + ':writer');
    const next = tail.then(() => {
      if (signal.aborted) throw new DOMException('aborted', 'AbortError');
      return work();
    });
    tail = next.catch(() => {});
    return next;
  }};
  const a = openTab(localStorage, locks);
  const b = openTab(localStorage, locks);
  const first = {logs: [{id: 'tab-a'}], mistakes: []};
  const second = {logs: [{id: 'tab-b'}], mistakes: []};
  await flush();
  const results = await Promise.allSettled([
    Promise.resolve().then(() => b.api.cpaV85WriteState(second)),
    Promise.resolve().then(() => a.api.cpaV85WriteState(first))
  ]);
  assert.equal(results[0].status, 'rejected');
  assert.match(results[0].reason.message, /저장 권한/);
  assert.equal(results[1].status, 'fulfilled');
  a.emit('blur');
  await flush();
  assert.equal(b.api.cpaV85HasCurrentState(), false);
  assert.throws(() => b.api.cpaV85WriteState(second), /다른 탭/);
  assert.deepEqual(JSON.parse(rows.get(key)), first);
  b.emit('pagehide');

  const reloaded = openTab(localStorage, locks);
  await flush();
  const both = {...first, logs: [...first.logs, ...second.logs]};
  quota = true;
  assert.throws(() => reloaded.api.cpaV85WriteState(both), /QuotaExceededError/);
  assert.deepEqual(JSON.parse(rows.get(key)), first);
  quota = false;
  assert.equal(reloaded.api.cpaV85WriteState(both), true);
  assert.deepEqual(JSON.parse(rows.get(key)), both);
  reloaded.emit('pagehide');
});

test('without Web Locks a sequential stale write is still rejected', () => {
  const rows = new Map();
  const storage = {getItem: k => rows.get(k) ?? null, setItem: (k, value) => rows.set(k, value)};
  const a = openTab(storage);
  const b = openTab(storage);
  a.api.cpaV85WriteState({logs: [{id: 'saved'}]});
  assert.throws(() => b.api.cpaV85WriteState({logs: []}), /다른 탭/);
  assert.equal(JSON.parse(rows.get(key)).logs[0].id, 'saved');
});
