const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const take = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const merge = vm.runInNewContext([
  take('function cpaV42NormalizeDeletions(', 'function cpaV42DeleteItem('),
  take('function cpaV28Stable(', 'function cpaV84DB('),
  take('function cpaV28Merge(', '/* v83: an iPhone'),
  'cpaV28Merge'
].join('\n'));

const capture = {id: 'pc', date: '2026-12-04', subject: '세법', minutes: 60, source: '열품타 캡처'};
const phone = {...capture, id: 'phone'};
const base = {logs: []};

test('equal PC and phone captures collapse to one deterministic ID and 60 minutes', () => {
  for (const [left, right] of [[capture, phone], [phone, capture]]) {
    const {logs} = merge(base, {logs: [left]}, {logs: [right]});
    assert.equal(logs.map(row => row.id).join(','), 'pc');
    assert.equal(logs.reduce((minutes, row) => minutes + row.minutes, 0), 60);
  }
});

test('different capture data and preexisting same-device duplicates require review', () => {
  assert.equal(merge(base, {logs: [capture]}, {logs: [{...phone, minutes: 90}]}), null);
  assert.equal(merge(base, {logs: [capture]}, {logs: [{...phone, extension: 'keep'}]}), null);
  assert.equal(merge(base, {logs: [capture, phone]}, {logs: []}), null);
  assert.equal(merge({logs: [capture]}, {logs: [capture, phone]}, {logs: [capture]}), null);
});

test('manual logs and captures for another date or subject are preserved', () => {
  for (const row of [{...phone, source: 'manual'}, {...phone, date: '2026-12-05'}, {...phone, subject: '경제학'}]) {
    assert.equal(merge(base, {logs: [capture]}, {logs: [row]}).logs.length, 2);
  }
});
