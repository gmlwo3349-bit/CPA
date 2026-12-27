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

test('D1: dynamic inline onclick handlers removed from logs, scores, and YPT tables and outputs are escaped', () => {
  assert.doesNotMatch(html, /onclick="delete(?:Log|Score|YptTotal)\(/);
  assert.match(html, /data-delete-log-id="\$\{esc\(x\.id\)\}"/);
  assert.match(html, /data-delete-score-id="\$\{esc\(s\.id\)\}"/);
  assert.match(html, /data-delete-ypt-id="\$\{esc\(x\.id\)\}"/);

  const elements = new Map();
  const listeners = new Map();
  function getEl(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id,
        innerHTML: '',
        textContent: '',
        value: '',
        addEventListener(type, fn) { listeners.set(`${id}:${type}`, fn); }
      });
    }
    return elements.get(id);
  }

  const escFn = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const src = [
    block('function renderLogs(){', 'function renderBooks(){'),
    block('function renderScores(){', 'function updateScoreMax(){'),
    block('function renderSubTargets(){', 'document.getElementById("saveSubTargets").onclick='),
    block('function renderScoreTrendChart(){', 'function renderCharts('),
    block('function renderPlan(){', 'let calDate=')
  ].join('\n');

  const deleted = [];
  const ctx = vm.createContext({
    document: { getElementById: getEl },
    window: {},
    esc: escFn,
    setStudyMarkup(el, markup) { el.innerHTML = markup; },
    chartEmpty: m => m,
    subjects: ['경영학', '경제학', '재무관리', '재무회계', '정부회계', '원가관리회계', '상법', '세법'],
    examSubjects: ['경영학', '경제원론', '기업법', '세법개론', '회계학'],
    examMax: { '경영학': 80, '경제원론': 80, '기업법': 100, '세법개론': 100, '회계학': 150 },
    defaultExamTargets: { '경영학': 64, '경제원론': 64, '기업법': 64, '세법개론': 64, '회계학': 110 },
    subjectWeights: { '경영학': 24, '재무관리': 16, '재무회계': 35, '정부회계': 5, '원가관리회계': 10 },
    subjectMax: { '경영학': 48, '재무관리': 32, '재무회계': 105, '정부회계': 15, '원가관리회계': 30 },
    initialSubTargets: { '경영학': 38.4, '재무관리': 25.6, '재무회계': 77, '정부회계': 11, '원가관리회계': 22 },
    deleteLog: id => deleted.push(['log', id]),
    deleteScore: id => deleted.push(['score', id]),
    state: {
      logs: [{
        id: "l1');alert(1);//",
        date: '2026-12-28<img src=x onerror=alert(1)>',
        subject: '재무회계',
        minutes: '<svg onload=alert(1)>',
        questions: '<img src=x onerror=alert(2)>',
        correct: '<img src=x onerror=alert(3)>',
        type: '이론',
        memo: '<script>alert(4)</script>'
      }],
      scores: [{
        id: "s1');alert(1);//",
        date: '2026-12-28"><img src=x onerror=alert(1)>',
        subject: '경영학',
        kind: '동형',
        score: '<img src=x onerror=alert(5)>',
        max: 80,
        time: '<img src=x onerror=alert(6)>',
        memo: '<b>x</b>',
        examRound: '<svg onload=alert(7)>'
      }],
      examTargets: { '경영학': '<img src=x onerror=alert(8)>', '회계학': 110 },
      subTargets: { '경영학': '<img src=x onerror=alert(9)>' },
      plan: { '경영학': '<img src=x onerror=alert(10)>' }
    }
  });

  vm.runInContext(src + '\nrenderLogs();renderScores();renderSubTargets();renderScoreTrendChart();renderPlan();', ctx);

  for (const id of ['logsTable', 'scoresTable', 'subTargetEditor', 'scoreTrendChart', 'planTable']) {
    const out = getEl(id).innerHTML;
    const withoutAttrValues = out.replace(/"[^"]*"/g, '""');
    assert.doesNotMatch(withoutAttrValues, /<img\b|<script\b|<[a-z][^>]*\bon(?:error|load|click)\s*=/i, `XSS sink leaked in #${id}`);
  }

  // Verify delegated delete handlers work cleanly
  listeners.get('logsTable:click')({ target: { closest: () => ({ dataset: { deleteLogId: "l1');alert(1);//" } }) } });
  listeners.get('scoresTable:click')({ target: { closest: () => ({ dataset: { deleteScoreId: "s1');alert(1);//" } }) } });
  assert.deepEqual(deleted, [
    ['log', "l1');alert(1);//"],
    ['score', "s1');alert(1);//"]
  ]);
});

