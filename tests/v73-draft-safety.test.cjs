'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function createHarness() {
  const start = html.indexOf("const V73_DRAFT_KEY='CPA_PASS_TRACKER_V73_OX_DRAFT_V1';");
  const end = html.indexOf('const mistakeFormFields={', start);
  assert.ok(start > 0 && end > start, 'draft block must exist in index.html');
  const snippet = html.slice(start, end);

  const fields = {
    mistakeSubject: { value: '재무회계' },
    mistakeStatement: { value: '' },
    mistakeExplanation: { value: '' },
    v73OXAnswer: { value: 'O' },
    mistakeCause: { value: '' }
  };
  const listeners = { editor: {}, doc: {}, win: {} };
  const makeEl = (bag) => ({
    addEventListener(type, fn) { (bag[type] ||= []).push(fn); }
  });
  const editorEl = makeEl(listeners.editor);
  const modeEl = makeEl({});
  const statusEl = { textContent: '', style: {} };
  const store = new Map();
  const localStore = new Map([['cpaPassTrackerLocalV1', '{"logs":[],"mistakes":[]}']]);
  let nextTimerId = 1;
  const timers = new Map();

  const ctx = {
    editingMistakeId: null,
    v73InputMode: 'ox',
    v73SetOX() {},
    v73SelectCause() {},
    v73SetMode() {},
    document: {
      visibilityState: 'visible',
      getElementById(id) {
        if (id === 'mistakeEditor') return editorEl;
        if (id === 'v73ModeOX') return modeEl;
        if (id === 'v73Status') return statusEl;
        return fields[id] || { value: '' };
      },
      querySelectorAll() { return []; },
      addEventListener(type, fn) { (listeners.doc[type] ||= []).push(fn); }
    },
    window: {
      addEventListener(type, fn) { (listeners.win[type] ||= []).push(fn); }
    },
    sessionStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    localStorage: {
      getItem: k => (localStore.has(k) ? localStore.get(k) : null),
      setItem: () => { throw new Error('draft must not write localStorage'); },
      removeItem: () => { throw new Error('draft must not modify localStorage'); }
    },
    setTimeout(fn, ms) {
      const id = nextTimerId++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    Date, JSON, String, Number, Object
  };

  vm.runInNewContext(snippet, ctx);
  return {
    ctx, fields, listeners, store, localStore, timers,
    fire(target, type) { (listeners[target][type] || []).forEach(fn => fn()); },
    flushTimers() {
      for (const [id, t] of [...timers.entries()]) {
        timers.delete(id);
        t.fn();
      }
    }
  };
}

test('flushes pending debounced draft on visibilitychange(hidden), pagehide, and beforeunload', () => {
  const h = createHarness();
  const key = 'CPA_PASS_TRACKER_V73_OX_DRAFT_V1';

  h.fields.mistakeStatement.value = '합성 즉시 숨김 문장';
  h.fire('editor', 'input');
  assert.equal(h.store.has(key), false, 'debounced before 220ms');
  assert.equal(h.timers.size, 1);

  h.ctx.document.visibilityState = 'hidden';
  h.fire('doc', 'visibilitychange');
  assert.equal(h.timers.size, 0, 'timer cleared after visibility flush');
  assert.match(h.store.get(key), /합성 즉시 숨김 문장/);

  h.store.clear();
  h.fields.mistakeStatement.value = '합성 pagehide 문장';
  h.fire('editor', 'input');
  h.fire('win', 'pagehide');
  assert.equal(h.timers.size, 0);
  assert.match(h.store.get(key), /합성 pagehide 문장/);

  h.store.clear();
  h.fields.mistakeStatement.value = '합성 beforeunload 문장';
  h.fire('editor', 'input');
  h.fire('win', 'beforeunload');
  assert.equal(h.timers.size, 0);
  assert.match(h.store.get(key), /합성 beforeunload 문장/);
  assert.equal(h.localStore.get('cpaPassTrackerLocalV1'), '{"logs":[],"mistakes":[]}');
});

test('discarding draft cancels pending debounce timer and prevents stale draft recreation', () => {
  const h = createHarness();
  const key = 'CPA_PASS_TRACKER_V73_OX_DRAFT_V1';

  h.fields.mistakeStatement.value = '저장 직전 입력';
  h.fire('editor', 'input');
  assert.equal(h.timers.size, 1);

  h.ctx.v73DiscardDraft();
  assert.equal(h.timers.size, 0, 'pending timer must be cleared on discard');
  assert.equal(h.store.has(key), false);

  h.flushTimers();
  assert.equal(h.store.has(key), false, 'no stale draft recreated after 220ms');
});

test('editing mode never schedules draft save and begin/cancel edit clear pending timers', () => {
  const h = createHarness();
  h.ctx.editingMistakeId = 'M-existing-1';
  h.fields.mistakeStatement.value = '기존 오답 수정 중';
  h.fire('editor', 'input');
  assert.equal(h.timers.size, 0, 'no draft timer scheduled while editing');

  assert.match(html, /function beginMistakeEdit\(id\)\{\s*v73CancelDraftSave\(\);/);
  assert.match(html, /function cancelMistakeEdit\(\)\{\s*v73CancelDraftSave\(\);/);
});
