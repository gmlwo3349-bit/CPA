'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

const base = 'http://127.0.0.1:8765';
const output = process.env.CPA_CAPTURE_DIR;
const baseline = process.env.CPA_BASELINE === '1';
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)].toFixed(1);

async function check(browser, width) {
 const context = await browser.newContext({
  viewport: { width, height: width === 390 ? 844 : 900 },
  hasTouch: width === 390, serviceWorkers: 'block', reducedMotion: 'reduce'
 });
 await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
 const page = await context.newPage();
 const startup = [], navigation = [], rendering = [];
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 try {
  for (let run = 0; run < 5; run++) {
   await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
   await page.waitForSelector('body.cpa-v128-app #dashboard:not(.hidden)');
   startup.push(await page.evaluate(() => performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
  }
  const tabs = await page.locator('#tabs button[data-tab]').evaluateAll(nodes => nodes.map(node => node.dataset.tab));
  assert.deepEqual([...tabs].sort(), [
   'aiQuestions', 'analytics', 'bookCatalog', 'books', 'calendar', 'daily',
   'dashboard', 'mistakes', 'scores', 'timer', 'yptTotal'
  ]);
  for (let run = 0; run < (output ? 5 : 1); run++) {
   for (const tab of tabs) {
    const timings = await page.evaluate(async id => {
     const start = performance.now();
     document.querySelector('#tabs button[data-tab="' + id + '"]').click();
     await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
     const navigated = performance.now();
     window.renderAll();
     return [navigated - start, performance.now() - navigated];
    }, tab);
    navigation.push(timings[0]);
    rendering.push(timings[1]);
    if (run !== 0) continue;
    assert.equal(await page.locator('#' + tab).isVisible(), true, tab);
    const geometry = await page.evaluate(id => {
     const visible = element => element.getClientRects().length && getComputedStyle(element).visibility === 'visible';
     const controls = [...document.querySelectorAll('#cpaP3GroupTabs button, .mobile-quick-nav button, #tabs button')].filter(visible);
     const boxes = controls.map(element => element.getBoundingClientRect());
     const main = document.querySelector('main').getBoundingClientRect();
     const view = document.getElementById(id).getBoundingClientRect();
     const tools = [...document.querySelectorAll('#mistakes .cpa-v128-actions > button.cpa-icon-action')].filter(visible);
     const misalignedTools = tools.some(button => {
      const box = button.getBoundingClientRect();
      const icon = button.querySelector('svg')?.getBoundingClientRect();
      return !button.getAttribute('aria-label') || !icon ||
       Math.abs(box.width - 44) > 1 || Math.abs(box.height - 44) > 1 ||
       Math.abs(box.left + box.width / 2 - icon.left - icon.width / 2) > 1 ||
       Math.abs(box.top + box.height / 2 - icon.top - icon.height / 2) > 1;
     });
     const overlaps = boxes.some((a, i) => boxes.slice(i + 1).some(b =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1));
     return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      clipped: boxes.some(box => box.left < -1 || box.right > innerWidth + 1),
      overlaps,
      misalignedTools,
      radius: getComputedStyle(document.body).getPropertyValue('--cpa-radius-card').trim(),
      aligned: view.left >= main.left - 1 && view.right <= main.right + 1
     };
    }, tab);
    if (output) await page.screenshot({ path: output + '/' + width + '-' + tab + '.png', fullPage: true });
    assert.ok(geometry.overflow <= 1, tab + ' document overflow');
    assert.equal(geometry.clipped, false, tab + ' navigation clipping');
    assert.equal(geometry.overlaps, false, tab + ' navigation overlap');
    assert.equal(geometry.aligned, true, tab + ' view alignment');
    assert.equal(geometry.misalignedTools, false, tab + ' review utility icon alignment');
    if (!baseline) assert.equal(geometry.radius, '8px', 'component radius token');
   }
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ width, views: tabs.length, startupMs: median(startup), navigationMs: median(navigation), renderAllMs: median(rendering) }));
 } finally {
  await context.close();
 }
}

(async () => {
 if (output) fs.mkdirSync(output, { recursive: true });
 const browser = await chromium.launch();
 try {
  for (const width of [390, 1440]) await check(browser, width);
 } finally {
  await browser.close();
 }
})().catch(error => { console.error(error); process.exitCode = 1; });
