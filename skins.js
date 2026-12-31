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
  function choose(k) { // a tap on a style card: the style plus its own default colour
    if (!NAMES[k] || k === cur) return;
    try { localStorage.setItem(KEY, k); } catch (e) {}
    apply(k);
    const c = document.querySelector('[data-theme-pick="' + COLOR[k] + '"]'); if (c) c.click();
  }
  // ---------- colours: every material piece is re-tinted from the active theme ----------
  const ACC = { default: '7b4fc9', galaxy: '1f63d6', brown: '935b33', green: '1f8a52', pink: 'cc437f', orange: 'dc741a', night: '4d2196' };
  const NAT = { wool: ['e9d9b8', 'f1e8d5', '211a14'], wood: ['5c3a1f', '6b4123', 'fff0d2'], paper: ['dccba6', 'fbf5e4', '33281d'] };
  const hx = (h) => [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v * t + b[i] * (1 - t)));
  const css = (c) => 'rgb(' + c.join(',') + ')';
  let custom = null, lastKey = '', job = 0;
  const isMat = () => !!NAT[cur];
  function palette(accentHex) { // bg, surface, accent, names, text, links, mentions
    const n = NAT[cur], light = cur !== 'wood';
    let acc = hx(accentHex || ACC[root.dataset.theme || 'default'] || ACC.default);
    const bg = mix(acc, hx(n[0]), .09), name = light ? mix(acc, [0, 0, 0], .7) : hx('ffd896');
    if (cur === 'wood') acc = root.dataset.theme === 'brown' ? hx('a86c34') : mix(acc, hx('7a4a26'), .55);
    if (cur === 'paper') acc = mix(acc, hx('fbf5e4'), .24);
    return [bg, hx(n[1]), acc, name, hx(n[2]), hx(light ? '1d4a8a' : 'ffe3ab'), hx(light ? '8f2456' : 'ffb8d0')];
  }
  function roles(P) { // the user's own colours, with the editor's saturation
    const k = (P.sat || 100) / 100;
    return P.roles.slice(0, 7).map((c) => { const g = (c[0] + c[1] + c[2]) / 3; return [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(g + (c[i] - g) * k)))); });
  }
  const pics = {};
  const load = (n, ext) => pics[n] || (pics[n] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { delete pics[n]; rej(new Error(n)); }; i.src = 'skins/' + n + '.' + (ext || 'png'); }));
  function tint(img, col, base) { // keeps the shading, replaces the colour
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, up = Math.max(.25, 255 / base - 1);
    for (let i = 0; i < p.length; i += 4) {
      const r = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / base;
      for (let k = 0; k < 3; k++) p[i + k] = r <= 1 ? col[k] * r : col[k] + (255 - col[k]) * Math.min(1, (r - 1) / up);
    }
    x.putImageData(d, 0, 0); return c;
  }
  // images are handed to CSS as short blob: addresses (long data: strings made every style pass slow)
  let urls = [];
  const blobUrl = (c, type) => new Promise((res) => c.toBlob((b) => { const u = URL.createObjectURL(b); urls.push(u); res('url(' + u + ')'); }, type || 'image/png', .85));
  const VARS = ['--mat-bg', '--mat-name', '--mat-ink', '--mat-ink2', '--mat-ink3', '--mat-link', '--mat-pink', '--mat-mine-ink', '--img', '--ai', '--bg'];
  async function paint() {
    if (!isMat()) { delete root.dataset.baked; lastKey = ''; job++; VARS.forEach((v) => root.style.removeProperty(v)); return; }
    const c = custom ? roles(custom) : palette(), [bg, surf, acc, name, ink, link, pink] = c, key = cur + c.join(';');
    if (key === lastKey) return;
    lastKey = key; const mine = ++job;
    const lum = acc[0] * .3 + acc[1] * .59 + acc[2] * .11;
    [bg, name, ink, mix(ink, surf, .82), mix(ink, surf, .76), link, pink].forEach((v, i) => root.style.setProperty(VARS[i], css(v)));
    root.style.setProperty('--mat-mine-ink', lum > 150 ? '#211a14' : '#ffffff');
    delete root.dataset.baked; root.style.removeProperty('--bg');
    try {
      const tile = await load('bg-' + cur, 'jpg');
      if (mine !== job) return;
      const bc = document.createElement('canvas'); bc.width = tile.width; bc.height = tile.height;
      const bx = bc.getContext('2d'); bx.drawImage(tile, 0, 0); bx.globalCompositeOperation = 'multiply'; bx.fillStyle = css(bg); bx.fillRect(0, 0, bc.width, bc.height);
      const old = urls; urls = [];
      const bgUrl = await blobUrl(bc, 'image/jpeg');
      root.style.setProperty('--bg', bgUrl + ' 0 0/' + { wool: 280, wood: 440, paper: 360 }[cur] + 'px'); root.dataset.baked = '1';
      const base = { wool: 228, wood: 74, paper: 240 }[cur], img = await load(cur + '-base'), a = tint(img, surf, base);
      let b;
      if (cur === 'wool') { b = tint(img, surf, base); b.getContext('2d').drawImage(tint(await load('wool-core'), acc, 180), 0, 0); }
      else b = tint(img, acc, base);
      if (mine !== job) return;
      const ua = await blobUrl(a), ub = await blobUrl(b);
      if (mine !== job) return;
      root.style.setProperty('--img', ua); root.style.setProperty('--ai', ub);
      setTimeout(() => old.forEach((u) => URL.revokeObjectURL(u)), 3000);
    } catch (e) { lastKey = ''; }
  }
  try { const t = localStorage.getItem('fr_theme'); if (t && t.indexOf('c_') === 0 && window.FRTheme) custom = FRTheme.parse(localStorage.getItem('fr_theme_v')); } catch (e) {}
  new MutationObserver(() => { if (root.dataset.theme !== 'custom') custom = null; paint(); }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-skin'] });
  paint();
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
    wool(st, b, row) { // no swelling: it rips apart, fibres stretch between the halves and snap
      const { w, h } = st, x = w * rnd(.44, .56), line = crack(x, h, 5, 6), gap = 52;
      const tint = row.classList.contains('mine') ? getComputedStyle(document.documentElement).getPropertyValue('--h-7b4fc9').trim() : '#f1e7d2';
      const tuft = (css, parent, col) => { const t = div(css, parent); div('inset:0;background:' + col + ';-webkit-mask:url(skins/tuft.png) center/contain no-repeat;mask:url(skins/tuft.png) center/contain no-repeat', t); return t; };
      [[edge(-14, h), line], [line, edge(w + 14, h)]].forEach((pair, i) => {
        const s = i ? 1 : -1, el = copy(st, b, between(pair[0], pair[1]));
        for (let y = 0; y <= h; y += 4) { // ragged fur left on the torn side
          const d = rnd(11, 23);
          tuft('left:' + (x + rnd(-6, 6) - d / 2) + 'px;top:' + (y - d / 2) + 'px;width:' + d + 'px;height:' + d + 'px', el, y % 3 ? tint : '#fff8ea');
        }
        anim(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(' + s * 4 + 'px) rotate(' + s * 1 + 'deg)', offset: .14 }, { transform: 'translateX(' + s * gap / 2 + 'px) rotate(' + s * 5 + 'deg)', offset: .46, opacity: 1 }, { transform: 'translate(' + s * (gap / 2 + 9) + 'px,8px) rotate(' + s * 8 + 'deg)', offset: .62, opacity: 1 }, { transform: 'translate(' + s * 44 + 'px,110px) rotate(' + s * 24 + 'deg)', opacity: 0 }], { duration: 1150, easing: 'ease-in-out' });
      });
      for (let i = 0; i < Math.max(12, h / 3.4); i++) { // threads: stretch, then break
        const y = rnd(2, h - 2), len = gap + rnd(6, 22), bend = rnd(-9, 9);
        const th = div('left:' + (x - len / 2) + 'px;top:' + (y - 6) + 'px;width:' + len + 'px;height:12px;opacity:0;filter:drop-shadow(0 1px 1px rgba(60,40,15,.35))', st.box), col = i % 3 ? tint : '#fff6e4';
        const wave = (o, wd) => '<path d="M0 6 C' + rnd(12, 30) + ' ' + rnd(-3, 4) + ' ' + rnd(30, 48) + ' ' + rnd(9, 15) + ' 52 ' + rnd(3, 9) + ' S' + rnd(70, 88) + ' ' + rnd(-2, 14) + ' 100 6" fill="none" stroke="' + col + '" stroke-width="' + wd + '" opacity="' + o + '" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
        th.innerHTML = '<svg viewBox="0 0 100 12" preserveAspectRatio="none" width="100%" height="100%" style="overflow:visible">' + wave(.95, rnd(1, 2)) + wave(.55, .8) + '</svg>';
        const snap = rnd(.34, .52);
        anim(th, [{ opacity: 0, transform: 'scaleX(.08)' }, { opacity: 1, transform: 'scaleX(.2) rotate(' + bend * .3 + 'deg)', offset: .14 }, { opacity: .95, transform: 'scaleX(1) scaleY(.55) rotate(' + bend + 'deg)', offset: snap }, { opacity: 0, transform: 'translateY(' + rnd(6, 16) + 'px) scaleX(.55) rotate(' + bend * 3 + 'deg)', offset: snap + .16 }, { opacity: 0, transform: 'scaleX(.4)' }], { duration: 1150, easing: 'ease-in-out' });
      }
      for (let i = 0; i < 9; i++) { // a little loose fluff falls from the rip
        const d = rnd(8, 16), t = tuft('left:' + (x - d / 2) + 'px;top:' + (rnd(0, h) - d / 2) + 'px;width:' + d + 'px;height:' + d + 'px;opacity:0', st.box, i % 3 ? tint : '#fff8ea');
        anim(t, [{ opacity: 0, transform: 'none' }, { opacity: 1, offset: .12 }, { opacity: 0, transform: 'translate(' + rnd(-26, 26) + 'px,' + rnd(45, 100) + 'px) rotate(' + rnd(-160, 160) + 'deg)' }], { duration: rnd(800, 1050), delay: rnd(260, 420) });
      }
    },
    glass(st, b) {
      anim(copy(st, b, 'none'), [{ transform: 'none', filter: 'blur(0)', opacity: 1 }, { transform: 'scale(1.08)', filter: 'blur(1px) brightness(1.7)', offset: .35 }, { transform: 'scale(1.35)', filter: 'blur(10px)', opacity: 0 }], { duration: 520 });
    }
  };
  window.FRSkins = {
    names: NAMES,
    current: () => cur,
    use(k, persist) { if (!NAMES[k] || k === cur) return; apply(k); if (persist) { try { localStorage.setItem(KEY, k); } catch (e) {} } },
    theme(P) { custom = P && P.roles ? P : null; paint(); },
    seed(accentHex) { // editor starting colours for the active material
      if (!isMat()) return null;
      const c = palette(accentHex);
      return { roles: c.concat([c[0], c[0], c[0]]).map((v) => v.concat([1])), sat: 100, dust: false, site: '' };
    },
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
    box.addEventListener('click', (e) => { const card = e.target.closest('.sk-card'); if (card) choose(card.dataset.p); });
    apply(cur);
  });
})();
