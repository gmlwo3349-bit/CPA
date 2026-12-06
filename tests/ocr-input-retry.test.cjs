const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const take = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const parseTime = vm.runInNewContext(take('function normalizeOcrTimeText', 'const status=t=>') + '\ngetTime');

test('valid YPT time values are parsed and invalid partial matches are rejected', () => {
  for (const [label, minutes] of [['세법 01:59:59', 120], ['경제학 1：05', 65], ['상법 2시간 10분', 130], ['35분', 35], ['24:00', 1440]]) {
    assert.equal(parseTime(label), minutes, label);
  }
  for (const label of ['1:60', '01:05:60', '24:00:01', '25:00', '01:30:20:05', '2시간 90분', '1441분', '-1:00', '1.5시간']) {
    assert.equal(parseTime(label), null, label);
  }
});

test('a failed OCR download removes the script and later clicks can start a new download', async () => {
  const scripts = [];
  const window = {};
  const document = {
    createElement: () => ({dataset: {}, remove() { this.removed = true; }}),
    head: {append: script => scripts.push(script)}
  };
  const load = vm.runInNewContext(take('let ocrLibraryPromise=', "$('yptReadImage').onclick=") + '\nloadOCR', {window, document});
  const first = load();
  assert.equal(load(), first);
  scripts[0].onerror();
  await assert.rejects(first, /다운로드 실패/);
  assert.equal(scripts[0].removed, true);
  const second = load();
  assert.equal(scripts.length, 2);
  window.Tesseract = {recognize() {}};
  scripts[1].onload();
  await second;
  await load();
  assert.equal(scripts.length, 2);
});
