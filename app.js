import { craft } from './lavka.js';

const $ = s => document.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), body = $('#sheet-body');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const num = n => Number(n).toLocaleString('ru-RU');
const pc = n => num(n) + ' %';
const gold = n => `<span class="gold">${num(n)} зол.</span>`;
const tidy = s => s.replace(/\s*\n\s*/g, '\n').replace(/\n(?=(Активное|Пассивное|Переключаемое):)/g, '\n\n').trim();
const each = (a, f) => (a ?? []).map(f).join('');
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('balagan.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('balagan.' + k, JSON.stringify(v)); } catch {} },
};

// Как героев ищут по-русски
const RU = {
  'arc-warden': 'арк варден зет', axe: 'акс топор', 'bex-and-bogg': 'бекс и богг бог', 'crystal-maiden': 'кристалка цмка цм рилай cm', 'dark-seer': 'дарк сир дс ds',
  dawnbreaker: 'давнбрейкер донбрейкер валора', dazzle: 'дазл дазз', gyrocopter: 'гирокоптер гиро', hoodwink: 'худвинк белка', invoker: 'инвокер инвок',
  'keeper-of-the-light': 'кипер котл дед kotl', kez: 'кез', kunkka: 'кунка адмирал', largo: 'ларго', 'legion-commander': 'легион командер лега лк lc', lina: 'лина',
  marci: 'марси', mars: 'марс', mirana: 'мирана', muerta: 'муэрта муерта', oracle: 'оракул', snapfire: 'снапфаер бабка', sniper: 'снайпер', 'spirit-breaker': 'спирит брейкер бара sb',
  techies: 'течис минер минёр', timbersaw: 'тимберсо тимбер пила', 'troll-warlord': 'тролль варлорд', ursa: 'урса медведь', venomancer: 'веномансер веник', 'void-spirit': 'войд спирит', windranger: 'виндрейнджер вр wr виндранер',
};
const ATTR = [['', 'Все'], ['fav', '★ Мои'], ['str', 'Сила'], ['agi', 'Ловкость'], ['int', 'Интеллект'], ['all', 'Универсальные']];
const TABS = [['build', 'Билд'], ['shop', 'Лавка'], ['souv', 'Сувениры'], ['abil', 'Способности'], ['info', 'Ещё']];

let C, H = {};                       // общие данные и загруженные герои
let cur = null, tab = 'build', build = 0, homeY = 0, shown = null;
let q = '', attr = store.get('attr', ''), sort = store.get('sort', 'win');
let favs = store.get('favs', []), bags = store.get('bags', {}), shopHero = store.get('shopHero', '');

