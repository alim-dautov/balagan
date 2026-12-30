import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { solve, craft } from '../lavka.js';
const { items, heroes } = JSON.parse(fs.readFileSync(new URL('../data/common.json', import.meta.url)));
const id = n => Object.keys(items).find(k => items[k].n === n);
const bag = (...n) => new Map(n.map(x => [id(x), 1]));
const names = r => r.miss.map(x => items[x].n).sort();

test('Vanguard → Minotaur Horn: Sange и Wind Lace, 2225 золота (как в FAQ сайта)', () => {
  const r = solve(items, id('Minotaur Horn'), bag('Vanguard'));
  assert.deepEqual([r.cost, r.recipe, names(r)], [2225, 0, ['Sange', 'Wind Lace']]);
});
test("Falcon Blade → Prince's Knife: Mage Slayer и рецепт 750, 3850 золота (как в FAQ сайта)", () => {
  const r = solve(items, id("Prince's Knife"), bag('Falcon Blade'));
  assert.deepEqual([r.cost, r.recipe, names(r)], [3850, 750, ['Mage Slayer']]);
});
test('часть части тоже засчитывается', () => {
  const r = solve(items, id('Minotaur Horn'), bag('Ogre Axe'));
  assert.equal(r.cost, items[id('Minotaur Horn')].c - items[id('Ogre Axe')].c);
});
test('один предмет не тратится дважды', () => {
  for (const [k, x] of Object.entries(items)) for (const p of x.p ?? []) {
    const twice = p.find((a, i) => p.indexOf(a) !== i);
    if (twice) assert.ok(solve(items, k, new Map([[twice, 1]])).miss.includes(twice), x.n);
  }
});
// У шести предметов цена в файлах игры чуть расходится с суммой частей — это данные сайта, не ошибка сборки
test('цена предмета сходится с суммой частей и рецепта до 300 золота', () => {
  const off = x => Math.min(...x.p.map(p => Math.abs(p.reduce((s, y) => s + items[y].c, x.r ?? 0) - x.c)));
  assert.deepEqual(Object.values(items).filter(x => x.p && off(x) > 300).map(x => x.n), []);
});
test('пустой инвентарь ничего не собирает', () => assert.deepEqual(craft(items, Object.keys(items), []), []));
test('файлы всех героев на месте и ссылаются на известные предметы', () => {
  assert.equal(heroes.length, 31);
  for (const h of heroes) {
    const d = JSON.parse(fs.readFileSync(new URL(`../data/h/${h.slug}.json`, import.meta.url)));
    assert.ok(d.builds.length && d.abilities.length && d.pool.length, h.slug);
    for (const p of d.pool) assert.ok(items[p], `${h.slug}: ${p}`);
    for (const f of [`fig/${h.slug}.webp`, `fig/${h.slug}-s.webp`, `face/${h.slug}.webp`]) assert.ok(fs.existsSync(new URL('../img/' + f, import.meta.url)), f);
  }
});
