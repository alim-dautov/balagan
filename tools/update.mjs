// Забирает свежие данные с battlepass.ru и собирает data/*.json и спрайты в img/.
// Код сайта не выполняется: страницы читаются только как данные.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import JSON5 from 'json5';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.cache');
const SITE = 'https://battlepass.ru';
const MODE = '/dota2/temnyy-karnaval/balagan-bezumiya';
const IMG = '/img/dota-carnival/';
const run = promisify(execFile);

// curl, а не fetch: он сам понимает HTTPS_PROXY и системные сертификаты
// С флагом --cached повторно использует уже скачанные страницы (удобно при правке скрипта)
const CACHED = process.argv.includes('--cached');
async function get(url) {
  const file = path.join(CACHE, 'page' + url.replace(/[^\w.-]+/g, '_'));
  const page = !url.startsWith(IMG);
  if (CACHED && page) try { return await fs.readFile(file); } catch {}
  const { stdout } = await run('curl', ['-sSf', '--retry', '2', '-m', '30', '--', SITE + url],
    { encoding: 'buffer', maxBuffer: 64e6 });
  if (page) await fs.writeFile(file, stdout);
  return stdout;
}
async function pool(list, n, fn) {
  const it = list.entries();
  await Promise.all(Array.from({ length: n }, async () => { for (const [i, x] of it) await fn(x, i); }));
}

// Формат devalue, в котором SvelteKit отдаёт __data.json
export function unflatten(vals) {
  const done = [];
  const f = i => {
    if (i < 0) return null;
    if (i in done) return done[i];
    const v = vals[i];
    if (!v || typeof v !== 'object') return (done[i] = v);
    if (Array.isArray(v)) {
      if (typeof v[0] === 'string') return (done[i] = v[0] === 'Date' ? v[1] : v[0] === 'Set' ? v.slice(1).map(f) : null);
      const a = (done[i] = []);
      v.forEach((x, k) => { a[k] = f(x); });
      return a;
    }
    const o = (done[i] = {});
    for (const k in v) o[k] = f(v[k]);
    return o;
  };
  return f(0);
}
async function page(url) {
  const j = JSON.parse(await get(`${MODE}/${url}/__data.json`));
  return unflatten(j.nodes.at(-1).data);
}

// Литерал объекта/массива, начинающийся в позиции i
function literal(s, i) {
  let depth = 0, q = null;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && !--depth) return s.slice(i, j + 1);
  }
  throw new Error('литерал не закрыт');
}
const parse = t => JSON5.parse(t.replace(/"(?:\\.|[^"\\])*"|!0|!1/g, m => (m === '!0' ? 'true' : m === '!1' ? 'false' : m)));

