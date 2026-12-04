const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const section = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const source = [
  section('function cpaV42NormalizeDeletions(', 'function cpaV42DeleteItem('),
  section('function mergeCloudState(', 'function cpaV79SaveIndicator('),
  section('const CLOUD_SAFETY_PREFIX=', 'function cpaV84DB('),
  section('function cpaV34PendingLocal(', 'function cpaV34Paint('),
  section('function cloudSafetyAcknowledge(', 'function cloudSafetyConflict('),
  section('async function pushCloudState(', 'async function pullCloudState('),
  section('async function fetchConfirmedServer(', 'async function snapshot(mode)')
].join('\n');

test('legacy cloud fields stay pending until a conditional upload is confirmed', async () => {
  const legacy = {logs: [], scores: [], books: [], plan: {}, examTargets: {}, cpaV42Deletions: {mistakes: {}, aiQuestionSets: {}}, cpaV44Trash: [], aiQuestionSets: [], yptWeeklyArchive: [['2026-11-23', 60]]};
  const state = {...legacy, mistakes: [{id: 'synthetic', nextReview: '2026-12-08', reviewHistory: [{date: '2026-12-04', result: '정답', schedule: 'v72'}]}], futureExtension: {flag: true}};
  const rows = new Map();
  const localStorage = {getItem: key => rows.get(key), setItem: (key, value) => rows.set(key, value)};
  const uid = 'synthetic-user';
  const revision = '2026-12-04T00:00:00.000Z';
  const row = {payload: legacy, updated_at: revision};
  let writes = 0;
  let readyForBackup = 0;
  let omitOnWrite = false;
  let conflicts = 0;
  const sbClient = {from: () => ({
    select: () => ({eq: () => ({maybeSingle: async () => ({data: row, error: null})})}),
    update: (update) => {
      const filters = [];
      const expectedRevision = row.updated_at;
      return {eq(key, value) { filters.push([key, value]); return this; }, select() { return this; }, async maybeSingle() {
        assert.deepEqual(filters, [['user_id', uid], ['updated_at', expectedRevision]]);
        writes++;
        Object.assign(row, structuredClone(update));
        if (omitOnWrite) delete row.payload.mistakes;
        return {data: row, error: null};
      }};
    }
  })};
  rows.set('cpaPassTrackerCloudSafetyV1:' + uid, JSON.stringify({userId: uid, revision}));
  const context = vm.createContext({state, sbUser: {id: uid}, sbClient, account: () => uid, row, localStorage,
    defaultExamTargets: {}, initialPlan: {}, CPA_YPT_WEEKLY_SCREENSHOTS: [], cpaV85StorageCorrupt: false,
    cpaV85HasCurrentState: () => true,
    passwordRecoveryMode: false, applyingCloud: false, normalizeMistakeDates: x => x, cpaV44NormalizeTrash: x => x ?? [],
    v77MapLabels: x => x, normalizeExamScoreRecord: x => x, v78BackfillAIWrongAnswers() {}, cpaV28SaveBase() {},
    cpaV34ClearRetry() {}, cloudSafetyStatus() {}, syncBadge() {}, syncMsg() {}, cpaV79SaveIndicator() {},
    cloudSafetyConflict() { conflicts++; },
    navigator: {onLine: true}, cpaV34ScheduleRetry(error) { throw error; },
    cloudSafetyFetch: async () => row, document: {getElementById: () => ({classList: {add() {}}})},
    window: {cpaV64OnConfirmedSync() { readyForBackup++; }}
  });
  const api = vm.runInContext(source + '\n({cpaV28RemoteMatches, cloudSafetyAcknowledge, cpaV34PendingLocal, fetchConfirmedServer, pushCloudState})', context);
  assert.equal(api.cloudSafetyAcknowledge(legacy, revision), false);
  assert.equal(api.cpaV28RemoteMatches(state, {...state, mistakes: null}), false);
  assert.equal(api.cpaV34PendingLocal(), true);
  assert.equal(readyForBackup, 0);
  await assert.rejects(api.fetchConfirmedServer(), /일치하지/);
  assert.equal(await api.pushCloudState(), true);
  assert.equal(writes, 1);
  assert.equal(api.cpaV34PendingLocal(), false);
  assert.equal(readyForBackup, 1);
  const backup = await api.fetchConfirmedServer();
  assert.equal(JSON.stringify(backup.payload), JSON.stringify(state));
  assert.equal(await api.pushCloudState(), true);
  assert.equal(writes, 1);
  omitOnWrite = true;
  const confirmedBeforeIncompleteWrite = readyForBackup;
  state.mistakes.push({id: 'new-review'});
  assert.equal(await api.pushCloudState(), false);
  assert.equal(writes, 2);
  assert.equal(conflicts, 1);
  assert.equal(api.cpaV34PendingLocal(), true);
  assert.equal(readyForBackup, confirmedBeforeIncompleteWrite);
});
