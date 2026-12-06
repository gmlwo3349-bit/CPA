const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const scriptSrc = fs.readFileSync(path.join(__dirname, '../assets/v1287-analytics.js'), 'utf8');

function localDate(daysBack) {
  const d = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - daysBack, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function mountAnalytics(state, autoFrom) {
  const plot = { innerHTML: '' };
  const container = { className: '', id: '', style: {}, classList: { add() {} }, setAttribute() {}, append() {}, addEventListener() {}, querySelector: () => null };
  const home = { classList: { contains: () => false }, querySelector: sel => (sel === '.cpa-viz-home-plot' ? plot : null) };
  const root = { classList: { contains: () => true }, insertBefore() {} };
  const map = { analytics: root, cpaV126Core: {}, dashboard: home, cpaVizHome: home };
  const document = {
    getElementById: id => map[id] || null,
    querySelector: () => null,
    createElement: () => ({ ...container })
  };
  const window = { matchMedia: () => ({ matches: true }), addEventListener() {} };
  const context = vm.createContext({
    state,
    ...(autoFrom ? {YPT_DAILY_AUTO_FROM:autoFrom} : {}),
    window,
    document,
    MutationObserver: class { observe() {} },
    requestAnimationFrame: fn => fn(),
    v77Subject: s => ({ '일반경영': '경영학', '고급회계': '재무회계' }[String(s || '').trim()] || String(s || '').trim())
  });
  vm.runInContext(scriptSrc, context);
  return { summary: window.CPA_V1287_HOME_SUMMARY, plot };
}

test('home dual chart uses yptDaily without double-counting logs and excludes unrecorded days from average', () => {
  const d0 = localDate(0); // yptDaily = 6.0h, logs = 4.0h -> must use 6.0h (not 10.0h)
  const d2 = localDate(2); // no yptDaily, logs = 3.0h -> must fall back to 3.0h
  // d1, d3, d4, d5, d6 unrecorded -> must not count in recordedCount or average
  const state = {
    yptDaily: [{ date: d0, seconds: 6 * 3600 }],
    logs: [
      { date: d0, subject: '세법', minutes: 120 },
      { date: d0, subject: '재무회계', minutes: 120 },
      { date: d2, subject: '기업법', minutes: 180 }
    ],
    mistakes: []
  };
  const { summary, plot } = mountAnalytics(state);
  const data = summary.computeHomeDualData(state);
  assert.equal(data.recordedCount, 2);
  assert.equal(Number(data.totalHours.toFixed(2)), 9);
  assert.equal(Number(data.avgHours.toFixed(2)), 4.5);
  assert.ok(plot.innerHTML.includes('총 9.0h · 평균 4.5h'));
  assert.ok(plot.innerHTML.includes('cpa-viz-dual-line'));
  assert.ok(plot.innerHTML.includes('cpa-viz-dual-donut'));
});

test('home subject donut aggregates only actual 7-day subject logs, normalizes aliases, and never fabricates from YPT', () => {
  const d0 = localDate(0);
  const d1 = localDate(1);
  const d10 = localDate(10); // outside 7-day window -> excluded
  const state = {
    yptDaily: [{ date: d0, seconds: 10 * 3600 }, { date: d1, seconds: 8 * 3600 }],
    logs: [
      { date: d0, subject: '일반경영', minutes: 180 }, // 3.0h -> 경영학
      { date: d1, subject: '상법', minutes: 60 },      // 1.0h -> 기업법
      { date: d10, subject: '세법', minutes: 600 }     // excluded
    ],
    mistakes: []
  };
  const { summary, plot } = mountAnalytics(state);
  const data = summary.computeHomeDualData(state);
  // Total subject hours = 4.0h (NOT 18.0h from yptDaily)
  assert.equal(Number(data.subjectTotalHours.toFixed(2)), 4);
  assert.equal(
    JSON.stringify(data.subjectItems.map(x => ({ subject: x.subject, hours: x.hours, pct: x.pct }))),
    JSON.stringify([
      { subject: '경영학', hours: 3, pct: 75 },
      { subject: '기업법', hours: 1, pct: 25 }
    ])
  );
  assert.ok(plot.innerHTML.includes('4.0h'));
  assert.ok(plot.innerHTML.includes('경영학'));
  assert.ok(plot.innerHTML.includes('75%'));
});

test('home subject donut renders empty state when 7-day subject logs are absent even if yptDaily exists', () => {
  const state = {
    yptDaily: [{ date: localDate(0), seconds: 7 * 3600 }],
    logs: [],
    mistakes: []
  };
  const { summary, plot } = mountAnalytics(state);
  const data = summary.computeHomeDualData(state);
  assert.equal(data.subjectTotalHours, 0);
  assert.equal(data.subjectItems.length, 0);
  assert.ok(plot.innerHTML.includes('최근 7일 과목별 기록이 없습니다.'));
});


test('Daily chart excludes pre-cutoff subject logs but preserves actual daily totals',()=>{
 const d0=localDate(0),d1=localDate(1),d2=localDate(2);
 const state={yptDaily:[{date:d2,seconds:7200}],logs:[{date:d0,subject:'세법',minutes:60},{date:d1,subject:'세법',minutes:90},{date:d2,subject:'세법',minutes:100}],mistakes:[]};
 const {summary}=mountAnalytics(state,d0);
 const data=summary.computeHomeDualData(state);
 assert.equal(data.totalHours,3);
 assert.equal(data.recordedCount,2);
 assert.equal(data.days.find(x=>x.date===d1).recorded,false);
 assert.equal(data.subjectTotalHours,250/60);
});
