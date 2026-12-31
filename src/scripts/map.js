import WORLD from '../data/world.json';
import FOOT from '../data/footprints.json';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const N = WORLD.names;
const all = Object.values(WORLD.groups).flat();
const base = document.body.dataset.base;
const svg = $('map');
const make = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.append(e);
  return e;
};

// 可以被预览版的编辑面板替换的状态
const S = { lit: new Set(Object.keys(FOOT)), now: 'US', onpick: null };
let view = '全球';
let box = WORLD.views[view];
let raf;

const defs = make('defs', {}, svg);
const glow = make('radialGradient', { id: 'glow' }, defs);
make('stop', { offset: 0, 'stop-color': '#ffeebb', 'stop-opacity': 0.6 }, glow);
make('stop', { offset: 1, 'stop-color': '#ffeebb', 'stop-opacity': 0 }, glow);
const land = make('g', {}, svg);
const halo = make('g', { class: 'halo' }, svg);
const top = make('g', {}, svg);
const dots = make('g', {}, svg);
const parts = {};
const register = (code, e) => {
  if (!code) return;
  e.dataset.c = code;
  make('title', {}, e).textContent = N[code];
  (parts[code] ??= []).push(e);
};
for (const [code, d] of WORLD.shapes) register(code, make('path', { d }, land));
for (const code of WORLD.small) {
  register(code, make('circle', { class: 'dot', cx: WORLD.cen[code][0], cy: WORLD.cen[code][1], r: 0 }, dots));
}

// 小国的圆点和光晕保持固定的屏幕大小
function size() {
  svg.setAttribute('viewBox', box.join(' '));
  const s = Math.max(box[2] / svg.clientWidth, box[3] / svg.clientHeight);
  for (const e of dots.children) {
    e.setAttribute('r', S.lit.has(e.dataset.c) ? 3.4 * s : box[2] < 500 || S.onpick ? 2.2 * s : 0);
  }
  const r = svg.clientWidth > 700 ? 36 : 22;
  for (const e of halo.children) e.setAttribute('r', r * s);
}

function zoom(to) {
  cancelAnimationFrame(raf);
  const from = [...box];
  const t0 = performance.now();
  const D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 700;
  const step = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / D));
    const e = 1 - (1 - k) ** 3;
    box = from.map((v, i) => v + (to[i] - v) * e);
    size();
    if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

function word(text, on, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'word';
  b.textContent = text;
  b.setAttribute('aria-pressed', on);
  b.onclick = fn;
  return b;
}

const order = () => all.filter((c) => S.lit.has(c));

function paint() {
  for (const c in parts) {
    for (const e of parts[c]) {
      if (e.tagName === 'path') {
        const g = S.lit.has(c) ? top : land;
        if (e.parentNode !== g) g.append(e);
      }
      e.classList.toggle('on', S.lit.has(c));
      e.classList.toggle('now', c === S.now && !S.onpick);
    }
  }
  halo.replaceChildren();
  for (const c of S.lit) make('circle', { cx: WORLD.cen[c][0], cy: WORLD.cen[c][1], fill: 'url(#glow)' }, halo);
  $('n').textContent = S.lit.size;
  size();
  $('lit').replaceChildren(...order().map((c) => word(N[c], c === S.now, () => show(c))));
}

function show(code) {
  S.now = code;
  const f = FOOT[code] || {};
  const card = $('card');
  const add = (tag, text, cls) => {
    const e = document.createElement(tag);
    e.textContent = text;
    if (cls) e.className = cls;
    card.append(e);
    return e;
  };
  card.replaceChildren();
  add('h2', N[code]);
  if (f.cities) add('p', f.cities, 'places');
  add('p', f.note || (S.lit.has(code) ? '来过这里。照片和故事，之后慢慢写。' : '这里还没有点亮。'));
  if (f.essays) {
    const row = add('p', '', 'reads');
    for (const [name, path] of f.essays) {
      const a = document.createElement('a');
      a.href = `${base}${path}/`;
      a.textContent = `读${name}`;
      row.append(a);
    }
  }
  paint();
}

svg.addEventListener('click', (e) => {
  const c = e.target.closest?.('[data-c]')?.dataset.c;
  if (c) (S.onpick || show)(c);
});

function views() {
  $('views').replaceChildren(
    ...Object.keys(WORLD.views).map((v) => word(v, v === view, () => { view = v; views(); zoom(WORLD.views[v]); })),
  );
}

const strip = $('strip');
const move = (d) => strip.scrollBy({ left: d * strip.clientWidth * 0.8, behavior: 'smooth' });
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);

views();
show('US');
const ro = new ResizeObserver(size);
ro.observe(svg);
window.walk = { S, WORLD, all, order, paint, show, word };
document.dispatchEvent(new Event('walk'));
