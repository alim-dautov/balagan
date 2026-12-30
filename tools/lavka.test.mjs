// Расчёт лавки на зафиксированных ценах (примеры из FAQ сайта), чтобы патчи баланса не ломали тест
import test from 'node:test';
import assert from 'node:assert/strict';
import { solve, craft } from '../lavka.js';
const items = {
  horn: { c: 3925, p: [['sange', 'vanguard', 'lace']] }, vanguard: { c: 1700, p: [['vit', 'roh']] }, vit: { c: 1000 }, roh: { c: 700 },
  sange: { c: 2000, r: 550, p: [['ogre', 'belt']] }, ogre: { c: 1000 }, belt: { c: 450 }, lace: { c: 225 },
  knife: { c: 4700, r: 750, p: [['falcon', 'slayer']] }, falcon: { c: 1125 }, slayer: { c: 3100 },
  twin: { c: 900, p: [['belt', 'belt']] },
  alt: { c: 1450, p: [['ogre', 'belt'], ['roh', 'belt']], r: 100 },
};
const go = (id, ...bag) => { const { cost, miss, recipe } = solve(items, id, new Map(bag.map(x => [x, bag.filter(y => y === x).length]))); return { cost, miss, recipe }; };

test('Vanguard → Minotaur Horn: Sange и Wind Lace, 2225', () => assert.deepEqual(go('horn', 'vanguard'), { cost: 2225, miss: ['sange', 'lace'], recipe: 0 }));
test("Falcon Blade → Prince's Knife: Mage Slayer и рецепт, 3850", () => assert.deepEqual(go('knife', 'falcon'), { cost: 3850, miss: ['slayer'], recipe: 750 }));
test('часть части засчитывается', () => assert.deepEqual(go('horn', 'ogre'), { cost: 2925, miss: ['belt', 'vanguard', 'lace'], recipe: 550 }));
test('один предмет не тратится дважды', () => assert.deepEqual(go('twin', 'belt').miss, ['belt']));
test('два одинаковых засчитываются оба', () => assert.equal(go('twin', 'belt', 'belt').cost, 0));
test('из двух рецептов берётся тот, что дешевле', () => assert.equal(go('alt', 'belt').cost, 800));
test('пустой инвентарь ничего не собирает', () => assert.deepEqual(craft(items, Object.keys(items), []), []));
