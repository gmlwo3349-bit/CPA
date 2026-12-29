'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
function block(start, end) {
  const s = html.indexOf(start);
  const e = html.indexOf(end, s + 1);
  assert.ok(s >= 0 && e > s, `missing section: ${start} .. ${end}`);
  return html.slice(s, e);
}

const syncSource = [
  block('function cpaV42NormalizeDeletions(', 'function cpaV42DeleteItem('),
  block('function mergeCloudState(', 'function cpaV79SaveIndicator('),
  block('let sbClient=null,sbUser=null', 'function syncMsg('),
  block('const CLOUD_SAFETY_PREFIX=', 'function cpaV84DB('),
  block('function cpaV28SaveBase(', 'async function cpaV28ApplyMerged('),
  block('const CPA_V34_RETRY_MIN_MS=', 'function cpaV34ProtectBeforeRemote('),
  block('async function cpaV28AutoCheck(', 'window.addEventListener("online",()=>{setTimeout(()=>cpaV28AutoCheck(true)'),
  block('function cloudSafetyOnLocalSave(', 'function cloudSafetyDownloadBackup('),
  block('async function cloudSafetyFetch(', 'async function cloudSafetyApplyRemote('),
  block('let cloudBatchDeadline=', 'document.addEventListener(\'visibilitychange\''),
  block('async function pushCloudState(', 'async function cloudSafetyResolve('),
  block('async function fetchConfirmedServer(', 'function onConfirmedSync(')
].join('\n');

