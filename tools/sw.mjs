// Пишет sw.js со списком файлов и версией кэша. Запускать после любой правки: npm run sw
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : `${d}/${e.name}`));
const files = ['index.html', 'app.css', 'app.js', 'lavka.js', 'manifest.json', ...['data', 'fonts', 'icons', 'img'].flatMap(walk)].filter(f => !f.endsWith('.txt')).sort();
const sum = f => createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 10);
const map = Object.fromEntries(files.map(f => [f === 'index.html' ? '' : f, sum(f)]));
fs.writeFileSync(path.join(ROOT, 'sw.js'), `// Создан автоматически: tools/sw.mjs
// Файл хранится под ключом «путь?v=хеш», поэтому при обновлении качается только изменившееся
const CACHE = 'balagan';
const FILES = ${JSON.stringify(map, null, 1)};
const url = f => new URL(f + '?v=' + FILES[f], registration.scope).href;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    const have = new Set((await c.keys()).map(r => r.url));
    await c.addAll(Object.keys(FILES).map(url).filter(u => !have.has(u)));
    await self.skipWaiting();
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('balagan-')) await caches.delete(k);
    const c = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(url));
    for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(registration.scope)) return;
  const f = e.request.mode === 'navigate' ? '' : decodeURIComponent(u.href.slice(registration.scope.length).split(/[?#]/)[0]);
  if (!(f in FILES)) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(url(f))).then(r => r || fetch(e.request)));
});
`);
console.log(`sw.js: ${files.length} файлов`);
