// Проверка скачанных данных: если сайт поменялся или отдал неполное, обновление не попадёт в приложение
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url)));
const has = f => assert.ok(fs.statSync(new URL('../' + f, import.meta.url)).size > 100, f);
const { heroes, items, relics, souvenirs, sprites, updated, runs } = read('data/common.json');
const icon = (ref, at) => { const [k, n] = String(ref).split(':'); assert.ok(sprites[k]?.at[n] !== undefined, `${at}: нет иконки ${ref}`); };

test('общие данные', () => {
  assert.ok(heroes.length >= 31 && Object.keys(relics).length >= 20 && Object.keys(souvenirs).length >= 100);
  assert.ok(updated > 1.79e9 && runs > 1000);
  for (const h of heroes) assert.ok(h.n && /^(str|agi|int|all)$/.test(h.attr) && h.win > 0 && h.pick > 0, h.slug);
});
test('предметы и рецепты', () => {
  for (const [id, x] of Object.entries(items)) {
    assert.ok(x.n, id); if (x.c) icon(x.i, id);
    for (const p of x.p ?? []) for (const q of p) assert.ok(items[q]?.c > 0, `${id}: ${q}`);
  }
  assert.ok(Object.values(items).filter(x => x.a && x.p && x.heroes?.length).length >= 20);
});
test('гайды героев', () => {
  for (const h of heroes) {
    const d = read(`data/h/${h.slug}.json`);
    assert.ok(d.slug === h.slug && d.answer && d.builds.length && d.abilities.length && d.own.length && d.stats.length, h.slug);
    for (const b of d.builds) { assert.ok(b.name && b.share > 0 && b.n > 0 && b.pass > 0 && b.items.length, `${h.slug}: ${b.name}`); icon(b.i, h.slug); }
    for (const p of d.pool) assert.ok(items[p], `${h.slug}: ${p}`);
    for (const s of [...d.own.map(o => o.s), ...d.flex]) assert.ok(souvenirs[s], `${h.slug}: ${s}`);
    has(`img/fig/${h.slug}.webp`); has(`img/fig/${h.slug}-s.webp`); has(`img/face/${h.slug}.webp`);
  }
});