test('D3: isForbiddenSupabaseSecretKey blocks service_role and sb_secret_ while allowing anon and sb_publishable_', () => {
  const fnSrc = block('function isForbiddenSupabaseSecretKey(', 'async function teardownCloudChannel(');
  const ctx = vm.createContext({ atob: s => Buffer.from(s, 'base64').toString('binary') });
  const isForbidden = vm.runInContext(fnSrc + '\nisForbiddenSupabaseSecretKey', ctx);

  const jwtOf = payload => 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
    Buffer.from(JSON.stringify(payload)).toString('base64url') + '.sig';

  assert.equal(isForbidden('sb_secret_synthetic_key_value'), true);
  assert.equal(isForbidden('SB_SECRET_UPPER'), true);
  assert.equal(isForbidden(jwtOf({ role: 'service_role', iss: 'supabase' })), true);
  assert.equal(isForbidden(jwtOf({ role: 'supabase_admin' })), true);
  assert.equal(isForbidden(jwtOf({ role: 'postgres' })), true);

  assert.equal(isForbidden(jwtOf({ role: 'anon', iss: 'supabase' })), false);
  assert.equal(isForbidden('sb_publishable_synthetic_key_value'), false);
  assert.equal(isForbidden(''), false);
});

test('D2 & D5: SIGNED_OUT, logout, and account switch clear session/channels/timers while preserving local state', async () => {
  const src = [
    block('let sbClient=null,sbUser=null', 'function syncMsg('),
    block('const CLOUD_SAFETY_PREFIX=', 'function cloudSafetyKey('),
    block('const CPA_V34_RETRY_MIN_MS=', 'function cpaV34ProtectBeforeRemote('),
    block('function isForbiddenSupabaseSecretKey(', 'async function requestPasswordReset(')
  ].join('\n');

  const storage = new Map();
  storage.set('cpaPassTrackerLocalV1', 'LOCAL_UNSENT_DATA_MUST_STAY');
  const removedChannels = [];
  let signOutCalls = 0;
  let authEvents = 0;
  let pullCalls = 0;
  let createCalls = 0;
  let authListener = null;
  const messages = [];
  const badges = [];
  const elements = new Map([
    ['sbUrl', { value: 'https://synthetic.supabase.co' }],
    ['sbKey', { value: 'sb_publishable_synthetic_ok' }],
    ['sbEmail', { value: 'u2@synthetic.test' }],
    ['sbPassword', { value: 'synthetic-pass' }],
    ['cloudSafetyDecision', { classList: { add() {}, remove() {}, toggle() {} } }],
    ['cpaV34SyncHealth', { classList: { add() {}, remove() {}, toggle() {} } }],
    ['cpaV34HealthTitle', { textContent: '' }],
    ['cpaV34HealthDetails', { textContent: '' }]
  ]);

  const fakeClient = {
    auth: {
      onAuthStateChange(fn) { authListener = fn; },
      async getSession() { return { data: { session: { user: { id: 'user-a' } } }, error: null }; },
      async signInWithPassword() { return { data: { session: { user: { id: 'user-b' } }, user: { id: 'user-b' } }, error: null }; },
      async signOut() { signOutCalls++; return { error: null }; }
    },
    async removeChannel(ch) { removedChannels.push(ch); }
  };

  const timers = new Map();
  let nextTid = 0;
  const ctx = vm.createContext({
    SB_CFG_KEY: 'cpaPassTrackerSupabaseConfigV1',
    passwordRecoveryMode: false,
    recoveryLinkError: null,
    recoveryCallbackPresent: false,
    recoverySessionReady: false,
    recoveryAuthenticatedEmail: '',
    state: { logs: [{ id: 'unsent-local' }], mistakes: [{ id: 'm1' }] },
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, String(v))
    },
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    navigator: { onLine: true },
    document: { hidden: false, getElementById: id => elements.get(id) || null },
    window: {
      supabase: { createClient() { createCalls++; return fakeClient; } },
      dispatchEvent(ev) { if (ev?.type === 'cpa:auth-updated') authEvents++; }
    },
    Event: class { constructor(type) { this.type = type; } },
    cpaV84BaseCache: new Map([['base-a', { revision: 'r1' }]]),
    cloudSafetyMeta: () => ({}),
    cloudSafetyFingerprint: () => 'fp',
    cloudSafetyStatus() {},
    cpaV79SaveIndicator() {},
    cpaV85StorageCorrupt: false,
    syncMsg: m => messages.push(m),
    syncBadge: b => badges.push(b),
    async pullCloudState() { pullCalls++; },
    setTimeout(fn, ms) { timers.set(++nextTid, { fn, ms }); return nextTid; },
    clearTimeout(id) { timers.delete(id); },
    Date,
    console
  });

  const api = vm.runInContext(src + `
    ({
      connectSupabase, authAction, clearCloudAuthSession, cpaV34ScheduleRetry,
      setChannel(ch) { sbChannel = ch; sbChannelClient = sbClient; sbChannelUid = sbUser?.id || null; },
      setSaveTimer() { cloudSaveTimer = setTimeout(() => {}, 5000); },
      getState() {
        return {
          sbUser, sbChannel, cloudConfirmedRow, cloudSaveTimer,
          cpaV34RetryTimer, cpaV34RetryDeferred, baseCacheSize: cpaV84BaseCache.size
        };
      }
    })
  `, ctx);

  // D3: secret key blocked before storage/client creation and never echoed in syncMsg
  elements.get('sbKey').value = 'sb_secret_NEVER_LOG_THIS_VALUE';
  await api.connectSupabase();
  assert.equal(createCalls, 0);
  assert.equal(storage.has('cpaPassTrackerSupabaseConfigV1'), false);
  assert.ok(messages.every(m => !m.includes('NEVER_LOG_THIS_VALUE')));

  // Normal publishable key connects cleanly
  elements.get('sbKey').value = 'sb_publishable_synthetic_ok';
  await api.connectSupabase();
  assert.equal(createCalls, 1);
  assert.equal(api.getState().sbUser.id, 'user-a');

  // D2: SIGNED_OUT clears user, channel, timers, cache while preserving local state
  api.setChannel({ id: 'ch-1' });
  api.setSaveTimer();
  api.cpaV34ScheduleRetry(new Error('500'));
  authListener('SIGNED_OUT', null);
  await new Promise(r => setImmediate(r));

  const afterSignOut = api.getState();
  assert.equal(afterSignOut.sbUser, null);
  assert.equal(afterSignOut.sbChannel, null);
  assert.equal(afterSignOut.cloudConfirmedRow, null);
  assert.equal(afterSignOut.cloudSaveTimer, null);
  assert.equal(afterSignOut.cpaV34RetryTimer, null);
  assert.equal(afterSignOut.baseCacheSize, 0);
  assert.equal(removedChannels.length, 1);
  assert.equal(storage.get('cpaPassTrackerLocalV1'), 'LOCAL_UNSENT_DATA_MUST_STAY');
  assert.equal(ctx.state.logs[0].id, 'unsent-local');

  // D5: Account switch to user-b clears prior state cleanly
  ctx.cpaV84BaseCache.set('stale-key', { revision: 'old' });
  await api.authAction('login');
  assert.equal(api.getState().sbUser.id, 'user-b');
  assert.equal(ctx.cpaV84BaseCache.size, 0);
  assert.ok(pullCalls >= 2);

  // Explicit logout calls signOut + removes channel
  api.setChannel({ id: 'ch-2' });
  await api.clearCloudAuthSession('로그아웃', '기기 내 저장', '로그아웃됨', true);
  assert.equal(signOutCalls, 1);
  assert.equal(removedChannels.length, 2);
  assert.equal(storage.get('cpaPassTrackerLocalV1'), 'LOCAL_UNSENT_DATA_MUST_STAY');
  assert.ok(authEvents >= 3);
});