// Цены, рецепты и список реликвий зашиты в скрипт симулятора лавки
async function shop() {
  const html = String(await get(`${MODE}/lavka`));
  const id = html.match(/node_ids: \[[\d, ]*?(\d+)\]/)[1];
  const app = String(await get('/' + html.match(/_app\/immutable\/entry\/app\.[\w-]+\.js/)[0]));
  const js = String(await get('/_app/immutable/nodes/' + app.match(new RegExp(`nodes/(${id}\\.[\\w-]+\\.js)`))[1]));
  const items = parse(literal(js, js.lastIndexOf('{', js.search(/\bitem_\w+:\{n:"/))));
  const relics = parse(literal(js, js.search(/\[\{id:"item_\w+",slug:"/)));
  const alias = parse(literal(js, js.search(/\{item_\w+:\["/)));
  return { items, relics, alias };
}

const strip = s => s.replace(/<svg.*?<\/svg>/gs, '').replace(/<span class="dg-sr">.*?<\/span>/gs, '')
  .replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const noteRows = html => [...(html || '').matchAll(/<li class="cl-i" data-k="(\w+)"[^>]*>(.*?)<\/li>/gs)]
  .map(m => ({ k: m[1], t: strip(m[2]).replace(/\.?тихая правка$/, ' (тихая правка)') }));

const base = p => p.split('/').pop();
async function image(name) {
  const file = path.join(CACHE, name.replaceAll('/', '_'));
  try { return await fs.readFile(file); } catch {}
  const b = await get(IMG + name);
  await fs.writeFile(file, b);
  return b;
}
// Сетка иконок в одном файле; возвращает {имя: номер ячейки}
async function sprite(out, names, dir, size, w, h) {
  names = [...names].sort();
  const cols = Math.ceil(Math.sqrt(names.length * h / w)), rows = Math.ceil(names.length / cols);
  const cells = [];
  await pool(names, 6, async (n, i) => {
    const input = await sharp(await image(`${dir}/${n}-${size}.webp`)).resize(w, h, { fit: 'cover' }).toBuffer();
    cells.push({ input, left: (i % cols) * w, top: Math.floor(i / cols) * h });
  });
  await sharp({ create: { width: cols * w, height: rows * h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(cells).webp({ quality: 82 }).toFile(path.join(ROOT, 'img', out));
  return { cols, rows, at: Object.fromEntries(names.map((n, i) => [n, i])) };
}

async function main() {
  await fs.mkdir(CACHE, { recursive: true });
  const [{ ov }, { items, relics, alias }] = await Promise.all([page('geroi'), shop()]);
  if (ov.heroes.length < 31 || Object.keys(items).length < 100) throw new Error('сайт отдал неполные данные');

  const raw = {};
  await pool(ov.heroes, 4, async h => { raw[h.slug] = await page('geroi/' + h.slug); });

  const icon = { items: new Set(['recipe']), spells: new Set(), souvenirs: new Set() };
  const use = p => { if (!p) return null; const [dir, n] = p.slice(IMG.length).split('/'); icon[dir].add(n); return `${dir[0] === 'i' ? 'i' : dir[1] === 'p' ? 's' : 'v'}:${n}`; };

  const I = {};
  for (const [id, x] of Object.entries(items)) I[id] = { n: x.n, i: use(x.i), p: x.p, r: x.r, c: x.c, a: x.a ? 1 : undefined };
  const byName = Object.fromEntries(Object.entries(I).map(([id, x]) => [x.n, id]));
  const R = {}, S = {}, heroes = [];

  for (const h of ov.heroes) {
    const d = raw[h.slug], m = d.metaView, b = d.build;
    for (const r of d.relics) {
      const id = relics.find(x => x.slug === r.slug)?.id ?? byName[r.nameEn];
      R[id ?? r.slug] = { n: r.nameEn, i: use(r.icon), desc: r.desc, stats: r.stats, c: r.cost };
    }
    for (const s of d.own) S[s.slug] = { n: s.nameEn, i: use(s.icon), desc: s.desc, c: s.cost, attack: s.attack };
    for (const s of d.flex) S[s.slug] ??= { n: s.nameEn, i: use(s.icon) };
    const item = x => ({ id: x.id, n: x.name, i: use(x.icon), pct: x.pct, relic: x.relic || undefined });
    const souv = x => ({ s: base(x.icon), n: x.name, i: use(x.icon), pct: x.pct });
    const aug = x => ({ l: x.label, v: x.value, ab: x.ability, r: x.rarity, rn: x.rarityName, pct: x.pct });
    for (const x of [...d.shopUp, ...d.shopBasic]) I[x.id] ??= { n: x.nameEn, i: use(x.icon) };

    const out = {
      slug: h.slug, unlock: d.unlock, stats: d.hero.stats, answer: m.answer,
      n: m.n, pass: m.pass, rank: m.rank, of: m.of,
      builds: m.builds.map(x => ({
        name: x.name, i: use(x.icon), n: x.n, share: x.share, verdict: x.verdict, label: x.verdictLabel,
        delta: x.delta, pass: x.pass, conf: x.conf, m: x.metrics,
        core: x.core.map(aug), secondary: x.secondary.map(aug), generic: x.generic.map(aug),
        addons: x.addons.map(a => ({ n: a.name, i: use(a.icon), pct: a.pct, needs: a.needs })),
        start: x.start.map(souv), souv: x.souvenirs.map(souv),
        boots: x.boots && item(x.boots), items: x.items.map(item), openers: x.openers.map(item),
        tree: x.treeDiff.map(t => ({ n: t.name, any: t.any, hero: t.heroAny })),
        sig: Object.fromEntries(x.signature.map(s => [s.name, s.lift])),
      })),
      tree: { text: m.tree.answer, tip: d.treeAdvice, b: m.tree.branches.map(t => ({ n: t.name, c: t.color, i: base(t.icon), any: t.any, full: t.full })) },
      guide: b && {
        intro: b.intro, main: b.main,
        skills: b.skills.map(s => ({ n: s.name, t: s.text, i: use(s.icon) })),
        augs: b.augs.map(a => ({ ab: a.ability, l: a.what, v: a.vals, t: a.why })),
        items: b.items.map(x => ({ core: x.tier === 'core', n: x.name, i: use(x.icon), id: byName[x.name], c: x.cost, via: x.via, viaC: x.viaCost, t: x.why })),
        sit: (b.sit || []).map(x => ({ n: x.name, i: use(x.icon), id: byName[x.name] })),
        relics: b.relics.map(x => ({ n: x.name, i: use(x.icon), id: byName[x.name], t: x.text })),
        souv: b.souv.map(x => ({ n: x.name, i: use(x.icon), s: x.slug, t: x.text })), note: b.souvNote,
      },
      abilities: d.abilities.map(a => ({ n: a.nameEn, i: use(a.icon), innate: a.innate || undefined, st: a.statusRu, own: a.status === 'dc' || undefined,
        desc: a.desc, notes: a.notes, scepter: a.scepter, shard: a.shard, v: a.values.map(v => [v.l, v.v]) })),
      augs: d.groups.flatMap(g => g.rows.map(r => ({ n: r.n, t: r.t, v: (r.v ?? []).map(v => [v.l, v.c]) })).filter(r => r.v.length)),
      pool: [...new Set([...d.shopUp, ...d.shopBasic].map(x => x.id))],
      own: d.own.map(s => ({ s: s.slug, aug: s.aug.flat().map(a => [a.l, a.c.map(c => c[1])]), noStart: s.noStart || undefined, off: s.disabled || undefined })),
      flex: d.flex.map(s => s.slug),
      changed: d.changedNote && { date: d.changedNote.date, rows: noteRows(d.changedNote.rows), rest: d.changedNote.rest, stale: d.changedNote.stale },
      faq: d.faq.map(f => [f.q, f.a]),
    };
    await fs.writeFile(path.join(ROOT, 'data/h', h.slug + '.json'), JSON.stringify(out) + '\n');
    heroes.push({ slug: h.slug, n: h.name, attr: d.hero.attr, attrRu: d.hero.attrRu, free: h.free || undefined, cost: d.hero.cost,
      win: h.win, pick: h.pick, delta: h.delta, verdict: h.verdict, build: h.build?.name });
  }
  for (const r of relics) if (I[r.id]) I[r.id].heroes = r.heroes;

  const [i, s, v] = await Promise.all([
    sprite('items.webp', icon.items, 'items', 88, 88, 64),
    sprite('spells.webp', icon.spells, 'spells', 128, 96, 96),
    sprite('souvenirs.webp', icon.souvenirs, 'souvenirs', 128, 96, 96),
  ]);
  await pool(heroes, 4, async h => {
    const fig = await sharp(await image(`heroes/${h.slug}-fig-480.webp`)).trim().toBuffer();
    await sharp(fig).resize(460, 460, { fit: 'inside' }).webp({ quality: 84 }).toFile(path.join(ROOT, `img/fig/${h.slug}.webp`));
    await sharp(fig).resize(240, 240, { fit: 'inside' }).webp({ quality: 80 }).toFile(path.join(ROOT, `img/fig/${h.slug}-s.webp`));
    await sharp(await image(`heroes/${h.slug}-sq-96.webp`)).webp({ quality: 82 }).toFile(path.join(ROOT, `img/face/${h.slug}.webp`));
  });
  for (const t of raw[heroes[0].slug].metaView.tree.branches) {
    await fs.writeFile(path.join(ROOT, 'img/up', base(t.icon)), await image(t.icon.slice(IMG.length)));
  }
  await fs.writeFile(path.join(ROOT, 'data/common.json'), JSON.stringify({
    updated: ov.generated, runs: ov.runs, matches: ov.matches, win: ov.win, level: ov.ascName,
    heroes, items: I, relics: R, souvenirs: S, alias, sprites: { i, s, v },
  }) + '\n');
  console.log(`Героев: ${heroes.length}, предметов: ${Object.keys(I).length}, реликвий: ${Object.keys(R).length}, сувениров: ${Object.keys(S).length}`);
  const noDesc = Object.values(S).filter(x => !x.desc).map(x => x.n);
  if (noDesc.length) console.log('Сувениры без описания:', noDesc.join(', '));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
