/* skins.js — visual style (material), independent of the colour theme, each with its own default colour and delete motion. */
(() => {
  'use strict';
  const root = document.documentElement, KEY = 'fr_skin';
  const NAMES = { default: 'الافتراضي', wood: 'خشبي', glass: 'زجاجي', wool: 'صوفي', paper: 'ورقي' };
  const COLOR = { default: 'default', wood: 'brown', glass: 'galaxy', wool: 'galaxy', paper: 'brown' };
  let cur = 'default';
  try { cur = localStorage.getItem(KEY) || 'default'; } catch (e) {}
  function apply(k) {
    cur = NAMES[k] ? k : 'default';
    if (cur === 'default') delete root.dataset.skin; else root.dataset.skin = cur;
    const mat = cur === 'wool' || cur === 'wood' || cur === 'paper';
    if (mat) root.dataset.mat = '1'; else delete root.dataset.mat;
    window.FRAuroraSlow = mat; // the background is covered
    document.querySelectorAll('.sk-card').forEach((b) => b.classList.toggle('active', b.dataset.p === cur));
  }
  apply(cur);
  // ---------- delete motion: wood snaps, paper tears, wool bursts, glass dissolves ----------
  const rnd = (a, b) => a + Math.random() * (b - a);
  const poly = (p) => 'polygon(' + p.map((q) => q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px').join(',') + ')';
  const div = (css, parent) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;pointer-events:none;' + css; parent.appendChild(d); return d; };
  const anim = (el, frames, o) => el.animate(frames, Object.assign({ fill: 'forwards' }, o));
  function stage(row, b) { // overlay at the bubble's place; keeps the row classes so copies look identical
    const r = b.getBoundingClientRect(), box = document.createElement('div');
    box.className = row.className.replace(/\b(appear|highlight|selected)\b/g, '');
    box.style.cssText = 'position:fixed;display:block;margin:0;pointer-events:none;z-index:60;contain:none;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    document.body.appendChild(box); setTimeout(() => box.remove(), 1300);
    return { box, w: r.width, h: r.height };
  }
  function copy(st, b, clip) {
    const c = b.cloneNode(true);
    c.classList.remove('highlight');
    const wrap = div('left:0;top:0;width:' + st.w + 'px;height:' + st.h + 'px', st.box); wrap.appendChild(c);
    Object.assign(c.style, { position: 'absolute', left: '0', top: '0', margin: '0', boxSizing: 'border-box', width: st.w + 'px', height: st.h + 'px', transition: 'none', animation: 'none', clipPath: clip });
    return wrap;
  }
  function crack(x, h, step, amp) { const p = [[x, -12]]; let i = 0; for (let y = 0; y < h; y += step) p.push([x + (i++ % 2 ? amp : -amp) * rnd(.35, 1), y + rnd(0, step * .5)]); p.push([x, h + 14]); return p; }
  const between = (a, b) => poly(a.concat(b.slice().reverse()));
  const edge = (x, h) => [[x, -12], [x, h + 14]];
  const BREAK = {
    wood(st, b) {
      const { w, h } = st, n = w > 150 ? 4 : 3, cuts = [edge(-12, h)];
      for (let i = 1; i < n; i++) cuts.push(crack(w * i / n + rnd(-8, 8), h, 6, 15));
      cuts.push(edge(w + 12, h));
      for (let i = 0; i < n; i++) {
        const s = (i + .5) / n - .5, el = copy(st, b, between(cuts[i], cuts[i + 1]));
        el.style.transformOrigin = (i + .5) * 100 / n + '% 50%';
        anim(el, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + s * 8 + 'px,-3px) rotate(' + s * 5 + 'deg)', offset: .16 }, { transform: 'translate(' + s * 26 + 'px,1px) rotate(' + s * 12 + 'deg)', offset: .36, opacity: 1 }, { transform: 'translate(' + s * 90 + 'px,' + rnd(120, 190) + 'px) rotate(' + s * rnd(80, 150) + 'deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.45,0,.9,.6)' });
      }
      for (let i = 0; i < 16; i++) {
        const el = div('left:' + rnd(.1, .9) * w + 'px;top:' + rnd(.2, .8) * h + 'px;width:' + rnd(8, 20) + 'px;height:' + rnd(2, 5) + 'px;background:' + (i % 2 ? '#8a5a2c' : '#d3a466') + ';clip-path:polygon(0 30%,100% 0,70% 100%);opacity:0', st.box);
        anim(el, [{ opacity: 0, transform: 'none' }, { opacity: 1, offset: .15 }, { opacity: 0, transform: 'translate(' + rnd(-80, 80) + 'px,' + rnd(30, 150) + 'px) rotate(' + rnd(-400, 400) + 'deg)' }], { duration: rnd(600, 850), delay: 110 });
      }
    },
    paper(st, b) {
      const { w, h } = st, line = crack(w * rnd(.42, .58), h, 4, 4.5), inner = line.map((p) => [p[0], Math.max(0, Math.min(h, p[1]))]);
      [[edge(-12, h), line], [line, edge(w + 12, h)]].forEach((pair, i) => {
        const s = i ? 1 : -1, el = copy(st, b, between(pair[0], pair[1]));
        div('left:0;top:0;width:' + w + 'px;height:' + h + 'px;background:#fffaf0;clip-path:' + between(inner.map((p) => [p[0] - (i ? 0 : 3.5), p[1]]), inner.map((p) => [p[0] + (i ? 3.5 : 0), p[1]])), el);
        el.style.transformOrigin = '50% 100%';
        anim(el, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + s * 3 + 'px,0) rotate(' + s * 5 + 'deg)', offset: .22 }, { transform: 'translate(' + s * 20 + 'px,4px) rotate(' + s * 15 + 'deg)', offset: .46, opacity: 1 }, { transform: 'translate(' + s * 8 + 'px,60px) rotate(' + s * 5 + 'deg) skewX(' + s * 7 + 'deg)', offset: .72, opacity: .9 }, { transform: 'translate(' + s * 38 + 'px,130px) rotate(' + s * 28 + 'deg)', opacity: 0 }], { duration: 1050, easing: 'ease-in-out' });
      });
    },
    wool(st, b, row) {
      const { w, h } = st, el = copy(st, b, 'none');
      anim(el, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.94,.9)', offset: .3 }, { transform: 'scale(1.16,1.22)', opacity: 1, offset: .75 }, { transform: 'scale(1.3,1.36)', opacity: 0 }], { duration: 240 });
      const tint = row.classList.contains('mine') ? getComputedStyle(document.documentElement).getPropertyValue('--h-7b4fc9').trim() : '#f3ead7';
      const n = Math.round(Math.min(30, 14 + w / 14));
      for (let i = 0; i < n; i++) {
        const x = rnd(0, w), y = rnd(0, h), s = rnd(18, 42), dx = (x - w / 2) * rnd(.6, 1.3) + rnd(-30, 30), dy = (y - h / 2) * 1.4 + rnd(-60, 20);
        const t = div('left:' + (x - s / 2) + 'px;top:' + (y - s / 2) + 'px;width:' + s + 'px;height:' + s + 'px;opacity:0;filter:drop-shadow(0 2px 2px rgba(60,40,15,.45))', st.box);
        div('inset:0;background:' + (i % 4 ? tint : '#fff8ea') + ';-webkit-mask:url(skins/tuft.png) center/contain no-repeat;mask:url(skins/tuft.png) center/contain no-repeat', t);
        anim(t, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, offset: .08 }, { opacity: 1, transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rnd(-120, 120) + 'deg) scale(1.1)', offset: .48 }, { opacity: 0, transform: 'translate(' + (dx + rnd(-18, 18)) + 'px,' + (dy + rnd(45, 95)) + 'px) rotate(' + rnd(-220, 220) + 'deg) scale(.7)' }], { duration: rnd(850, 1150), delay: 130, easing: 'cubic-bezier(.2,.6,.5,1)' });
      }
    },
    glass(st, b) {
      anim(copy(st, b, 'none'), [{ transform: 'none', filter: 'blur(0)', opacity: 1 }, { transform: 'scale(1.08)', filter: 'blur(1px) brightness(1.7)', offset: .35 }, { transform: 'scale(1.35)', filter: 'blur(10px)', opacity: 0 }], { duration: 520 });
    }
  };
  window.FRSkins = {
    // returns false for the default style, so the original effect runs
    vanish(row, done) {
      const b = row.querySelector('.msg-bubble'), f = BREAK[cur];
      if (!f || !b || !b.animate) return false;
      f(stage(row, b), b, row);
      b.style.visibility = 'hidden';
      setTimeout(() => { b.style.visibility = ''; done(); }, cur === 'glass' ? 480 : 420);
      return true;
    }
  };
  document.addEventListener('DOMContentLoaded', () => {
    const page = document.querySelector('[data-page="theme"]'); if (!page) return;
    const box = document.createElement('div');
    box.innerHTML = '<h4 class="set-sub">نمط الواجهة</h4><div class="sk-grid">' + Object.keys(NAMES).map((k) => '<button type="button" class="sk-card" data-p="' + k + '"><span class="sk-prev"><i></i><i></i><i></i></span><b>' + NAMES[k] + '</b></button>').join('') + '</div><h4 class="set-sub">اللون</h4>';
    page.insertBefore(box, page.firstChild);
    box.addEventListener('click', (e) => {
      const card = e.target.closest('.sk-card'); if (!card || card.dataset.p === cur) return;
      const k = card.dataset.p;
      try { localStorage.setItem(KEY, k); } catch (er) {}
      apply(k);
      const c = document.querySelector('[data-theme-pick="' + COLOR[k] + '"]'); if (c) c.click(); // the style's own colour; changeable afterwards
    });
    apply(cur);
  });
})();