function ico(ref) {
  if (!ref) return '';
  const [k, n] = ref.split(':'), s = C.sprites[k], at = s?.at[n];
  if (at === undefined) return `<span class="ic ${esc(k)}"></span>`;
  const x = s.cols > 1 ? (at % s.cols) / (s.cols - 1) * 100 : 0, y = s.rows > 1 ? Math.floor(at / s.cols) / (s.rows - 1) * 100 : 0;
  const file = { i: 'items', s: 'spells', v: 'souvenirs' }[k];
  return `<span class="ic ${k}" style="background-image:url(img/${file}.webp);background-size:${s.cols * 100}% ${s.rows * 100}%;background-position:${x}% ${y}%"></span>`;
}
const hero = slug => C.heroes.find(h => h.slug === slug);
const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/['’\-]/g, '');

/* ---------- герои ---------- */
function home() {
  view.innerHTML = `<header class="top pad"><h1>Балаган безумия</h1><p class="soft">Нажмите на героя — откроется гайд. Процент — доля побед на «${esc(C.level)}» у опытных игроков.</p></header>
  <div class="tools pad"><div class="find"><input type="search" id="q" placeholder="Акс, лина, spirit…" aria-label="Найти героя" autocomplete="off" enterkeyhint="search" value="${esc(q)}">
    <select id="sort" aria-label="Порядок">${each([['win', 'По победам'], ['pick', 'Популярные'], ['n', 'По алфавиту']], ([v, l]) => `<option value="${v}"${v === sort ? ' selected' : ''}>${l}</option>`)}</select></div>
    <div class="chips">${each(ATTR, ([v, l]) => `<button class="chip" data-act="attr" data-v="${v}" aria-pressed="${v === attr}">${l}</button>`)}</div></div>
  <div class="pad" id="list"></div>
  <footer class="pad"><div class="foot"><div id="install"></div>
    <p class="soft">Данные на ${date(C.updated)}: ${num(C.runs)} забегов. Гайды, статистика и иконки — <a href="https://battlepass.ru/dota2/temnyy-karnaval/balagan-bezumiya/lavka">battlepass.ru</a>. Неофициальное приложение, не связано с BattlePass и Valve.</p></div></footer>`;
  list(); install();
}
const date = t => (typeof t === 'number' ? new Date(t * 1000) : new Date(t + 'T12:00')).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

function list() {
  const s = norm(q.trim());
  const a = C.heroes.filter(h => (!attr || (attr === 'fav' ? favs.includes(h.slug) : h.attr === attr)) && (!s || norm(h.n + ' ' + RU[h.slug]).includes(s)))
    .sort((x, y) => sort === 'n' ? x.n.localeCompare(y.n) : y[sort] - x[sort]);
  $('#list').innerHTML = a.length ? `<div class="grid">${each(a, h => `<a class="card ${h.attr}${h.verdict === 'top' ? ' top1' : ''}" href="#${h.slug}"><div class="rays"><img src="img/fig/${h.slug}-s.webp" alt="" loading="lazy" width="112" height="112"></div><b>${esc(h.n)}</b><span>${sort === 'pick' ? 'берут ' + pc(h.pick) : pc(h.win)}</span>${favs.includes(h.slug) ? '<i title="В моих">★</i>' : ''}</a>`)}</div>`
    : `<p class="none">${attr === 'fav' && !s ? 'Здесь появятся ваши герои. Откройте гайд и нажмите на звезду.' : 'Такого героя нет в режиме. Попробуйте другое имя или фильтр «Все».'}</p>`;
}

/* ---------- герой ---------- */
async function load(slug) {
  if (!H[slug]) {
    const r = await fetch(`data/h/${slug}.json`);
    if (!r.ok) throw new Error(r.status);
    H[slug] = await r.json();
  }
  return H[slug];
}
function heroPage(d) {
  const h = hero(d.slug), fav = favs.includes(h.slug);
  const order = [...C.heroes].sort((a, b) => a.n.localeCompare(b.n)), i = order.indexOf(h);
  const near = [order.at(i - 1), order[(i + 1) % order.length]];
  view.innerHTML = `<header class="hero rays ${h.attr}">
    <a class="round back" href="#" aria-label="Ко всем героям"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></a>
    <button class="round fav" data-act="fav" aria-pressed="${fav}" aria-label="В мои герои"><svg viewBox="0 0 24 24"><path d="M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z"/></svg></button>
    <img class="fig" src="img/fig/${h.slug}.webp" alt="">
    <div class="sign pad"><h1>${esc(h.n)}</h1><p class="soft">${esc(h.attrRu)} · ${h.free ? 'доступен сразу' : `открывается за ${num(h.cost)} шестерёнок`}</p>
    <dl class="facts"><div><dt>побед</dt><dd class="${h.verdict === 'top' ? 'top-v' : ''}">${pc(h.win)}</dd></div><div><dt>берут</dt><dd>${pc(h.pick)}</dd></div><div><dt>по популярности</dt><dd>${d.rank} из ${d.of}</dd></div></dl></div></header>
  <div class="tabs pad" role="tablist">${each(TABS, ([v, l]) => `<button role="tab" data-act="tab" data-v="${v}" aria-selected="${v === tab}">${l}</button>`)}</div>
  <div class="pad" id="tab" role="tabpanel"></div>
  <nav class="pager pad" aria-label="Соседние герои">${each(near, n => `<a href="#${n.slug}"><img src="img/face/${n.slug}.webp" alt="" loading="lazy"><span>${esc(n.n)}</span></a>`)}</nav>`;
  drawTab();
}
function drawTab() {
  const d = H[cur];
  $('#tab').innerHTML = { build: buildTab, shop: x => shop(x.slug), souv: souvTab, abil: abilTab, info: infoTab }[tab](d);
}

const cls = v => (v === 'top' || v === 'meta' ? 'top-v' : v === 'weak' ? 'weak-v' : '');
const itemRow = (x, extra = '') => `<button class="row" data-act="item" data-id="${esc(x.id)}">${ico(x.i)}<div><b>${esc(x.n)}</b>${extra}</div>${x.pct != null ? `<span class="pct">${pc(Math.round(x.pct))}</span><i class="bar1" style="width:${Math.min(100, x.pct)}%"></i>` : ''}</button>`;
const souvRow = (x, extra = '') => `<button class="row" data-act="souv" data-id="${esc(x.s)}">${ico(x.i)}<div><b>${esc(x.n)}</b>${extra}</div>${x.pct != null ? `<span class="pct">${pc(Math.round(x.pct))}</span><i class="bar1" style="width:${Math.min(100, x.pct)}%"></i>` : ''}</button>`;
const augRow = a => `<div class="row"><div><b>${esc(a.l)} <span class="q ${esc(a.r)}">${esc(a.v)}</span></b><small>${esc(a.ab)} · <span class="q ${esc(a.r)}">${esc(a.rn.toLowerCase())}</span></small></div><span class="pct">${pc(Math.round(a.pct))}</span><i class="bar1" style="width:${Math.min(100, a.pct)}%"></i></div>`;

function buildTab(d) {
  const b = d.builds[build] ?? d.builds[0], g = d.guide;
  const sig = n => (b.sig[n] ? `<small class="top-v">в ${num(Math.round(b.sig[n] * 10) / 10)} раза чаще, чем в других билдах</small>` : '');
  return `<p class="lead">${esc(d.answer)}</p>
  <section><h2>Билды</h2><div class="builds">${each(d.builds, (x, i) => `<button data-act="build" data-v="${i}" aria-pressed="${x === b}">${ico(x.i)}<b>${esc(x.name)}</b><span>${pc(Math.round(x.share))} забегов<br><em class="${cls(x.verdict)}" style="font-style:normal">${esc(x.label)}</em></span></button>`)}</div>
  <div class="nums"><div><b>${pc(b.pass)}</b><small>побед среди дошедших до 10-го раунда, в среднем у героя ${pc(d.pass)}</small></div><div><b>${pc(Math.round(b.m.final_boss))}</b><small>доходят до финального босса</small></div>${b.m.clear_min ? `<div><b>${Math.round(b.m.clear_min)} мин</b><small>средняя победа</small></div>` : `<div><b>${num(b.m.bp_mean)}</b><small>очков улучшений в среднем у игрока</small></div>`}<div><b>${num(b.n)}</b><small>${b.conf === 3 ? 'забегов, оценка надёжная' : 'забегов в выборке'}</small></div></div></section>
  <section><h2>Предметы к концу забега</h2><small>Доля забегов билда. Нажмите на предмет, чтобы увидеть рецепт.</small><div class="list">${b.boots ? itemRow(b.boots, '<small>ботинки</small>') : ''}${each(b.items, x => itemRow(x, (x.relic ? '<span class="tag r">реликвия</span> ' : '') + sig(x.n)))}</div></section>
  ${b.openers.length ? `<section><h2>Что купить первым</h2><div class="list">${each(b.openers, x => itemRow(x))}</div></section>` : ''}
  <section><h2>Примочки</h2><small>Доля забегов билда, где их ставят.</small><div class="list">${each([...b.core, ...b.secondary, ...b.generic], augRow)}</div></section>
  <section><h2>Сувениры</h2><div class="list">${each(b.start, x => souvRow(x, '<span class="tag">стартовый</span>'))}${each(b.souv, x => souvRow(x))}</div></section>
  ${b.addons.length ? `<section><h2>Чем дополняют билд</h2><div class="list">${each(b.addons, a => `<div class="row">${ico(a.i)}<div><b>${esc(a.n)}</b>${a.needs ? `<small>нужен ${esc(typeof a.needs === 'string' ? a.needs : a.needs.name ?? '')}</small>` : ''}</div><span class="pct">${pc(Math.round(a.pct))}</span><i class="bar1" style="width:${Math.min(100, a.pct)}%"></i></div>`)}</div></section>` : ''}
  ${g ? guide(g) : ''}
  <section><h2>Куда вложить шестерёнки</h2><small>Доля игроков, которые качают ветку.</small><ul class="tree">${each(d.tree.b, t => `<li><img src="img/up/${esc(t.i)}" alt=""><span>${esc(t.n)}</span><b>${pc(Math.round(t.any))}</b><u><i style="width:${t.any}%;background:${esc(t.c)}"></i></u></li>`)}</ul>
  ${each(b.tree, t => `<p class="soft" style="margin-top:12px">В этом билде «${esc(t.n)}» качают ${pc(Math.round(t.any))} игроков, у героя в целом — ${pc(Math.round(t.hero))}.</p>`)}${d.tree.tip ? `<p class="note" style="margin-top:14px">${esc(d.tree.tip)}</p>` : ''}</section>`;
}
function guide(g) {
  return `<section class="txt"><h2>Как играть</h2>${each(g.intro, p => `<p>${esc(p)}</p>`)}<p>${esc(g.main[0].toUpperCase() + g.main.slice(1))}</p></section>
  <section><h2>Порядок прокачки</h2><div class="list">${each(g.skills, s => `<div class="row">${ico(s.i)}<div><b>${esc(s.n)}</b><p>${esc(s.t)}</p></div></div>`)}</div></section>
  <section><h2>Зачем эти предметы</h2><div class="list">${each(g.items, x => `<button class="row" data-act="item" data-id="${esc(x.id)}">${ico(x.i)}<div><b>${esc(x.n)} ${x.core ? '<span class="tag">основа</span>' : ''}</b><p>${esc(x.t)}${x.via ? ` Собирается через ${esc(x.via)} (${num(x.viaC)}).` : ''}</p></div>${x.c ? `<span class="gold">${num(x.c)}</span>` : ''}</button>`)}</div></section>
  ${g.sit.length ? `<section><h2>По ситуации</h2><div class="minis">${each(g.sit, x => `<button data-act="item" data-id="${esc(x.id)}">${ico(x.i)}${esc(x.n)}</button>`)}</div></section>` : ''}
  <section><h2>Какие реликвии искать</h2><div class="list">${each(g.relics, x => `<button class="row" data-act="item" data-id="${esc(x.id)}">${ico(x.i)}<div><b>${esc(x.n)}</b><p>${esc(x.t)}</p></div></button>`)}</div></section>
  <section><h2>Какие сувениры брать</h2><div class="list">${each(g.souv, x => `<button class="row" data-act="souv" data-id="${esc(x.s)}">${ico(x.i)}<div><b>${esc(x.n)}</b><p>${esc(x.t)}</p></div></button>`)}</div>${g.note ? `<p class="note" style="margin-top:12px">${esc(g.note)}</p>` : ''}</section>`;
}
function souvTab(d) {
  return `<section><h2>Свои сувениры</h2><small>Нажмите, чтобы прочитать описание и примочки.</small><div class="list">${each(d.own, o => { const s = C.souvenirs[o.s]; return souvRow({ s: o.s, ...s }, `<small>${s.c ? num(s.c) + ' зол.' : ''}${o.noStart ? ' · не бывает стартовым' : ''}${o.off ? ' · отключён' : ''}</small>`); })}</div></section>
  <section><h2>Из общего пула</h2><div class="minis" style="margin-top:12px">${each(d.flex, k => `<button data-act="souv" data-id="${esc(k)}">${ico(C.souvenirs[k].i)}${esc(C.souvenirs[k].n)}</button>`)}</div></section>`;
}
const lv = v => `<ul class="lv">${each(v, ([l, c]) => `<li>${esc(l)}<div style="grid-template-columns:repeat(${c.length},1fr)">${c.map((x, i) => `<span class="${['common', 'uncommon', 'rare', 'legendary'][i + 4 - c.length] ?? ''}">${esc(x)}</span>`).join('')}</div></li>`)}</ul>`;
function abilTab(d) {
  const names = new Set(d.abilities.map(a => a.n)), used = new Set();
  const rows = n => { if (used.has(n)) return []; used.add(n); return d.augs.filter(a => a.n === n); };
  const augs = r => (r.length ? `<h3>Примочки</h3><small>По редкости: обычная, необычная, редкая, легендарная.</small>${each(r, a => (a.t ? `<small>${esc(a.t[0].toUpperCase() + a.t.slice(1))}</small>` : '') + lv(a.v))}` : '');
  const other = [...new Set(d.augs.map(a => a.n))].filter(n => !names.has(n));
  return `<section style="margin-top:12px">${each(d.abilities, a => `<details><summary>${ico(a.i)}<div><b>${esc(a.n)}</b><small>${a.innate ? 'врождённая · ' : ''}${esc(a.st)}</small></div></summary><div class="in">${a.desc ? `<p class="pre">${esc(a.desc)}</p>` : ""}
    ${each(a.notes, n => `<p class="soft">${esc(n)}</p>`)}${a.scepter ? `<p class="note"><b>Aghanim's Scepter.</b> ${esc(a.scepter)}</p>` : ''}${a.shard ? `<p class="note"><b>Aghanim's Shard.</b> ${esc(a.shard)}</p>` : ''}
    ${a.v.length ? `<dl class="kv">${each(a.v, ([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`)}</dl>` : ''}${augs(rows(a.n))}</div></details>`)}</section>
  ${other.length ? `<section><h2>Другие примочки</h2>${each(other, n => `<details><summary><div><b>${esc(n)}</b></div></summary><div class="in">${augs(rows(n))}</div></details>`)}</section>` : ''}`;
}
function infoTab(d) {
  const ch = d.changed, up = { buff: 'Усилили', nerf: 'Ослабили' };
  return `${ch ? `<section><h2>Что изменилось ${date(ch.date)}</h2><ul class="note">${each(ch.rows, r => `<li>${up[r.k] ? `<b class="${r.k === 'buff' ? 'top-v' : 'weak-v'}">${up[r.k]}.</b> ` : ''}${esc(r.t)}</li>`)}${ch.rest ? `<li>${esc(ch.rest)}.</li>` : ''}</ul>${ch.stale ? `<small>${esc(ch.stale.replace(' ниже', ''))}</small>` : ''}</section>` : ''}
  <section><h2>Характеристики</h2><dl class="kv">${each(d.stats, s => `<div><dt>${esc(s.l)}</dt><dd>${esc(s.v)}</dd></div>`)}</dl></section>
  <section><h2>Вопросы</h2><div>${each(d.faq, ([a, b]) => `<details><summary><div><b>${esc(a)}</b></div></summary><div class="in"><p>${esc(b)}</p></div></details>`)}</div></section>
  <section><a class="btn alt" href="https://battlepass.ru/dota2/temnyy-karnaval/balagan-bezumiya/geroi/${esc(d.slug)}">Гайд на battlepass.ru</a></section>`;
}

/* ---------- лавка ---------- */
const relicsOf = slug => Object.keys(C.items).filter(id => C.items[id].a && C.items[id].p && (!slug || C.items[id].heroes?.includes(slug)));
function shop(slug) {
  const bag = bags[slug] ?? [], I = C.items, relics = relicsOf(slug);
  const slots = Math.max(6, bag.length + (bag.length % 3 ? 3 - bag.length % 3 : 3));
  let out = `<section style="margin-top:14px"><h2>Что уже куплено</h2><div class="slots">${each(bag, (id, i) => `<button data-act="drop" data-v="${i}" aria-label="Убрать ${esc(I[id].n)}">${ico(I[id].i)}${esc(I[id].n)}</button>`)}${Array.from({ length: slots - bag.length }, (_, i) => `<button class="add${i ? '' : ' on'}" data-act="pick">${i ? '' : '+ Добавить'}</button>`).join('')}</div>
    ${bag.length ? '<button class="soft" data-act="clear" style="min-height:44px;padding-right:16px">Очистить всё</button>' : ''}</section>`;
  const row = r => `<button class="row" data-act="item" data-id="${r.id}">${ico(I[r.id].i)}<div><b>${esc(I[r.id].n)}</b><div class="need">${each(r.miss, id => `<span>${ico(I[id].i)}${esc(I[id].n)}</span>`)}${r.recipe ? `<span>${ico('i:recipe')}рецепт ${num(r.recipe)}</span>` : ''}${!r.miss.length && !r.recipe ? '<span style="padding-left:8px">всё есть</span>' : ''}</div></div><span class="gold">${r.cost ? '+' + num(r.cost) : 'готово'}</span></button>`;
  if (bag.length) {
    const own = craft(I, relics, bag);
    const pool = slug ? H[slug].pool : Object.keys(I);
    const rest = craft(I, pool.filter(id => !I[id].a && I[id].p), bag);
    out += `<section><h2>Соберутся реликвии</h2><small>Чего не хватает и сколько золота доплатить.</small>${own.length ? `<div class="list">${each(own, row)}</div>` : '<p class="note">Из этого набора реликвия не выйдет. Добавьте другой предмет или смотрите обычные предметы ниже.</p>'}</section>
    ${rest.length ? `<section><h2>Обычные предметы</h2><div class="list">${each(rest.slice(0, 12), row)}</div></section>` : ''}`;
  } else {
    out += `<section><h2>${slug ? 'Реликвии героя' : 'Все реликвии'}</h2><small>От дешёвых к дорогим. Добавьте купленное выше — покажем, что из этого соберётся.</small><div class="list">${each(relics.sort((a, b) => I[a].c - I[b].c), id => `<button class="row" data-act="item" data-id="${id}">${ico(I[id].i)}<div><b>${esc(I[id].n)}</b><div class="need">${each(I[id].p[0], p => `<span>${ico(I[p].i)}${esc(I[p].n)}</span>`)}</div></div><span class="gold">${num(I[id].c)}</span></button>`)}</div></section>`;
  }
  return out;
}
async function lavka() {
  if (shopHero) await load(shopHero);
  if (cur !== 'lavka') return;
  const x = $('.strip')?.scrollLeft ?? 0;
  view.innerHTML = `<header class="top pad"><h1>Лавка</h1><p class="soft">Выберите героя и отметьте, что купили: у каждого свой набор реликвий.</p></header>
  <div class="pad"><div class="strip"><button data-act="who" data-v="" aria-pressed="${!shopHero}"><em>Все</em>Любой</button>${each([...C.heroes].sort((a, b) => a.n.localeCompare(b.n)), h => `<button data-act="who" data-v="${h.slug}" aria-pressed="${h.slug === shopHero}"><img src="img/face/${h.slug}.webp" alt="" loading="lazy" width="58" height="58">${esc(h.n)}</button>`)}</div>
  <div id="tab">${shop(shopHero)}</div></div>`;
  $('.strip').scrollLeft = x;
}
const who = () => (cur === 'lavka' ? shopHero : cur);
function setBag(f) {
  const k = who(), b = [...(bags[k] ?? [])];
  bags[k] = f(b) ?? b;
  store.set('bags', bags);
  $('#tab').innerHTML = shop(k);
}
let pq = '';
function picker() {
  pq = '';
  open(`<div class="stick"><input type="search" id="pq" placeholder="Вангард, бкб, sange…" aria-label="Найти предмет" autocomplete="off" style="width:100%"></div><div id="picks"></div><button class="btn done" data-act="close">Готово</button>`, true);
  picks();
}
function picks() {
  const k = who(), I = C.items, s = norm(pq.trim()), bag = bags[k] ?? [];
  const base = new Set(relicsOf(k).flatMap(id => I[id].p.flat()));
  const a = (k ? H[k].pool : Object.keys(I)).filter(id => I[id].c && (!s || norm(I[id].n + ' ' + (C.alias[id] ?? []).join(' ')).includes(s)))
    .sort((x, y) => base.has(y) - base.has(x) || I[x].n.localeCompare(I[y].n));
  $('#picks').innerHTML = a.length ? `<div class="pick">${each(a, id => { const n = bag.filter(b => b === id).length; return `<button data-act="add" data-id="${id}" class="${n ? 'on' : ''}">${ico(I[id].i)}${esc(I[id].n)}${n ? `<em>${n}</em>` : ''}</button>`; })}</div>` : `<p class="none">${k ? `В пуле ${esc(hero(k).n)} такого предмета нет.` : 'Такого предмета нет.'}</p>`;
}

/* ---------- шторка ---------- */
let trail = [];
function open(html, fresh) {
  if (fresh) trail = [];
  body.innerHTML = html;
  if (!sheet.open) { sheet.showModal(); sheet.focus?.(); }
  sheet.scrollTop = 0;
}
const backBtn = () => (trail.length > 1 ? '<button class="btn alt" data-act="prev">Назад</button>' : '');
function itemSheet(id) {
  const x = C.items[id], r = C.relics[id];
  if (!x) return;
  const slug = cur === 'lavka' ? shopHero : hero(cur) ? cur : '';
  const tree = (p, deep) => `<div class="rec">${each(p, q => { const y = C.items[q]; return `<div><button data-act="item" data-id="${q}">${ico(y.i)}<span>${esc(y.n)}</span><span class="gold">${y.c ? num(y.c) : ''}</span></button>${y.p && deep < 3 ? tree(y.p[0], deep + 1) : ''}</div>`; })}</div>`;
  const pool = slug && H[slug] ? new Set([...H[slug].pool, ...relicsOf(slug)]) : null;
  const into = Object.keys(C.items).filter(k => C.items[k].p?.some(p => p.includes(id)) && (!pool || pool.has(k)));
  open(`<div class="sh">${ico(x.i)}<div><h2>${esc(x.n)}</h2><p>${x.a ? '<span class="tag r">реликвия</span> ' : ''}${x.c ? gold(x.c) : ''}</p></div></div>
    ${r?.stats?.length ? `<p class="pre">${r.stats.map(esc).join('\n')}</p>` : ''}${r?.desc ? `<p class="soft pre">${esc(tidy(r.desc))}</p>` : ''}
    ${each(x.p, (p, i) => `<h3>${i ? 'Или так' : 'Рецепт'}</h3>${tree(p, 0)}${x.r ? `<div class="rec"><div class="rc">${ico('i:recipe')}<span>Свиток рецепта</span><span class="gold">${num(x.r)}</span></div></div>` : ''}`)}
    ${!x.p ? '<p class="soft">Простой предмет, собирать не нужно.</p>' : ''}
    ${into.length ? `<h3>Из него собирают${slug ? ' у ' + esc(hero(slug).n) : ''}</h3><div class="minis">${each(into, k => `<button data-act="item" data-id="${k}">${ico(C.items[k].i)}${esc(C.items[k].n)}</button>`)}</div>` : ''}
    ${x.a && x.heroes ? `<p class="soft">Доступна ${x.heroes.length} героям из ${C.heroes.length}.</p>` : ''}${backBtn()}`);
}
function souvSheet(k) {
  const s = C.souvenirs[k], o = H[cur]?.own.find(x => x.s === k);
  if (!s) return;
  open(`<div class="sh">${ico(s.i)}<div><h2>${esc(s.n)}</h2><p>${s.c ? gold(s.c) : ''} ${s.attack === 'melee' ? '<span class="tag">ближний бой</span>' : s.attack === 'ranged' ? '<span class="tag">дальний бой</span>' : ''}</p></div></div>
    <p class="pre">${s.desc ? esc(tidy(s.desc)) : 'Описания этого сувенира на сайте нет.'}</p>${o?.aug.length ? `<h3>Примочки сувенира</h3>${lv(o.aug)}` : ''}${backBtn()}`);
}
const sheetFor = e => (e[0] === 'item' ? itemSheet(e[1]) : souvSheet(e[1]));

/* ---------- установка ---------- */
let prompt_ = null;
const framed = (() => { try { return self !== top; } catch { return true; } })();
function install() {
  const el = $('#install');
  if (!el) return;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (framed || matchMedia('(display-mode: standalone)').matches || navigator.standalone) el.innerHTML = '';
  else if (prompt_) el.innerHTML = '<button class="btn" data-act="install">Установить на телефон</button>';
  else if (ios) el.innerHTML = '<p class="note">Чтобы установить: в Safari нажмите «Поделиться», затем «На экран „Домой“». Гайды будут открываться без интернета.</p>';
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt_ = e; install(); });
addEventListener('appinstalled', () => { prompt_ = null; install(); });

/* ---------- события ---------- */
const acts = {
  attr(v) { attr = v; store.set('attr', v); document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.v === v)); list(); },
  tab(v) { tab = v; document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v)); drawTab(); toTabs(); },
  build(v) { const y = scrollY; build = +v; drawTab(); scrollTo(0, y); },
  fav(_, el) { const on = !favs.includes(cur); favs = on ? [...favs, cur] : favs.filter(x => x !== cur); store.set('favs', favs); el.setAttribute('aria-pressed', on); },
  item(_, el) { const e = ['item', el.dataset.id]; if (!C.items[e[1]]) return; if (!sheet.open) trail = []; trail.push(e); sheetFor(e); },
  souv(_, el) { const e = ['souv', el.dataset.id]; if (!sheet.open) trail = []; trail.push(e); sheetFor(e); },
  prev() { trail.pop(); sheetFor(trail.at(-1)); },
  close() { sheet.close(); },
  who(v) { shopHero = v; store.set('shopHero', v); lavka().catch(fail); },
  pick: picker,
  add(_, el) { const id = el.dataset.id, y = sheet.scrollTop; setBag(b => { b.push(id); }); picks(); sheet.scrollTop = y; },
  drop(v) { setBag(b => { b.splice(+v, 1); }); },
  clear() { setBag(() => []); },
  async install() { const p = prompt_; prompt_ = null; await p?.prompt(); install(); },
};
function toTabs() {
  const t = $('.tabs'), y = $('.hero').offsetHeight;
  t.querySelector('[aria-selected=true]').scrollIntoView({ block: 'nearest', inline: 'center' });
  if (scrollY > y) scrollTo(0, y + 8);
}
document.addEventListener('click', e => {
  if (e.target === sheet) return sheet.close();
  const el = e.target.closest('[data-act]');
  if (el) acts[el.dataset.act]?.(el.dataset.v, el);
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { q = e.target.value; list(); }
  if (e.target.id === 'pq') { pq = e.target.value; picks(); }
  if (e.target.id === 'sort') { sort = e.target.value; store.set('sort', sort); list(); }
});

function fail(e) {
  console.error(e);
  view.innerHTML = '<div class="none pad"><p>Не удалось загрузить данные. Проверьте интернет и попробуйте ещё раз.</p><p style="margin-top:16px"><button class="btn" id="again">Повторить</button></p></div>';
  $('#again').onclick = () => (C ? route() : location.reload());
}
let last = 0;
addEventListener('scroll', () => { if (shown === 'home') homeY = scrollY; }, { passive: true });
async function route() {
  const key = decodeURIComponent(location.hash.slice(1)), turn = ++last;
  if (sheet.open) sheet.close();
  shown = null;
  try {
    if (key === 'lavka') { cur = key; await lavka(); if (turn === last) scrollTo(0, 0); }
    else if (hero(key)) {
      const d = await load(key);
      if (turn !== last) return;
      if (cur !== key) build = 0;
      cur = key; heroPage(d); scrollTo(0, 0);
      const t = $('.tabs [aria-selected=true]'); t.parentNode.scrollLeft = t.offsetLeft - 80;
    } else { const y = homeY; cur = null; tab = 'build'; home(); scrollTo(0, y); shown = 'home'; }
  } catch (e) { if (turn === last) fail(e); return; }
  if (turn !== last) return;
  document.title = hero(key) ? `${hero(key).n} — гайд` : key === 'lavka' ? 'Лавка «Балагана»' : 'Гайды «Балагана»';
  document.querySelectorAll('.bar a').forEach(a => { (a.dataset.nav === 'lavka') === (key === 'lavka') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
}
history.scrollRestoration = 'manual';
addEventListener('hashchange', route);
try {
  const r = await fetch('data/common.json');
  if (!r.ok) throw new Error(r.status);
  C = await r.json();
  if (shopHero && !hero(shopHero)) shopHero = '';
  await route();
} catch (e) { fail(e); }
if ('serviceWorker' in navigator && !framed) navigator.serviceWorker.register('sw.js').catch(() => {});