function createHarness(initialPayload, initialRevision = '2026-12-28T00:00:00.000Z') {
  const uid = 'synthetic-user-1';
  let now = Date.parse('2026-12-28T09:00:00.000Z');
  let timerId = 0;
  const timers = new Map();
  const storage = new Map();
  const requests = [];
  let channelCreates = 0;
  let channelRemovals = 0;
  let conflicts = 0;
  let remoteApplied = 0;
  let backupReady = 0;
  let serverRow = initialPayload ? {
    user_id: uid,
    updated_at: initialRevision,
    payload: structuredClone(initialPayload)
  } : null;
  let backupRows = [];
  let forceUpdateMetaOverride = null;

  const localStorage = {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => { storage.set(k, String(v)); },
    removeItem: k => { storage.delete(k); }
  };

  function recordResp(op, table, fields, data) {
    const rawBytes = Buffer.byteLength(JSON.stringify(data === undefined ? null : data), 'utf8');
    requests.push({ op, table, fields, rawBytes });
    return rawBytes;
  }

  function makeClient() {
    return {
      from(table) {
        if (table === 'cpa_tracker_backups') {
          return {
            select(fields) {
              const q = {
                eq() { return q; },
                limit() { return q; },
                async then(resolve) {
                  const data = backupRows.slice(0, 1).map(row =>
                    Object.fromEntries(fields.split(',').map(k => [k.trim(), row[k.trim()]])));
                  recordResp('GET', table, fields, data);
                  resolve({ data, error: null });
                }
              };
              return q;
            },
            insert(row) {
              return {
                select(fields) {
                  return {
                    async single() {
                      const inserted = { id: 'b-' + (backupRows.length + 1), created_at: new Date(now).toISOString(), ...row };
                      backupRows.push(inserted);
                      const resp = { id: inserted.id, created_at: inserted.created_at };
                      recordResp('POST', table, fields, resp);
                      return { data: resp, error: null };
                    }
                  };
                }
              };
            }
          };
        }
        assert.equal(table, 'user_data');
        return {
          select(fields) {
            return {
              eq(col, val) {
                assert.equal(col, 'user_id');
                return {
                  async maybeSingle() {
                    if (!serverRow || serverRow.user_id !== val) {
                      recordResp('GET', table, fields, null);
                      return { data: null, error: null };
                    }
                    const cols = fields.split(',').map(s => s.trim());
                    const out = {};
                    for (const c of cols) out[c] = structuredClone(serverRow[c]);
                    recordResp('GET', table, fields, out);
                    return { data: out, error: null };
                  }
                };
              }
            };
          },
          update(patch) {
            const filters = {};
            const chain = {
              eq(k, v) { filters[k] = v; return chain; },
              select(fields) {
                return {
                  async maybeSingle() {
                    if (!serverRow || serverRow.user_id !== filters.user_id || serverRow.updated_at !== filters.updated_at) {
                      recordResp('PATCH', table, fields, null);
                      return { data: null, error: null };
                    }
                    serverRow = {
                      user_id: serverRow.user_id,
                      payload: structuredClone(patch.payload),
                      updated_at: patch.updated_at
                    };
                    if (forceUpdateMetaOverride) {
                      const override = forceUpdateMetaOverride;
                      forceUpdateMetaOverride = null;
                      recordResp('PATCH', table, fields, override);
                      return { data: override, error: null };
                    }
                    const cols = fields.split(',').map(s => s.trim());
                    const out = {};
                    for (const c of cols) out[c] = structuredClone(serverRow[c]);
                    recordResp('PATCH', table, fields, out);
                    return { data: out, error: null };
                  }
                };
              }
            };
            return chain;
          },
          insert(row) {
            return {
              select(fields) {
                return {
                  async single() {
                    serverRow = structuredClone(row);
                    const cols = fields.split(',').map(s => s.trim());
                    const out = {};
                    for (const c of cols) out[c] = structuredClone(serverRow[c]);
                    recordResp('POST', table, fields, out);
                    return { data: out, error: null };
                  }
                };
              }
            };
          }
        };
      },
      channel() {
        channelCreates++;
        const ch = { on() { return ch; }, subscribe() { return ch; } };
        return ch;
      },
      async removeChannel() { channelRemovals++; }
    };
  }

  const state = structuredClone(initialPayload || {
    logs: [], scores: [], mistakes: [], books: [], plan: {}, examTargets: {},
    yptDaily: [], aiQuestionSets: [], cpaV42Deletions: { mistakes: {}, aiQuestionSets: {} },
    cpaV44Trash: [], yptWeeklyArchive: []
  });

  const cpaV84Store = new Map();
  const client = makeClient();
  const ctx = vm.createContext({
    state,
    localStorage,
    Date: class extends Date {
      constructor(...a) { super(...(a.length ? a : [now])); }
      static now() { return now; }
    },
    setTimeout(fn, ms) { timers.set(++timerId, { fn, at: now + (ms || 0) }); return timerId; },
    clearTimeout(id) { timers.delete(id); },
    navigator: { onLine: true },
    document: {
      hidden: false,
      visibilityState: 'visible',
      getElementById: () => ({ classList: { add() {}, remove() {}, toggle() {} }, textContent: '', checked: false, disabled: false })
    },
    window: {
      cpaV64OnConfirmedSync() { backupReady++; }
    },
    console,
    defaultExamTargets: {},
    initialPlan: {},
    CPA_YPT_WEEKLY_SCREENSHOTS: [],
    cpaV85StorageCorrupt: false,
    cpaV85KnownRaw: '',
    cpaV85HasCurrentState: () => true,
    passwordRecoveryMode: false,
    cpaV84BaseCache: new Map(),
    cpaV84BaseWrites: new Map(),
    async cpaV84Write(k, v) { cpaV84Store.set(k, v); return true; },
    async cpaV84Read(k) { return cpaV84Store.get(k); },
    async cpaV84PrepareStorage() {
      const bk = 'cpaPassTrackerCloudBaseV28:' + uid;
      const saved = cpaV84Store.get('base:' + bk);
      if (saved !== undefined) ctx.cpaV84BaseCache.set(bk, JSON.parse(saved));
    },
    normalizeMistakeDates: x => x,
    cpaV44NormalizeTrash: x => x ?? [],
    v77MapLabels: x => x,
    normalizeExamScoreRecord: x => x,
    v78BackfillAIWrongAnswers() {},
    migrateSubjectLabels: x => x,
    syncMsg() {},
    syncBadge() {},
    cpaV79SaveIndicator() {},
    cloudSafetyStatus() {},
    async cloudSafetyApplyRemote(remote, rev) {
      remoteApplied++;
      ctx.state = structuredClone(remote.payload);
      api.cloudSafetyAcknowledge(remote.payload, rev || remote.updated_at);
      return true;
    },
    async cpaV28ApplyMerged(next, rev, remotePayload) {
      ctx.state = structuredClone(next);
      localStorage.setItem('cpaPassTrackerCloudSafetyV1:' + uid, JSON.stringify({
        userId: uid, revision: rev, fingerprint: api.cloudSafetyFingerprint(remotePayload), at: new Date(now).toISOString()
      }));
      api.cpaV28SaveBase(remotePayload, rev);
      return true;
    },
    localDay: () => '2026-12-28',
    BACKUP_TABLE: 'cpa_tracker_backups',
    busy: false,
    missingTable: false,
    lastGoodPrefix: 'cpaV64CloudBackupDayV71:',
    counts: d => ({ logs: (d.logs || []).length, scores: (d.scores || []).length, mistakes: (d.mistakes || []).length, aiQuestionSets: (d.aiQuestionSets || []).length }),
    setLast() {},
    backupStatus() {},
    notAvailable(e) { throw e; }
  });

  // Bind the VM's own Math once. Repeated global proxy lookups dominate
  // the per-character fingerprint loop on the large synthetic payload.
  const api = vm.runInContext('const Math=globalThis.Math; function account(){return sbUser?.id||null;}\n' + syncSource + `
    ({
      setSession(c, u) { sbClient = c; sbUser = u; },
      clearMemoryCache() { cloudConfirmedRow = null; },
      getMemoryCache() { return cloudConfirmedRow; },
      getPending() { return cloudSafetyPending; },
      clearPending() { cloudSafetyPending = null; },
      cloudSafetyFetch,
      cloudSafetyAcknowledge,
      cloudSafetyFingerprint,
      cloudSafetyMeta,
      cpaV28SaveBase,
      cpaV28LoadBase,
      cpaV28AutoCheck,
      queueCloudSave,
      pushCloudState,
      pullCloudState,
      fetchConfirmedServer,
      snapshot,
      cloudIsLargePayload
    })
  `, ctx);

  api.setSession(client, { id: uid });

  function advance(ms) {
    now += ms;
  }

  function flushTimers(ms) {
    const end = now + ms;
    for (;;) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      const [id, entry] = next;
      timers.delete(id);
      now = entry.at;
      entry.fn();
    }
    now = end;
  }

  return {
    ctx, api, requests, storage, cpaV84Store,
    get serverRow() { return serverRow; },
    set serverRow(v) { serverRow = v; },
    get backupRows() { return backupRows; },
    set backupRows(v) { backupRows = v; },
    set forceUpdateMetaOverride(v) { forceUpdateMetaOverride = v; },
    get channelCreates() { return channelCreates; },
    get channelRemovals() { return channelRemovals; },
    get conflicts() { return conflicts; },
    get remoteApplied() { return remoteApplied; },
    get backupReady() { return backupReady; },
    advance, flushTimers
  };
}

