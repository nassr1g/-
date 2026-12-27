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
  const POLY = (p) => 'polygon(' + p + ')';
  const MOVES = {
    wood: [780, [{ transform: 'none' }, { transform: 'rotate(-3deg)', offset: .12 }, { transform: 'rotate(3deg)', offset: .24 }, { transform: 'translateY(8px) rotate(-6deg)', opacity: 1, offset: .45 }, { transform: 'translateY(140px) rotate(28deg)', opacity: 0 }]],
    glass: [520, [{ transform: 'none', filter: 'blur(0)' }, { transform: 'scale(1.08)', filter: 'blur(1px) brightness(1.7)', offset: .35 }, { transform: 'scale(1.35)', filter: 'blur(10px)', opacity: 0 }]],
    wool: [760, [{ transform: 'none', borderRadius: '20px' }, { transform: 'scale(1.07,.86)', offset: .18 }, { transform: 'scale(.34,.7) rotate(120deg)', borderRadius: '50%', offset: .55 }, { transform: 'translateY(26px) scale(.05) rotate(520deg)', borderRadius: '50%', opacity: 0 }]],
    paper: [720, [{ clipPath: POLY('0 0,50% 0,100% 0,100% 50%,100% 100%,50% 100%,0 100%,0 50%'), transform: 'none' }, { clipPath: POLY('8% 12%,48% 2%,88% 16%,78% 52%,94% 86%,52% 78%,10% 96%,22% 46%'), transform: 'scale(.86) rotate(-7deg)', filter: 'brightness(.93)', offset: .35 }, { clipPath: POLY('30% 30%,52% 20%,72% 34%,66% 50%,74% 70%,48% 66%,28% 74%,36% 50%'), transform: 'scale(.7) rotate(25deg)', offset: .6 }, { clipPath: POLY('38% 38%,52% 30%,66% 40%,62% 50%,66% 62%,48% 60%,36% 64%,42% 50%'), transform: 'translate(90px,120px) rotate(240deg) scale(.4)', opacity: 0 }]]
  };
  window.FRSkins = {
    // returns false for the default style, so the original effect runs
    vanish(row, done) {
      const b = row.querySelector('.msg-bubble'), m = MOVES[cur];
      if (!m || !b || !b.animate) return false;
      const a = b.animate(m[1], { duration: m[0], easing: 'cubic-bezier(.4,0,.6,1)' });
      a.onfinish = () => { b.style.opacity = '0'; done(); requestAnimationFrame(() => { b.style.opacity = ''; }); };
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
