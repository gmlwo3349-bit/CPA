/* CPA PASS TRACKER — network-first app shell, offline fallback, official notice push. */
'use strict';
const CACHE_NAME = 'cpa-pass-tracker-network-v209-0-0';
const scope = new URL(self.registration.scope);
const indexURL = new URL('index.html', scope).href;
const versionURL = new URL('version.json', scope).href;
const assets = new Set([
  'manifest.webmanifest',
  'manifest-icon-v42.webmanifest',
  'icon.svg',
  'apple-touch-icon-v42.png',
  'favicon-v42-32.png',
  'icon-v42-192.png',
  'icon-v42-512.png',
  'icon-v42-maskable-512.png',
  'assets/review-coverage.js',
  'assets/practice208.css',
  'assets/practice208.js',
  'assets/practice208-ui.js',
  'assets/learning-quality.js',
  'assets/final-note.css',
  'assets/final-note.js',
  'assets/final-note-ui.js',
  'assets/v126-core.css',
  'assets/v126-core.js',
  'assets/v127-shadow.css',
  'assets/v127-shadow.js',
  'assets/v128-app.css',
  'assets/v128-app.js',
  'assets/v1287-analytics.css',
  'assets/v1287-analytics.js',
  'assets/v1289-evidence-core.js',
  'assets/camo-v1.js',
  'assets/v2012-topics.js',
  'assets/v2043-similar.js',
  'assets/camo-review-timing.js',
  'assets/review-observability-timing.js',
  'assets/review-observability.js',
  'assets/review-observability.css',
  'assets/camo-calibration.js',
  'assets/camo-uncertainty.js',
  'assets/camo-knowledge.js',
  'assets/camo-review-cost.js',
  'assets/camo-research-statistics.js',
  'assets/camo-research-dashboard.js',
  'assets/camo-exam-optimization.js',
  'assets/camo-shadow-compare.js',
  'assets/v2013-allocator.js',
  'assets/v2013-allocator-ui.js',
  'assets/v2014-prediction.js',
  'assets/v2014-prediction-ui.js',
  'assets/v2015-strategy.js',
  'assets/v2015-study.js',
  'assets/v2015-strategy-ui.js',
].map(x => new URL(x, scope).href));
const isHTML = r => r.ok && (r.headers.get('content-type') || '').toLowerCase().includes('text/html');
async function fresh(request) { return fetch(request, {cache:'no-store'}); }
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // New cache namespace isolates this candidate from the active release.
    // A required-file failure must reject installation before activation/old-cache cleanup.
    const existed = await caches.has(CACHE_NAME);
    const cache = await caches.open(CACHE_NAME);
    const required = [indexURL, ...[...assets].filter(url => new URL(url).pathname.startsWith(new URL('assets/', scope).pathname))];
    // A registration URL change may reinstall the same build. Never overwrite or
    // delete an already-active cache during a same-namespace install.
    if (existed && self.registration.active) {
      const present = await Promise.all(required.map(url => cache.match(url)));
      if (!present.every(Boolean)) throw new Error('Existing candidate cache incomplete; retain active release');
      await self.skipWaiting();
      return;
    }
    try {
      const results = await Promise.allSettled(required.map(async url => {
        const r = await fresh(url);
        const type = (r.headers.get('content-type') || '').toLowerCase();
        const pathname = new URL(url).pathname;
        const valid = url === indexURL ? isHTML(r) : r.ok &&
          (pathname.endsWith('.css') ? type.includes('text/css') : /(?:javascript|ecmascript)/.test(type));
        if (!valid) throw new Error('Required app asset unavailable: ' + pathname);
        await cache.put(url, r);
      }));
      const failed = results.find(r => r.status === 'rejected');
      if (failed) throw failed.reason;
      // Optional icons/manifests must not block a complete executable app shell.
      await Promise.allSettled([...assets].filter(url => !required.includes(url)).map(async url => {
        const r = await fresh(url);
        if (r.ok) await cache.put(url, r);
      }));
    } catch (err) {
      // All required tasks have settled before cleanup; never delete another release.
      await caches.delete(CACHE_NAME).catch(() => {});
      throw err;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('cpa-pass-tracker-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const canonical = url.origin + url.pathname;
  if (canonical === versionURL) {
    event.respondWith(fresh(req)); // Never report a stale release descriptor as current.
    return;
  }
  if (req.mode === 'navigate' && (url.pathname === scope.pathname || canonical === indexURL)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME).catch(() => null);
      try {
        const response = await fresh(req);
        if (isHTML(response)) {
          // Only keep the public shell, not authentication callbacks or other query URLs.
          if (cache && !url.search) await cache.put(indexURL, response.clone()).catch(() => {});
          return response;
        }
        if (response.status < 500) return response;
        return (cache && await cache.match(indexURL)) || response;
      } catch (err) {
        return (cache && await cache.match(indexURL)) || Response.error();
      }
    })());
    return;
  }
  if (assets.has(canonical)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME).catch(() => null);
      try {
        const r = await fresh(req);
        if (r.ok) {
          if (cache && !url.search) await cache.put(canonical, r.clone()).catch(() => {});
          return r;
        }
        return (cache && await cache.match(canonical)) || r;
      } catch (_) { return (cache && await cache.match(canonical)) || Response.error(); }
    })());
  }
  // All other requests (including Supabase and external APIs) are untouched.
});
// Preserve official notice Web Push and restrict notification destinations.
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; }
  catch { payload = {body:event.data?.text() || ''}; }
  const title = String(payload.title || 'CPA PASS TRACKER · 공식 공고').slice(0,120);
  const body = String(payload.body || '새 공식 공고를 확인하세요.').slice(0,300);
  let target = scope.href;
  try {
    const u = new URL(String(payload.url || './'), scope);
    if (u.protocol === 'https:' && (u.origin === scope.origin || ['cpa.fss.or.kr','www.fsc.go.kr','fsc.go.kr'].includes(u.hostname))) target = u.href;
  } catch (_) {}
  event.waitUntil(self.registration.showNotification(title, {body,icon:'./icon.svg',badge:'./icon.svg',tag:String(payload.tag || target).slice(0,180),data:{url:target}}));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = event.notification.data?.url || scope.href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    if (new URL(target, scope).origin === scope.origin) {
      const existing = clients.find(c => c.url.startsWith(scope.href));
      if (existing) { await existing.focus(); if (existing.navigate) await existing.navigate(target); return; }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
