'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, webkit } = require('playwright');

const base = 'http://127.0.0.1:8765';
const output = process.env.CPA_CAPTURE_DIR;
const baseline = process.env.CPA_BASELINE === '1';
const shellOnly = process.argv.includes('--shell');
const studyOnly = process.argv.includes('--study');
const designOnly = process.argv.includes('--design');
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
    if (!baseline) assert.equal(geometry.radius, '18px', 'component radius token');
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

async function checkStudy(browser, width) {
 const context = await browser.newContext({
  viewport: { width, height: width <= 780 ? 844 : 900 },
  serviceWorkers: 'block', reducedMotion: 'reduce'
 });
 await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
 try {
  const page = await context.newPage();
  await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('body.cpa-v128-app');
  const result = await page.evaluate(() => {
   const stored = localStorage.getItem('cpaPassTrackerLocalV1');
   state.logs = Array.from({ length: 120 }, (_, i) => ({
    id: 'study-log-' + i, subject: subjects[i % subjects.length], date: dateISO(),
    minutes: 15 + i % 40, type: '문제풀이', memo: '합성 기록 ' + i, questions: 4, correct: 3
   }));
   state.books = Array.from({ length: 12 }, (_, i) => ({
    subject: subjects[i % subjects.length], book: '합성 교재 ' + i, round: '2회독', progress: '15쪽'
   }));
   const stateBefore = JSON.stringify(state);
   const roots = ['logsTable', 'booksTable', 'studyTrendChart', 'subjectHoursChart', 'scoreTrendChart'];
   const render = () => { renderLogs(); renderBooks(); renderCharts(); };
   render();
   const disclosure = document.querySelector('#logsTable details');
   disclosure.open = true;
   const observers = roots.map(id => {
    const observer = new MutationObserver(() => {});
    observer.observe(document.getElementById(id), { childList: true });
    return observer;
   });
   const samples = [];
   for (let run = 0; run < 15; run++) {
    const start = performance.now();
    render();
    samples.push(performance.now() - start);
   }
   const replacements = observers.reduce((total, observer) => {
    const count = observer.takeRecords().length;
    observer.disconnect();
    return total + count;
   }, 0);
   const retained = disclosure.isConnected && disclosure.open;
   const untouched = stateBefore === JSON.stringify(state) && stored === localStorage.getItem('cpaPassTrackerLocalV1');
   state.logs.at(-1).memo = '합성 수정 기록';
   state.books[0].book = '합성 수정 교재';
   render();
   const updated = document.getElementById('logsTable').textContent.includes('합성 수정 기록') &&
    document.getElementById('booksTable').textContent.includes('합성 수정 교재');
   return { samples, replacements, retained, untouched, updated };
  });
  assert.equal(result.untouched, true, 'renders preserve in-memory and persisted records');
  assert.equal(result.updated, true, 'edits invalidate unchanged output');
  if (!baseline) {
   assert.equal(result.replacements, 0);
   assert.equal(result.retained, true, 'open log disclosure survives equivalent renders');
   await page.reload({ waitUntil: 'domcontentloaded' });
   await page.waitForSelector('body.cpa-v128-app');
   assert.equal(await page.locator('#cpaFocusPanel').isVisible(), true, 'study priorities are visible on home');
   const daily = width <= 780 ? '[data-mobile-tab="daily"]' : '#tabs [data-tab="daily"]';
   const studyTab = id => page.locator('#cpaP3GroupTabs [data-p3-tab="' + id + '"]').click();
   await page.locator(daily).click();
   await page.locator('#logMinutes').fill('42');
   await page.locator('#logMemo').fill('V200.3 synthetic saved log');
   await page.locator('#addLog').click();
   await page.waitForFunction(() => state.logs.some(log => log.minutes === 42 && log.memo === 'V200.3 synthetic saved log'));
   await studyTab('timer');
   await page.locator('#ptStart').click();
   assert.equal(await page.locator('#ptPause').isEnabled(), true, 'timer starts');
   await page.locator('#ptPause').click();
   assert.equal(await page.locator('#ptPause').isDisabled(), true, 'timer pauses');
   await studyTab('yptTotal');
   await page.locator('#cumulativeMonthTab').click();
   assert.ok(await page.locator('#cumulativePeriodHours').isVisible(), 'monthly hours');
   await page.locator('#cumulativeWeekTab').click();
   assert.ok(await page.locator('#cumulativePeriodHours').isVisible(), 'weekly hours');
   await studyTab('bookCatalog');
   await page.locator('#newBook').click();
   await page.locator('#bookTitle').fill('V200.3 synthetic saved book');
   await page.locator('#bookRound').fill('2회독');
   await page.locator('#saveBook').click();
   await page.waitForFunction(() => state.books.some(book => book.book === 'V200.3 synthetic saved book'));
   await page.reload({ waitUntil: 'domcontentloaded' });
   await page.waitForFunction(() =>
    state.logs.some(log => log.minutes === 42 && log.memo === 'V200.3 synthetic saved log') &&
    state.books.some(book => book.book === 'V200.3 synthetic saved book' && book.round === '2회독'));
   const analytics = width <= 780 ? '[data-mobile-tab="analytics"]' : '#tabs [data-tab="analytics"]';
   await page.locator(analytics).click();
   for (const id of ['v76ScoresGroup', 'v76ScoreDetail']) {
    const disclosure = page.locator('#' + id);
    if (!await disclosure.evaluate(element => element.open)) await disclosure.locator(':scope > summary').click();
   }
   assert.equal(await page.locator('#cpaForecastPanel').isVisible(), true, 'forecast is reachable in Analytics');
   assert.match(await page.locator('#cpaFcAggregate').textContent(), /점수 전망 가능 과목|참고 전망 합계/);
  }
  console.log(JSON.stringify({ width, renderMs: median(result.samples), replacements: result.replacements }));
 } finally {
  await context.close();
 }
}

