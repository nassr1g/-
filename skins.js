/* skins.js — visual styles (material), independent of the colour theme. Textures are drawn once, tileable. */
(() => {
  'use strict';
  const root = document.documentElement, KEY = 'fr_skin', S = 256, made = {};
  const NAMES = { default: 'الافتراضي', wood: 'خشبي', glass: 'زجاجي', wool: 'صوفي', paper: 'ورقي' };
  const rnd = Math.random, TAU = 6.2832;
  function lattice(n) { // periodic value noise, so the tile has no seams
    const g = Array.from({ length: n * n }, rnd), f = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      x = x / S * n; y = y / S * n; const i = Math.floor(x), j = Math.floor(y), u = f(x - i), v = f(y - j), at = (a, b) => g[((b % n + n) % n) * n + ((a % n + n) % n)];
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    };
  }
  function pixels(c, fn) {
    const d = c.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = fn(x, y), i = (y * S + x) * 4, l = v > 0 ? 255 : 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = l; d.data[i + 3] = Math.min(255, Math.abs(v) * 255); }
    c.putImageData(d, 0, 0);
  }
  function fibres(c, n, len, width, light, dark) { // curly strands, repeated across the edges
    c.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      const x = rnd() * S, y = rnd() * S, a = rnd() * TAU, l = len * (.5 + rnd()), b = (rnd() - .5) * l;
      c.strokeStyle = rnd() < .55 ? 'rgba(255,255,255,' + light * rnd() + ')' : 'rgba(60,40,20,' + dark * rnd() + ')'; c.lineWidth = width * (.5 + rnd());
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        if (x + ox < -20 || x + ox > S + 20 || y + oy < -20 || y + oy > S + 20) continue;
        c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * b, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke();
      }
    }
  }
  const DRAW = {
    wood(c) {
      const w = lattice(4), m = lattice(16), p = lattice(128);
      pixels(c, (x, y) => {
        const ring = Math.sin((y / S * 11 + w(x, y) * 2.6 + m(x, y * 3) * .35) * TAU);
        const pore = p(x / 5, y) > .72 ? -.16 : 0, seam = (y % 128 < 2) ? -.55 : (y % 128 < 4 ? .18 : 0);
        return Math.pow(Math.max(0, ring), 6) * -.34 + Math.max(0, -ring) * .07 + pore + seam;
      });
    },
    wool(c) { const a = lattice(32), b = lattice(96); pixels(c, (x, y) => (a(x, y) - .5) * .1 + (b(x, y) - .5) * .09); fibres(c, 2400, 8, 1.2, .55, .09); },
    paper(c) { const a = lattice(8), b = lattice(128); pixels(c, (x, y) => (a(x, y) - .5) * .09 + (b(x, y) - .5) * .2); fibres(c, 260, 13, .6, .7, .3); }
  };
  function texture(k) {
    if (!DRAW[k] || made[k]) return; made[k] = 1;
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const c = cv.getContext('2d'); DRAW[k](c);
    // pixels() replaces the canvas, so the strands are always drawn after it
    root.style.setProperty('--tx-' + k, 'url(' + cv.toDataURL() + ') 0 0/' + ({ wood: 256, wool: 170, paper: 190 })[k] + 'px');
  }
  let cur = 'default';
  try { cur = localStorage.getItem(KEY) || 'default'; } catch (e) {}
  if (!NAMES[cur]) cur = 'default';
  function apply(k) {
    cur = k; texture(k);
    if (k === 'default') delete root.dataset.skin; else root.dataset.skin = k;
    window.FRAuroraSlow = k === 'wool' || k === 'paper'; // background is covered: save battery
    document.querySelectorAll('.sk-card').forEach((b) => b.classList.toggle('active', b.dataset.p === k));
  }
  apply(cur);
  document.addEventListener('DOMContentLoaded', () => {
    const page = document.querySelector('[data-page="theme"]'); if (!page) return;
    const box = document.createElement('div');
    box.innerHTML = '<h4 class="set-sub">نمط الواجهة</h4><div class="sk-grid">' + Object.keys(NAMES).map((k) => '<button type="button" class="sk-card" data-p="' + k + '"><span class="sk-prev"><i></i><i></i><i></i></span><b>' + NAMES[k] + '</b></button>').join('') + '</div><h4 class="set-sub">اللون</h4>';
    page.insertBefore(box, page.firstChild);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('.sk-card'); if (!b) return;
      try { localStorage.setItem(KEY, b.dataset.p); } catch (er) {}
      if (document.startViewTransition) document.startViewTransition(() => apply(b.dataset.p)); else apply(b.dataset.p);
    });
    apply(cur);
    setTimeout(() => Object.keys(DRAW).forEach(texture), 1800); // previews need every material
  });
})();
