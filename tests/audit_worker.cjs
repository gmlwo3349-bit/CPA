// Exercise the shipped worker with an in-memory CacheStorage and a synthetic origin.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function main() {
  const origin = 'https://audit.invalid/app/';
  const listeners = new Map();
  const entries = new Map();
  let online = true;
  const cache = {
    async put(key, response) { entries.set(key, response.clone()); },
    async match(key) { return entries.get(key)?.clone(); }
  };
  const self = {
    registration: {scope: origin},
    addEventListener(type, handler) { listeners.set(type, handler); },
    async skipWaiting() {}
  };
  const caches = {async open() { return cache; }};
  const fetch = async () => {
    if (!online) throw Error('offline');
    return new Response('v124 shell', {headers: {'Content-Type': 'text/html'}});
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'),
    {self, caches, fetch, URL, Response});
  let install;
  listeners.get('install')({waitUntil(promise) { install = promise; }});
  await install;
  function dispatch(url, mode = 'navigate') {
    let result;
    listeners.get('fetch')({request: {url, method: 'GET', mode}, respondWith(promise) { result = promise; }});
    return result;
  }
  online = false;
  assert.equal(await (await dispatch(origin)).text(), 'v124 shell');
  await assert.rejects(dispatch(origin + 'version.json', 'cors'), /offline/);
  assert.equal(dispatch('https://mock-cloud.invalid/rest/v1/user_data', 'cors'), undefined);
  console.log('[PASS] cached navigation, fresh version descriptor, external requests bypass cache');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