function basePayload(extra = {}) {
  return {
    logs: [{ id: 'log-1', date: '2026-12-28', subject: '재무회계', minutes: 60 }],
    scores: [],
    mistakes: [{ id: 'M-1', subject: '재무회계', text: '합성 지문', answer: 'O', nextReview: '2026-12-29', reviewHistory: [] }],
    books: [],
    plan: {},
    examTargets: {},
    yptDaily: [],
    aiQuestionSets: [],
    cpaV42Deletions: { mistakes: {}, aiQuestionSets: {} },
    cpaV44Trash: [],
    yptWeeklyArchive: [],
    unknownExtension: { preserved: true },
    ...extra
  };
}

test('conditional update returns metadata-only (user_id,updated_at) and never echoes payload', async () => {
  const h = createHarness(basePayload());
  await h.api.pullCloudState(true);
  h.requests.length = 0;

  // Edit local state and push
  h.ctx.state.mistakes[0].reviewHistory.push({ date: '2026-12-28', result: '정답', schedule: 'v72' });
  h.advance(1000);
  const ok = await h.api.pushCloudState();
  assert.equal(ok, true);

  assert.equal(h.requests.length, 2);
  assert.deepEqual(h.requests.map(r => [r.op, r.fields]), [
    ['GET', 'updated_at'],
    ['PATCH', 'user_id,updated_at']
  ]);
  assert.ok(h.requests[1].rawBytes < 200, `expected <200B metadata response, got ${h.requests[1].rawBytes}B`);
  assert.deepEqual(h.serverRow.payload.unknownExtension, { preserved: true });
  assert.equal(h.serverRow.payload.mistakes[0].reviewHistory.length, 1);

  // Idempotent repeat push does zero PATCHes and zero full payload GETs
  h.requests.length = 0;
  assert.equal(await h.api.pushCloudState(), true);
  assert.deepEqual(h.requests.map(r => [r.op, r.fields]), [['GET', 'updated_at']]);
});

