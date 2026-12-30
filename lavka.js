// Сборка предмета из инвентаря: что использовать, чего не хватает и сколько доплатить.
// bag — Map(id → количество). Возвращает { cost, miss: [id], recipe, used: [id], bag }.
export function solve(items, id, bag, root = true) {
  const it = items[id];
  if (!root && bag.get(id) > 0) {
    const left = new Map(bag);
    left.set(id, left.get(id) - 1);
    return { cost: 0, miss: [], recipe: 0, used: [id], bag: left };
  }
  let best = { cost: it.c ?? 0, miss: [id], recipe: 0, used: [], bag };
  for (const parts of it.p ?? []) {
    let left = bag;
    const sum = { cost: it.r ?? 0, miss: [], recipe: it.r ?? 0, used: [] };
    for (const part of parts) {
      const s = solve(items, part, left, false);
      left = s.bag;
      sum.cost += s.cost; sum.recipe += s.recipe;
      sum.miss.push(...s.miss); sum.used.push(...s.used);
    }
    if (sum.used.length && (!best.used.length || sum.cost < best.cost)) best = { ...sum, bag: left };
  }
  return best;
}
// Всё из targets, на что годится хоть что-то из инвентаря; сначала — где доплата меньше
export function craft(items, targets, list) {
  const bag = new Map();
  for (const id of list) bag.set(id, (bag.get(id) ?? 0) + 1);
  return targets.map(id => ({ id, ...solve(items, id, bag) }))
    .filter(x => x.used.length)
    .sort((a, b) => a.cost - b.cost);
}
