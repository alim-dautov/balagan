// Пишет sw.js со списком файлов и версией кэша. Запускать после любой правки: npm run sw
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : `${d}/${e.name}`));
const files = ['index.html', 'app.css', 'app.js', 'lavka.js', 'manifest.json', ...['data', 'fonts', 'icons', 'img'].flatMap(walk)].filter(f => !f.endsWith('.txt')).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(ROOT, f)));
const version = hash.digest('hex').slice(0, 12);
fs.writeFileSync(path.join(ROOT, 'sw.js'), `// Создан автоматически: tools/sw.mjs
const CACHE = 'balagan-${version}';
const FILES = ${JSON.stringify(['./', ...files.filter(f => f !== 'index.html')])};
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('balagan-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
`);
console.log(`sw.js: ${files.length} файлов, версия ${version}`);