test('CAS mismatch and invalid metadata acknowledgments fail closed without silent overwrite', async () => {
  const h = createHarness(basePayload());
  await h.api.pullCloudState(true);

  // Another device updates the server with a new revision
  h.serverRow.updated_at = '2026-12-28T09:05:00.000Z';
  h.serverRow.payload.mistakes.push({ id: 'M-remote', subject: '세법', text: '다른 기기', answer: 'X', nextReview: '2026-12-29', reviewHistory: [] });

  // Local device edits a different question -> 3-way merge succeeds without conflict
  h.ctx.state.mistakes[0].reviewHistory.push({ date: '2026-12-28', result: '오답', schedule: 'v72' });
  h.requests.length = 0;
  await h.api.pushCloudState();
  // Detected mismatch via updated_at probe, fetched full payload, merged both devices' work
  assert.deepEqual(h.requests.map(r => [r.op, r.fields]), [
    ['GET', 'updated_at'],
    ['GET', 'payload,updated_at']
  ]);
  assert.equal(h.api.getPending(), null);
  assert.equal(h.ctx.state.mistakes.length, 2);

  // Conflicting edit on the SAME record triggers conflict protection
  await h.api.pushCloudState();
  h.serverRow.updated_at = '2026-12-28T09:10:00.000Z';
  h.serverRow.payload.mistakes[0].text = 'PC 수정';
  h.ctx.state.mistakes[0].text = 'iPhone 수정';
  assert.equal(await h.api.pushCloudState(), false);
  assert.ok(h.api.getPending() !== null, 'same-record concurrent edit must trigger conflict protection');

  // Invalid metadata response (wrong user_id) rejects acknowledgment
  h.api.clearPending();
  h.ctx.state = structuredClone(h.serverRow.payload);
  await h.api.pullCloudState(false);
  assert.equal(h.api.getPending(), null);
  h.ctx.state.mistakes[0].text = '새 수정';
  h.forceUpdateMetaOverride = { user_id: 'other-user', updated_at: '2026-12-28T09:20:00.000Z' };
  assert.equal(await h.api.pushCloudState(), false);
  assert.ok(h.api.getPending() !== null, 'wrong user_id metadata ack must trigger conflict protection');
});

