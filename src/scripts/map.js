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

const land = make('g', {}, svg);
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

// 小国的圆点保持固定的屏幕大小
function size() {
  svg.setAttribute('viewBox', box.join(' '));
  const s = Math.max(box[2] / svg.clientWidth, box[3] / svg.clientHeight);
  for (const e of dots.children) {
    e.setAttribute('r', S.lit.has(e.dataset.c) ? 3.4 * s : box[2] < 500 || S.onpick ? 2.2 * s : 0);
  }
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
        const picked = c === S.now && !S.onpick;
        if (e.parentNode !== g || (picked && g.lastChild !== e)) g.append(e);
      }
      e.classList.toggle('on', S.lit.has(c));
      e.classList.toggle('now', c === S.now && !S.onpick);
    }
  }
  $('n').textContent = S.lit.size;
  $('bar').style.width = `${Math.min(100, (S.lit.size / $('bar').dataset.total) * 100)}%`;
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
      a.textContent = `读${name}篇`;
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

views();
show('US');
const ro = new ResizeObserver(size);
ro.observe(svg);
window.walk = { S, WORLD, all, order, paint, show, word };
document.dispatchEvent(new Event('walk'));
