'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, webkit } = require('playwright');

const base = 'http://127.0.0.1:8765';
const output = process.env.CPA_CAPTURE_DIR;
const baseline = process.env.CPA_BASELINE === '1';
const shellOnly = process.argv.includes('--shell');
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

async function checkShell(browser, width, height) {
 const mobile = width <= 780;
 const context = await browser.newContext({
  viewport: { width, height }, hasTouch: mobile, serviceWorkers: 'block', reducedMotion: 'reduce'
 });
 await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror', error => errors.push(error.message));
 const nav = page.locator('#tabs');
 const dock = page.locator('.cpa-v107-mobile-dock');
 const more = page.locator('#cpaV107More');
 const bounded = async (locator, name) => {
  const box = await locator.boundingBox();
  assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, name + ' horizontal bounds');
  return box;
 };
 const route = async (tab, parent) => {
  await page.locator('#' + tab).waitFor({ state: 'visible', timeout: 5000 });
  assert.equal(await nav.locator('[data-tab="' + tab + '"]').getAttribute('aria-current'), 'page', tab);
  if (parent) {
   assert.equal(await nav.locator('[data-tab="' + parent + '"]').getAttribute('aria-current'), 'location', parent);
   assert.equal(await page.locator('[data-p3-tab="' + tab + '"]').getAttribute('aria-current'), 'page', tab);
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, tab + ' document overflow');
 };
 const openDrawer = async () => {
  await more.click();
  await nav.waitFor({ state: 'visible' });
  await dock.waitFor({ state: 'hidden' });
  assert.equal(await more.getAttribute('aria-expanded'), 'true');
  assert.equal(await dock.evaluate(element => element.inert), true);
  const box = await bounded(nav, 'drawer');
  assert.ok(box.y >= -1 && box.y + box.height <= height + 1, 'drawer vertical bounds ' + JSON.stringify(box));
  const close = await bounded(page.locator('#cpaV107CloseMenu'), 'close menu');
  assert.ok(close.height >= 43.5 && close.width >= 43.5, 'close touch target');
 };
 try {
  await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('body.cpa-v128-app');
  await route('dashboard');
  const header = await bounded(page.locator('body > header'), 'header');
  const utility = page.locator('#cpaV107Utility > summary');
  await bounded(utility, 'header utility');
  await utility.click();
  await bounded(page.locator('#cpaV107Utility .cpa-v107-utility-popover'), 'utility popover');
  await utility.click();
  if (mobile) {
   const controls = await dock.locator('button').all();
   let right = 0;
   for (const control of controls) {
    const box = await bounded(control, 'dock control');
    assert.ok(box.x >= right - 1 && box.width >= 43.5 && box.height >= 43.5, 'dock targets overlap or are too small');
    right = box.x + box.width;
   }
   await openDrawer();
   await page.keyboard.press('Escape');
   await nav.waitFor({ state: 'hidden' });
   assert.equal(await more.evaluate(element => document.activeElement === element), true, 'drawer focus restoration');
  } else {
   const rail = await bounded(nav, 'sidebar');
   const main = await bounded(page.locator('main'), 'main');
   assert.ok(rail.y >= header.y + header.height - 1 && rail.x + rail.width <= main.x + 1,
    'sidebar overlaps header or main ' + JSON.stringify({ header, rail, main }));
  }
  for (const tab of ['daily', 'mistakes', 'analytics', 'aiQuestions', 'calendar', 'books', 'dashboard']) {
   const dockLink = dock.locator('[data-mobile-tab="' + tab + '"]');
   const useDock = mobile && await dockLink.count() > 0;
   if (mobile && !useDock) await openDrawer();
   await (useDock ? dockLink : nav.locator('[data-tab="' + tab + '"]')).click();
   await route(tab);
   if (mobile) {
    await nav.waitFor({ state: 'hidden' });
    assert.equal(await (useDock ? dockLink : more).getAttribute('aria-current'), 'page', 'dock current route');
   }
   const secondary = { daily: ['timer', 'yptTotal', 'bookCatalog'], analytics: ['scores'] }[tab] || [];
   for (const child of secondary) {
    await page.locator('#cpaP3GroupTabs [data-p3-tab="' + child + '"]').click();
    await route(child, tab);
   }
  }
  assert.deepEqual(errors, []);
  console.log('PASS shell ' + browser.browserType().name() + ' ' + width + 'px (11 routes)');
 } finally {
  await context.close();
 }
}

(async () => {
 if (output) fs.mkdirSync(output, { recursive: true });
 for (const engine of shellOnly ? [chromium, webkit] : [chromium]) {
  const browser = await engine.launch();
  try {
   if (shellOnly) {
    for (const [width, height] of [[320, 640], [390, 844], [430, 932], [1024, 768], [1440, 900]]) {
     await checkShell(browser, width, height);
    }
   } else {
    for (const width of [390, 1440]) await check(browser, width);
   }
  } finally {
   await browser.close();
  }
 }
})().catch(error => { console.error(error); process.exitCode = 1; });