function contrast(foreground, background) {
 const luminance = color => color.match(/\d+/g).slice(0, 3).map(value => {
  const channel = Number(value) / 255;
  return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
 }).reduce((total, channel, index) => total + channel * [.2126, .7152, .0722][index], 0);
 const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
 return (values[0] + .05) / (values[1] + .05);
}

async function checkDesign(browser, width, colorScheme) {
 const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, hasTouch: width === 390, reducedMotion: 'reduce', serviceWorkers: 'block' });
 await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
 try {
  const page = await context.newPage();
  await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('body.cpa-v128-app');
  const colors = async (selector, surface = selector) => {
   const foreground = await page.locator(selector).first().evaluate(node => getComputedStyle(node).color);
   const background = await page.locator(surface).first().evaluate(node => getComputedStyle(node).backgroundColor);
   const ratio = contrast(foreground, background);
   assert.ok(ratio >= 4.5, selector + ' contrast ' + ratio.toFixed(2) + ' ' + foreground + ' on ' + background);
  };
  const capture = async view => {
   assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, view + ' document overflow');
   if (output) await page.screenshot({ path: output + '/' + browser.browserType().name() + '-' + width + '-' + colorScheme + '-' + view + '.png' });
  };
  const theme = page.locator('#cpaTheme');
  const openTheme = async () => {
   const trigger=page.locator('#cpaV107Utility > summary');
   if(width===390){
    await page.evaluate(()=>document.documentElement.style.setProperty('--cpa-mobile-safe-top','59px'));
    const bounds=await trigger.boundingBox();
    assert.ok(bounds && bounds.height>=44 && bounds.width>=44 && bounds.y>=59,'theme trigger outside safe area');
    await trigger.tap();
    assert.equal(await page.locator('#cpaV107Utility').evaluate(node=>node.open),true);
    assert.equal(await theme.evaluate(node=>{
     const r=node.getBoundingClientRect();return node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),true,'theme selector must be a real hit target');
    await theme.tap();
   }else{
    await trigger.click();
    await theme.click();
   }
  };
  const activeTheme = () => page.locator('html').getAttribute('data-cpa-theme');
  const visibleScheme = () => page.locator('body').evaluate(node => getComputedStyle(node).colorScheme);
  assert.equal(await activeTheme(), colorScheme);
  const manual = colorScheme === 'dark' ? 'light' : 'dark';
  await openTheme();
  await theme.selectOption(manual);
  assert.equal(await activeTheme(), manual);
  assert.equal(await visibleScheme(), manual);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('body.cpa-v128-app');
  assert.equal(await activeTheme(), manual);
  assert.equal(await visibleScheme(), manual);
  await page.emulateMedia({colorScheme:manual});
  await page.emulateMedia({colorScheme});
  assert.equal(await activeTheme(), manual);
  await openTheme();
  await theme.selectOption('system');
  assert.equal(await activeTheme(), colorScheme);
  await page.locator('#cpaV107Utility > summary').click();
  if(width===390){
   await page.locator('#cpaV107More').tap();
   await page.locator('#tabs [data-tab="books"]').tap();
  }else await page.locator('#tabs [data-tab="books"]').click();
  const settingsTheme=page.locator('#cpaThemeSettings');
  await settingsTheme.waitFor();
  await settingsTheme.click();
  await settingsTheme.selectOption(manual);
  assert.equal(await activeTheme(),manual);
  assert.equal(await theme.inputValue(),manual);
  await settingsTheme.selectOption('system');
  assert.equal(await activeTheme(),colorScheme);
  assert.equal(await theme.inputValue(),'system');
  if(width===390)await page.locator('[data-mobile-tab="dashboard"]').tap();
  else await page.locator('#tabs [data-tab="dashboard"]').click();
  const reviewButton = page.locator('#dashboard .dash-review-btn');
  assert.equal(await page.locator('#dashboardMistakesPanel').evaluate(node => getComputedStyle(node).borderRadius), '18px');
  assert.equal(await reviewButton.evaluate(node => getComputedStyle(node).borderRadius), '11px');
  assert.equal(await page.locator('body').evaluate(node => getComputedStyle(node).backgroundColor),
   colorScheme === 'dark' ? 'rgb(14, 22, 34)' : 'rgb(245, 246, 248)');
  await colors('#cpa130ReviewRemaining', '#dashboardMistakesPanel');
  await colors('#dashboard .dash-review-btn');
  await colors('#cpaFocusPanel h2', '#cpaFocusPanel');
  if (width === 1440) await colors('#cpaV79SaveStatus', 'body > header');
  await capture('dashboard');
  await reviewButton.click();
  await page.locator('#mistakes').waitFor();
  const archive=page.locator('#mistakeArchiveDisclosure');
  const archiveSummary=archive.locator(':scope > summary');
  if(await archive.evaluate(node=>node.open))await archiveSummary.click();
  if(colorScheme==='dark'||width===390)assert.equal(await archiveSummary.locator('.cpa-disclosure-indicator').evaluate(node=>getComputedStyle(node).backgroundColor),'rgba(0, 0, 0, 0)');
  if(width===390){
   assert.equal(await archiveSummary.evaluate(node=>getComputedStyle(node).flexDirection),'row');
   await archiveSummary.tap();
   assert.equal(await archive.evaluate(node=>node.open),true);
   await archiveSummary.tap();
   assert.equal(await archive.evaluate(node=>node.open),false);
  }
  await page.evaluate(() => {
   const id = 'synthetic-v20031-design', day = isoToday();
   const item = { id, subject: '재무회계', statement: '감가상각대상금액을 내용연수에 걸쳐 배분한다.',
    explanation: '감가상각은 금액의 체계적 배분입니다.', actualJudgment: 'O', correctAnswer: 'O',
    oxMode: true, createdAt: day, nextReview: day, reviewHistory: [], reviewCount: 0, sample: '아니오' };
   v72EnablePlan(item, day);
   state.mistakes.unshift(item);
   cpaV80ResetReviewSession();
   document.getElementById('reviewFilter').value = 'all';
   document.getElementById('reviewSubject').value = '';
   activeReviewId = id;
   renderReviewCard();
  });
  const choices = page.locator('#v73OXReview [data-v73-review-ox]');
  assert.equal(await choices.count(), 4);
  const bounds = await choices.evaluateAll(nodes => nodes.map(node => {
   const rect = node.getBoundingClientRect();
   return { width: rect.width, height: rect.height, top: Math.round(rect.top) };
  }));
  assert.equal(new Set(bounds.map(box => box.top)).size, width === 390 ? 2 : 1);
  assert.ok(bounds.every(box => box.height >= 52 && Math.abs(box.width - bounds[0].width) < 1));
  await colors('#reviewCard .review-statement', '#reviewCard');
  await colors('#v73OXReview [data-v73-confidence="high"]');
  await colors('#v73OXReview [data-v73-confidence="low"]');
  await capture('review');
  await choices.first().click();
  await page.locator('#answerPanel').waitFor();
  await colors('#reviewAnswerContent', '#answerPanel');
  await capture('answer');
  const daily = width === 390 ? '[data-mobile-tab="daily"]' : '#tabs [data-tab="daily"]';
  await page.locator(daily).click();
  await page.locator('#logMinutes').waitFor();
  assert.equal(await page.locator('#studyTimer .st-top h2').textContent(), '공부시간 측정');
  assert.equal(await page.locator('#daily .panel:has(#logMinutes) h2').first().textContent(), '기록 입력');
  assert.equal(await page.locator('#tabs [data-tab="timer"] .cpa-v107-nav-label').textContent(), '문제풀이 타이머');
  if(width===1440){
   const importer=await page.locator('#yptScreenshotImport').boundingBox();
   const form=await page.locator('#daily .panel:has(#logMinutes)').boundingBox();
   assert.ok(Math.abs(importer.x-form.x)<2 && form.y-importer.y-importer.height<24);
  }
  await colors('#logMinutes');
  await colors('label[for="stSubject"]', '#studyTimer .st-panel');
  await capture('daily');
  console.log('PASS B design ' + browser.browserType().name() + ' ' + width + 'px ' + colorScheme);
 } finally {
  await context.close();
 }
}

(async () => {
 if (output) fs.mkdirSync(output, { recursive: true });
 for (const engine of shellOnly || designOnly ? [chromium, webkit] : [chromium]) {
  const browser = await engine.launch();
  try {
   if (designOnly) {
    for (const width of [390, 1440]) {
     for (const colorScheme of ['light', 'dark']) await checkDesign(browser, width, colorScheme);
    }
   } else if (studyOnly) {
    for (const width of [390, 1440]) await checkStudy(browser, width);
   } else if (shellOnly) {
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