test('cold start / PWA reopen uses verified IndexedDB baseline + updated_at probe without full download', async () => {
  const h = createHarness(basePayload());
  await h.api.pullCloudState(true);
  // Wait for async cpaV28SaveBase write to IndexedDB store
  await Promise.resolve();
  await Promise.resolve();

  // Simulate PWA reopen (in-memory cloudConfirmedRow wiped, cpaV84BaseCache cleared)
  h.api.clearMemoryCache();
  h.ctx.cpaV84BaseCache.clear();
  h.requests.length = 0;

  await h.api.pullCloudState(true);
  assert.deepEqual(h.requests.map(r => [r.op, r.fields]), [['GET', 'updated_at']]);
  assert.ok(h.api.getMemoryCache() !== null, 'memory cache rehydrated after server revision match');

  // If server actually changed while app was closed, probe triggers full download immediately
  h.api.clearMemoryCache();
  h.ctx.cpaV84BaseCache.clear();
  h.serverRow.updated_at = '2026-12-28T10:00:00.000Z';
  h.serverRow.payload.mistakes.push({ id: 'M-pc', subject: '상법', text: 'PC 추가', answer: 'O', nextReview: '2026-12-29', reviewHistory: [] });
  h.requests.length = 0;

  await h.api.pullCloudState(true);
  assert.deepEqual(h.requests.map(r => [r.op, r.fields]), [
    ['GET', 'updated_at'],
    ['GET', 'payload,updated_at']
  ]);
  assert.equal(h.ctx.state.mistakes.length, 2);

  // Realtime channel is NOT recreated on repeated pulls for the same user/client
  assert.equal(h.channelCreates, 1);
  assert.equal(h.channelRemovals, 0);
});

test('daily cloud backup skips user_data read when today auto backup exists and probes revision otherwise', async () => {
  const h = createHarness(basePayload());
  await h.api.pullCloudState(true);
  h.requests.length = 0;

  // Case 1: today's auto backup already exists (created by other device) -> 0 user_data queries!
  h.backupRows = [{ id: 'b-existing', created_at: '2026-12-28T01:00:00.000Z' }];
  assert.equal(await h.api.snapshot('auto'), true);
  assert.deepEqual(h.requests.map(r => [r.op, r.table]), [['GET', 'cpa_tracker_backups']]);

  // Case 2: no auto backup yet -> probes updated_at only (no 5.52MB full read) and inserts backup
  h.storage.delete('cpaV64CloudBackupDayV71:synthetic-user-1');
  h.backupRows = [];
  h.requests.length = 0;
  assert.equal(await h.api.snapshot('auto'), true);
  assert.deepEqual(h.requests.map(r => [r.op, r.table, r.fields]), [
    ['GET', 'cpa_tracker_backups', 'id,created_at'],
    ['GET', 'user_data', 'updated_at'],
    ['POST', 'cpa_tracker_backups', 'id,created_at']
  ]);
  assert.equal(h.backupRows.length, 1);
});

test('secondary PostgREST paths: incremental timer import, calendar cooldown, single-read timer results, deduped notices', async () => {
  // Verify study timer incremental cursor & intervals
  const timerSrc =
    block('let current=null,revision=0', 'const msg=t=>') +
    '\n' +
    block('async function importCompleted(manual=false)', 'async function reconnect()');
  const timerCalls = [];
  let now = 1_000_000;
  const rows = [
    { session_id: 's1', subject: '재무회계', minutes: 30, parts: [[now - 1800000, now]], created_at: '2026-12-28T01:00:00.000Z' }
  ];
  const timerCtx = vm.createContext({
    Date: { now: () => now, parse: Date.parse },
    state: { logs: [] },
    cloudSafetyPending: null,
    cloudQuotaPaused: () => false,
    client: () => ({
      from(table) {
        assert.equal(table, 'cpa_study_timer_completed');
        let gtCursor = null;
        const q = {
          select() { return q; },
          eq() { return q; },
          order() { return q; },
          limit() { return q; },
          gt(col, val) { gtCursor = [col, val]; return q; },
          async then(resolve) {
            timerCalls.push({ gtCursor });
            const out = gtCursor ? rows.filter(r => r.created_at > gtCursor[1]) : rows;
            resolve({ data: out, error: null });
          }
        };
        return q;
      }
    }),
    user: () => 'u1',
    allocate: () => ({ '2026-12-28': 1800000 }),
    dayOf: () => '2026-12-28',
    save() {},
    msg() {},
    render() {}
  });
  const timerApi = vm.runInContext(timerSrc + '\n({importCompleted})', timerCtx);
  await timerApi.importCompleted(false);
  await timerApi.importCompleted(false);
  await timerApi.importCompleted(true);
  assert.deepEqual(timerCalls, [
    { gtCursor: null },
    { gtCursor: ['created_at', '2026-12-28T01:00:00.000Z'] },
    { gtCursor: null }
  ]);
  assert.equal(timerCtx.state.logs.length, 1);

  // Verify HTML contract for calendar cooldown, timer_results single-read, and notices startup dedupe
  assert.match(html, /const CAL_AUTO_COOLDOWN_MS=120000;/);
  assert.match(html, /const latest=wroteRemote\?await fetchTimerCloud\(\):remote;/);
  assert.match(html, /if\(!force&&lastNoticeLoadAt&&lastNoticeUid===uid&&Date\.now\(\)-lastNoticeLoadAt<600000\)return;/);
  assert.match(html, /if\(client\(\)\)loadPrefs\(\);/);
});