test('D4 & D6: legacy import routes through safe preview restore and hidden retry enters deferred state', () => {
  // D4 contract: #importFile checks 40MB size limit and delegates to cpaV64PreviewRestore
  const importSrc = block('document.getElementById("importFile").onchange=', 'const SB_CFG_KEY=');
  assert.match(importSrc, /40\*1024\*1024/);
  assert.match(importSrc, /window\.cpaV64PreviewRestore/);
  assert.doesNotMatch(importSrc, /\bstate\s*=\s*migrateSubjectLabels/);

  // D6: hidden tab retry sets cpaV34RetryDeferred and displays deferred status; forced manual retry kept
  assert.match(html, /cloudQuotaUntil=0;cpaV34ClearRetry\(\);cpaV28AutoCheck\(true,true\);/);

  const retrySrc = block('const CPA_V34_RETRY_MIN_MS=', 'function cpaV34ProtectBeforeRemote(');
  const titleEl = { textContent: '' };
  const detailsEl = { textContent: '' };
  const panelEl = { classList: { toggle() {} } };
  let scheduledFn = null;
  const ctx = vm.createContext({
    sbClient: {},
    sbUser: { id: 'u1' },
    passwordRecoveryMode: false,
    cloudSafetyPending: null,
    cloudQuotaPaused: () => false,
    cloudQuotaUntil: 0,
    cloudSafetyBusy: false,
    cpaV28Checking: false,
    cloudSafetyLastChecked: '',
    cpaV85StorageCorrupt: false,
    cloudSafetyMeta: () => ({}),
    cloudSafetyFingerprint: () => 'fp',
    state: {},
    navigator: { onLine: true },
    document: {
      hidden: true,
      getElementById: id => ({ cpaV34SyncHealth: panelEl, cpaV34HealthTitle: titleEl, cpaV34HealthDetails: detailsEl }[id] || null)
    },
    setTimeout(fn) { scheduledFn = fn; return 1; },
    clearTimeout() { scheduledFn = null; },
    Date,
    cpaV28AutoCheck: async () => { throw new Error('must not run while hidden'); }
  });

  const api = vm.runInContext(retrySrc + '\n({cpaV34ScheduleRetry, getDeferred: () => cpaV34RetryDeferred})', ctx);
  api.cpaV34ScheduleRetry(new Error('HTTP 500'));
  assert.equal(titleEl.textContent, '동기화 재시도 예약');
  assert.ok(typeof scheduledFn === 'function');
  scheduledFn();
  assert.equal(api.getDeferred(), true);
  assert.equal(titleEl.textContent, '화면 복귀 시 재시도 대기');
  assert.match(detailsEl.textContent, /HTTP 500/);
});