test('P2 quantitative simulation: 325 reviews/day + 4 device switches + 10 reopens stays well under 1GB/30d', async t => {
  // Synthetic >512KB payload triggers the real large-payload batching path (CLOUD_BATCH_MIN_CHARS=524,288)
  // while keeping Node VM runtime fast; we verify both synthetic bytes and exact 5.52MB production scaling.
  const prodPayloadBytes = Math.round(5.52 * 1024 * 1024);
  const simTargetBytes = 600 * 1024;
  const mistakes = Array.from({ length: 50 }, (_, i) => ({
    id: 'M-' + (i + 1),
    subject: '재무회계',
    text: '합성 지문 ' + (i + 1),
    answer: i % 2 === 0 ? 'O' : 'X',
    nextReview: '2026-12-29',
    reviewHistory: [{ date: '2026-12-27', result: '정답', schedule: 'v72' }]
  }));
  const seed = basePayload({ mistakes });
  const padLen = Math.max(0, simTargetBytes - Buffer.byteLength(JSON.stringify(seed), 'utf8'));
  const largePayload = basePayload({ mistakes, syntheticPadding: 'x'.repeat(padLen) });
  const simPayloadBytes = Buffer.byteLength(JSON.stringify(largePayload), 'utf8');
  assert.ok(simPayloadBytes >= 524288, 'synthetic fixture must exceed CLOUD_BATCH_MIN_CHARS (512KB)');

  const settle = async () => {
    for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r));
    await Promise.all([...h.ctx.cpaV84BaseWrites.values()]);
  };

  const h = createHarness(largePayload);
  // Initial sync already established on this device (typical start of day)
  await h.api.pullCloudState(true);
  await settle();
  assert.equal(h.api.cloudIsLargePayload(), true);
  h.requests.length = 0;

  // Simulate 1 full study day:
  // - 325 questions answered in realistic 5-question bursts (~12s/question -> 60s max batching)
  // - 10 PWA/tab reopens on same device (RAM wiped, IndexedDB intact)
  // - 20 visibility/focus auto-checks
  // - 4 actual cross-device switches (other device updated server revision)
  // - 2 manual "클라우드 지금 저장" checks
  // - 1 daily auto backup on Device A + 1 daily auto backup check on Device B
  for (let q = 0; q < 325; q++) {
    h.ctx.state.mistakes[q % 50].reviewHistory.push({ date: '2026-12-28', result: '정답', schedule: 'v72' });
    h.api.queueCloudSave();
    h.flushTimers(12000);
    if (q % 5 === 4) await settle();
    if (q === 80 || q === 160 || q === 240 || q === 310) {
      h.flushTimers(60000);
      await settle();
      h.serverRow.updated_at = new Date(Date.parse(h.serverRow.updated_at) + 5000).toISOString();
      h.serverRow.payload = structuredClone(h.ctx.state);
      h.api.clearMemoryCache();
      h.ctx.cpaV84BaseCache.clear();
      await h.api.pullCloudState(true);
      await settle();
    }
    if (q % 32 === 15) {
      h.flushTimers(60000);
      await settle();
      h.api.clearMemoryCache();
      h.ctx.cpaV84BaseCache.clear();
      await h.api.pullCloudState(true);
      await settle();
    }
    if (q % 16 === 8) {
      await h.api.cpaV28AutoCheck(false);
      await settle();
    }
  }
  // Flush final pending write
  h.flushTimers(60000);
  await settle();

  // 2 manual "클라우드 지금 저장" checks (live probe)
  await h.api.pullCloudState(true);
  await h.api.pullCloudState(true);
  await settle();

  // Daily auto backup (Device A creates it; Device B sees existing)
  await h.api.snapshot('auto');
  h.storage.delete('cpaV64CloudBackupDayV71:synthetic-user-1');
  await h.api.snapshot('auto');

  const fullGets = h.requests.filter(r => r.op === 'GET' && r.fields === 'payload,updated_at');
  const revProbes = h.requests.filter(r => r.op === 'GET' && r.fields === 'updated_at');
  const patches = h.requests.filter(r => r.op === 'PATCH');
  const metadataBytes = h.requests
    .filter(r => !(r.op === 'GET' && r.fields === 'payload,updated_at'))
    .reduce((sum, r) => sum + r.rawBytes, 0);

  // Exact production-scaled user_data response bytes (5.52MB per full GET + measured metadata bytes)
  const scaledDayRawBytes = fullGets.length * prodPayloadBytes + metadataBytes;

  // Baseline comparisons on the exact same 325-question day (5.52MB payload):
  // Pre-V206.0.1: ~325 GETs + ~325 PATCH payload echoes + 10 reopen GETs + 4 switch GETs + 2 backup GETs
  const preV206FullTransfers = 325 * 2 + 10 + 4 + 2;
  const preV206RawBytes = preV206FullTransfers * prodPayloadBytes;
  // V206.0.1 alone: batched PATCH echoes + 5-min TTL expiries (~36 in 3h) + 10 reopens + 4 switches + 2 backups
  const v20601FullTransfers = patches.length + 36 + 10 + 4 + 2;
  const v20601RawBytes = v20601FullTransfers * prodPayloadBytes;

  assert.equal(fullGets.length, 4, `expected exactly 4 full GETs (1 per device switch), got ${fullGets.length}`);
  assert.ok(patches.length > 0 && patches.length < 180, `expected coalesced writes (got ${patches.length})`);
  assert.ok(patches.every(r => r.fields === 'user_id,updated_at' && r.rawBytes < 200));
  assert.ok(revProbes.every(r => r.rawBytes < 120));
  const backups = h.requests.filter(r => r.table === 'cpa_tracker_backups');
  assert.deepEqual(backups.map(r => r.op), ['GET', 'POST', 'GET']);
  assert.ok(backups.every(r => r.fields === 'id,created_at' && r.rawBytes < 200));

  const dayRawMB = scaledDayRawBytes / (1024 * 1024);
  const monthRawGB = (dayRawMB * 30) / 1024;
  // Estimated HTTP gzip transfer (~31% ratio calibrated to 2026-12-26 measured 1.228GB)
  const monthGzipGB = monthRawGB * 0.31;
  t.diagnostic(`Synthetic day: ${fullGets.length} full reads, ${revProbes.length} probes, ${patches.length} updates, ${metadataBytes} metadata bytes. At 5.52 MiB per read: ${(dayRawMB*30).toFixed(2)} MiB raw over 30 days.`);

  assert.ok(monthRawGB < 1.0, `even raw uncompressed 30d user_data egress should be < 1.0GB, got ${monthRawGB.toFixed(3)}GB`);
  assert.ok(monthGzipGB < 0.35, `estimated gzip 30d user_data egress should be < 0.35GB, got ${monthGzipGB.toFixed(3)}GB`);
  assert.ok(scaledDayRawBytes < preV206RawBytes * 0.01, 'must cut user_data PostgREST egress by >99% vs pre-V206.0.1');
  assert.ok(scaledDayRawBytes < v20601RawBytes * 0.05, 'must cut user_data PostgREST egress by >95% vs V206.0.1');
});
