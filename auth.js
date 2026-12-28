/* =========================================================
   auth.js — accounts (email/Google), profile setup, settings,
   sessions/devices, floating profile card.
   app.js starts it with FRAuth.start({ db, onReady, onProfile,
   beforeSignOut, refresh }).
   ========================================================= */
/* ============================================================================
   ⚠️ تذكير إلزامي عند أي تعديل (للمطوّر / للذكاء الاصطناعي):
   كل قائمة أو نافذة أو لوحة أو بطاقة عائمة جديدة يجب أن تدعم زر الرجوع في الهاتف.
     - عند الفتح:            FRNav.push('اسم-فريد', دالة_الإغلاق_الفعلي)
     - عند الإغلاق من الواجهة: FRNav.back('اسم-فريد')   (لا تُخفِ النافذة مباشرةً)
   يجب أن يغلق زر الرجوع آخر طبقة مفتوحة أولًا، ولا يخرج من الموقع وهناك نافذة يمكن إغلاقها.
   الحالات غير المتراكبة (مثل وضع التحديد) تُعالَج في closeTopSoft داخل app.js.
   ============================================================================ */
window.FRNav = (() => {
  const layers = []; let hook = null, exiting = false, pend = false, pendTimer = null; const queue = [];
  const doPush = (name, close) => { layers.push({ name, close }); history.pushState({ frL: layers.length }, ''); };
  const flush = () => { while (queue.length) { const q = queue.shift(); doPush(q[0], q[1]); } };
  window.addEventListener('popstate', (e) => {
    pend = false; clearTimeout(pendTimer);
    const s = e.state || {};
    const d = s.frs ? 0 : (s.frL || 0);
    while (layers.length > d) { const l = layers.pop(); try { l.close(); } catch (er) {} }
    if (s.frs) { flush(); return; } // settings panel manages its own pages
    if (s.frL && layers.length < s.frL) { history.back(); return; } // stale entry: skip it
    if (s.frRoot && hook) {
      if (exiting) { try { window.close(); } catch (er) {} setTimeout(() => history.back(), 0); return; }
      history.pushState({ frGuard: 1 }, '');
      hook();
    }
    flush();
  });
  return {
    init(onRootBack) {
      if (hook) return; hook = onRootBack;
      const s = history.state || {};
      if (s.frGuard) return;
      if (s.frRoot) history.pushState({ frGuard: 1 }, '');
      else { history.replaceState({ frRoot: 1 }, ''); history.pushState({ frGuard: 1 }, ''); }
    },
    // a push requested while a back is in flight waits for it (prevents history races)
    push(name, close) { if (pend) queue.push([name, close]); else doPush(name, close); },
    back(name) {
      const t = layers[layers.length - 1];
      if (pend || !t || t.name !== name) return;
      pend = true; pendTimer = setTimeout(() => { pend = false; flush(); }, 700); history.back();
    },
    // swaps the top layer in place (panel -> panel) without touching browser history
    replace(oldName, name, close) {
      const t = layers[layers.length - 1];
      if (pend || !t || t.name !== oldName) return false;
      layers[layers.length - 1] = { name, close };
      const dock = document.getElementById('bottomDock'); // panel -> panel: same height, no animation
      if (dock) { dock.classList.add('instant'); setTimeout(() => dock.classList.remove('instant'), 100); }
      try { t.close(); } catch (e) {}
      return true;
    },
    has(name) { return layers.some((l) => l.name === name); },
    exit() { exiting = true; history.back(); }
  };
})();

(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const TS = () => firebase.database.ServerValue.TIMESTAMP;
  const LS_SID = 'fr_sid_v1', WEEK = 7 * 864e5, UN_RE = /^[A-Za-z0-9_]{3,20}$/;
  const ERR = {
    'auth/invalid-email': 'البريد الإلكتروني غير صحيح',
    'auth/user-not-found': 'بيانات الدخول غير صحيحة',
    'auth/wrong-password': 'بيانات الدخول غير صحيحة',
    'auth/invalid-credential': 'بيانات الدخول غير صحيحة',
    'auth/invalid-login-credentials': 'بيانات الدخول غير صحيحة',
    'auth/email-already-in-use': 'هذا البريد مسجّل مسبقًا. جرّب تسجيل الدخول',
    'auth/weak-password': 'كلمة المرور ضعيفة (8 أحرف على الأقل)',
    'auth/too-many-requests': 'محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة',
    'auth/network-request-failed': 'تعذر الاتصال بالإنترنت',
    'auth/popup-closed-by-user': 'أُغلقت نافذة Google قبل إكمال الدخول',
    'auth/user-disabled': 'هذا الحساب معطّل',
    'auth/requires-recent-login': 'لأسباب أمنية سجّل الخروج ثم الدخول مجددًا وأعد المحاولة',
    'auth/operation-not-allowed': 'طريقة الدخول غير مفعّلة في Firebase Console',
    'auth/unauthorized-domain': 'نطاق الموقع غير مضاف في Authorized domains',
    'auth/account-exists-with-different-credential': 'هذا البريد مرتبط بطريقة دخول أخرى'
  };
  const errText = (e) => (e && ERR[e.code]) || (e && e.message) || 'حدث خطأ غير متوقع';
  const ST = window.FRStore;
  // ---- offline handling: anything that needs the server says so clearly (inputs are kept) ----
  const OFFLINE_MSG = 'هذه العملية تتطلب اتصالًا بالإنترنت. اتصل ثم أعد المحاولة (ما كتبته محفوظ).';
  const isOnline = () => navigator.onLine !== false && !(window.FRNet && window.FRNet.ready && window.FRNet.connected === false);
  const needNet = () => { if (!isOnline()) throw { message: OFFLINE_MSG }; };
  const tmo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ message: 'انتهت مهلة الاتصال. تحقق من الإنترنت ثم أعد المحاولة.' }), ms || 15000))]);
  const toast = (m) => { if (O && O.toast) O.toast(m); else alert(m); };
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const clean = (s) => String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  const deb = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  let auth, db, O = {}, user = null, profile = null, started = false, sid = '', signingOut = false;
  let lastClose = {}, verifyTimer = null, stopSess = null, cardS = null, suPhoto = null, acPhoto, resendAt = 0, stack = ['main'];
  const users = new Map();
  const overlay = $('authOverlay'), tabs = $('authTabs'), SP = $('settingsPanel');
  const hasPw = () => !!user && user.providerData.some((p) => p.providerId === 'password');

  // ---------------- small UI helpers ----------------
  const M = () => overlay.querySelector('.auth-pane.active [data-msg]');
  function say(m, text, type) { if (!m) return; m.textContent = text || ''; m.className = 'amsg' + (type ? ' ' + type : ''); if (text) { m.style.animation = 'none'; void m.offsetWidth; m.style.animation = ''; } }
  function busy(b, on) { b.classList.toggle('loading', on); b.disabled = on; }
  const signedOut = () => { try { return localStorage.getItem('fr_signedout') === '1'; } catch (e) { return false; } };
  async function run(btn, fn, msg) {
    try { localStorage.removeItem('fr_signedout'); } catch (e) {} // the user is acting: a new sign-in is wanted
    busy(btn, true);
    try { await fn(); } catch (e) { console.warn(e); say(msg || M(), errText(e), 'err'); } finally { busy(btn, false); }
  }
  function show(name) {
    const old = overlay.querySelector('.auth-pane.active'); if (old) old.classList.remove('active');
    const nx = overlay.querySelector('[data-pane="' + name + '"]');
    if (name === 'loading' && nx._retry) { nx.innerHTML = nx._html; nx._retry = false; }
    nx.style.setProperty('--dx', (name === 'signup' ? -26 : 26) + 'px');
    nx.classList.add('active');
    const isTab = name === 'login' || name === 'signup';
    tabs.style.display = isTab ? '' : 'none';
    if (isTab) { tabs.dataset.active = name; tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name)); }
    overlay.querySelectorAll('[data-msg]').forEach((m) => say(m, ''));
    overlay.style.display = ''; overlay.classList.remove('hide');
    if (isTab) setTimeout(() => { try { prewarmGoogle().catch(() => {}); } catch (e) {} }, 300); // Google's chooser is prepared in the background
  }
  function setHint(h, t, c) { h.textContent = t || ''; h.className = c || ''; }
  const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };

  // ---------------- avatars ----------------
  function paintAvatar(a, p, fb) {
    a.textContent = '';
    if (p && p.photo) { const i = new Image(); i.alt = ''; i.src = p.photo; a.style.background = ''; a.appendChild(i); return; }
    const n = clean((p && p.displayName) || fb || '?') || '?', h = hue(a.dataset.uid || n);
    a.textContent = (Array.from(n)[0] || '?').toUpperCase();
    a.style.background = 'linear-gradient(135deg,hsl(' + h + ' 55% 52%),hsl(' + ((h + 40) % 360) + ' 50% 34%))';
  }
  function mkAvatar(uid, name, cls) {
    const a = el('div', 'avatar ' + (cls || '')); a.dataset.uid = uid || ''; a.dataset.name = name || '';
    paintAvatar(a, users.get(uid), name); return a;
  }
  const nameOf = (uid, fb) => { const u = users.get(uid); return (u && u.displayName) || fb || 'مجهول'; };
  function readPhoto(file) {
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type)) return rej({ message: 'الملف المختار ليس صورة' });
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const S = 160, c = el('canvas'); c.width = c.height = S;
        const m = Math.min(im.width, im.height);
        c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, S, S);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej({ message: 'تعذر قراءة الصورة' }); };
      im.src = url;
    });
  }

  // ---------------- users cache (profiles) ----------------
  async function loadCachedUsers() {
    const list = await ST.getUsers();
    list.forEach((u) => { const v = Object.assign({}, u); delete v.uid; users.set(u.uid, v); });
  }
  // Profiles are cached on the device. After the first download only profiles changed since the last
  // sync are fetched (updatedAt); a full refresh happens once a day to catch deleted accounts.
  async function watchUsers() {
    const r = db.ref('users');
    const cursor = (await ST.getMeta('usersCursor')) || 0, fullAt = (await ST.getMeta('usersFullAt')) || 0;
    const schema = await ST.getMeta('usersSchema');
    const full = !cursor || !users.size || Date.now() - fullAt > 864e5 || schema !== 2; // schema 2: one full refresh drops ghosts left in old caches
    let maxC = cursor, timer = null; const dirty = new Map();
    const flush = () => { timer = null; const arr = []; dirty.forEach((v, uid) => arr.push(Object.assign({ uid }, v))); dirty.clear(); ST.putUsers(arr); ST.setMeta('usersCursor', maxC); };
    const upd = (s) => {
      const v = s.val(); users.set(s.key, v); refreshDom(s.key);
      if (v) { maxC = Math.max(maxC, v.updatedAt || v.joinedAt || 0); dirty.set(s.key, v); if (!timer) timer = setTimeout(flush, 800); }
    };
    // removed accounts announce themselves here, so every device drops them at once (a delta sync can't see deletions)
    db.ref('removedUsers').on('child_added', (s) => { users.delete(s.key); refreshDom(s.key); ST.delUsers([s.key]); });
    const q = full ? r : r.orderByChild('updatedAt').startAt(cursor);
    q.on('child_added', upd); q.on('child_changed', upd);
    if (full) {
      r.on('child_removed', (s) => { users.delete(s.key); refreshDom(s.key); ST.delUsers([s.key]); });
      r.once('value').then((s) => {
        const keep = new Set(); s.forEach((c) => { keep.add(c.key); });
        const gone = []; users.forEach((_, uid) => { if (!keep.has(uid)) gone.push(uid); });
        gone.forEach((uid) => { users.delete(uid); refreshDom(uid); });
        if (gone.length) ST.delUsers(gone);
        ST.setMeta('usersFullAt', Date.now()); ST.setMeta('usersSchema', 2);
      }).catch(() => {});
    }
  }
  function refreshDom(uid) {
    const u = users.get(uid);
    document.querySelectorAll('.avatar[data-uid="' + uid + '"]').forEach((a) => paintAvatar(a, u, a.dataset.name));
    document.querySelectorAll('.msg-sender[data-uid="' + uid + '"]').forEach((n) => { n.textContent = nameOf(uid, n.dataset.fb); });
    if (user && uid === user.uid && u) { profile = Object.assign({}, u, { uid }); ST.setMeta('profile', profile); renderMe(); if (O.onProfile) O.onProfile(profile); }
    if (cardS && cardS.uid === uid) renderCard();
  }

  // ---------------- auth state machine ----------------
  function start(o) {
    O = o; db = o.db; auth = firebase.auth(); auth.languageCode = 'ar';
    bindAuthUI(); bindSettings(); show('loading');
    if (signedOut()) show('login'); // this device was signed out on purpose: go straight to the login form
    // A failure here (blocked / slow Google endpoints) must never throw a signed-in user back to the login page.
    auth.getRedirectResult().catch((e) => {
      console.warn('redirect result', e && e.code);
      if (started || auth.currentUser || !e || !e.code || e.code === 'auth/network-request-failed' || e.code === 'auth/internal-error' || e.code === 'auth/timeout') return;
      show('login'); say(M(), errText(e), 'err');
    });
    // Offline-first start: if this device already holds the profile of a signed-in account, open the chat at once.
    // Firebase Auth's own start-up needs googleapis.com (token refresh): on some networks that hangs for a long time,
    // so we do not wait for it. The real user object replaces the placeholder as soon as Auth answers.
    (async () => {
      try {
        const prof = await ST.getMeta('profile'), a = await ST.getMeta('auth');
        if (started || signedOut() || !prof || !a || !a.uid || a.uid !== prof.uid) return; // never reopen a device that was signed out
        user = { uid: a.uid, email: a.email || '', emailVerified: true, providerData: (a.providers || []).map((p) => ({ providerId: p })), refreshToken: a.refreshToken, _stub: true };
        profile = prof; finishReady(false);
      } catch (e) {}
    })();
    auth.onAuthStateChanged(handleUser);
    auth.onIdTokenChanged(() => { if (started && user) saveSession(); });
    // safety net: never sit on the spinner. Do not push the user to the login page (he may be signed in): offer a retry instead.
    setTimeout(() => {
      if (started || !overlay.querySelector('.auth-pane.active[data-pane="loading"]')) return;
      showRetry('الاتصال بخوادم الدخول بطيء أو محجوب على شبكتك الحالية. أعد المحاولة، وإن كنت قد سجّلت الدخول سابقًا فسيفتح الموقع بالنسخة المحفوظة فور توفر الاتصال.');
    }, 12000);
    window.addEventListener('online', () => { if (!started && auth.currentUser) handleUser(auth.currentUser); });
  }
  async function handleUser(u) {
    if (!started && signedOut()) { // a sign-out that Firebase had not finished yet: finish it now, never log the user back in
      if (u) { try { auth.signOut(); } catch (e) {} purgeAuthStorage(); }
      show('login'); return;
    }
    if (started) {
      if (u) { user = u; saveSession(); u.getIdTokenResult().then((tr) => { if (!tr.claims.email_verified) return u.getIdToken(true); }).catch(() => {}); return; }
      if (signingOut) { location.reload(); return; }
      verifySession(); return;
    }
    clearInterval(verifyTimer); user = u;
    if (!u) {
      if (!signedOut()) { // "no user" without a sign-out: never wipe a saved session on the first such answer
        let keep = false;
        try {
          const a = await ST.getMeta('auth');
          if (a && a.refreshToken && !sessionStorage.getItem('fr_auth_retry')) {
            let status = 0;
            try { status = (await tmo(fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(a.apiKey), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refreshToken) }), 12000)).status; } catch (e) {}
            keep = status !== 400; // 400 = the server really rejects it
            if (keep) sessionStorage.setItem('fr_auth_retry', '1');
          }
        } catch (e) {}
        if (started) return;
        if (keep) { location.reload(); return; }
      }
      try { await ST.wipe(); } catch (e) {} // nobody is signed in: no private data may stay on the device
      show('login');
      const n = sessionStorage.getItem('fr_note');
      if (n) { sessionStorage.removeItem('fr_note'); say(M(), n, 'err'); }
      return;
    }
    if (hasPw() && !u.emailVerified) {
      $('vEmail').textContent = u.email; show('verify');
      verifyTimer = setInterval(() => checkVerified(false), 5000); return;
    }
    show('loading');
    try { await ST.ensureOwner(u.uid); } catch (e) {}   // another account used this device before -> its data is dropped
    // Offline-first: a profile saved on this device opens the chat immediately, with or without internet.
    const cached = await ST.getMeta('profile');
    if (cached && cached.uid === u.uid) {
      profile = cached; finishReady(false);
      u.getIdTokenResult().then((tr) => { if (!tr.claims.email_verified) return u.getIdToken(true); }).catch(() => {});
      return;
    }
    try {
      const tr = await tmo(u.getIdTokenResult(), 20000);
      if (!tr.claims.email_verified) await u.getIdToken(true);
      const s = await tmo(db.ref('users/' + u.uid).once('value'), 20000);
      profile = s.val();
      if (!profile) { prepSetup(); show('setup'); return; }
      finishReady(false);
    } catch (e) {
      console.warn(e);
      showRetry(isOnline() ? 'تعذر الاتصال بالخادم الآن (' + errText(e) + '). قد تكون الشبكة بطيئة أو محجوبة. أعد المحاولة.' : 'لا يوجد اتصال بالإنترنت. يلزم الاتصال مرة واحدة على الأقل لتسجيل الدخول على هذا الجهاز، وسيُكمل الموقع تلقائيًا عند عودته.');
    }
  }
  // what the offline start and the background sender need to know about this account
  function saveSession() {
    try {
      if (signingOut || signedOut()) return; // nothing may be saved while / after signing out
      ST.setMeta('profile', profile);
      if (user._stub) return; // placeholder: keep the real data saved earlier
      const o = firebase.app().options;
      ST.setMeta('auth', { uid: user.uid, refreshToken: user.refreshToken, apiKey: o.apiKey, dbUrl: o.databaseURL, email: user.email || '', providers: (user.providerData || []).map((p) => p.providerId) });
    } catch (e) {}
  }
  // Auth reported "no user" although the app is running: sign out only if the server really rejects the saved session.
  async function verifySession() {
    try {
      const a = await ST.getMeta('auth');
      if (!a || !a.refreshToken) { location.reload(); return; }
      const r = await tmo(fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(a.apiKey), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refreshToken) }), 12000);
      if (r.status === 400) { location.reload(); return; }
    } catch (e) {}
    toast('تعذر تأكيد جلستك الآن بسبب الشبكة. تعمل الرسائل المحفوظة، وحدّث الصفحة عند استقرار الاتصال.');
  }
  // spinner screen -> message + retry (never the login form for someone who may already be signed in)
  function showRetry(msg) {
    show('loading');
    const pane = overlay.querySelector('[data-pane="loading"]'); if (!pane._html) pane._html = pane.innerHTML;
    pane._retry = true; pane.textContent = '';
    const p = el('p', '', msg); p.style.cssText = 'text-align:center;line-height:1.8;margin:14px 0;font-size:13px;color:var(--text-2)';
    const b = el('button', 'abtn primary'); b.appendChild(el('span', '', 'إعادة المحاولة')); b.onclick = () => location.reload();
    const l = el('button', 'alink', 'تسجيل الدخول بحساب'); l.onclick = () => show('login');
    pane.appendChild(p); pane.appendChild(b); pane.appendChild(l);
  }

  // Server-side mail first (api/send-verification, needs SMTP env vars); falls back to Firebase's own mail.
  async function mail(type, body, authed) {
    const h = { 'Content-Type': 'application/json' };
    try {
      if (authed) h.Authorization = 'Bearer ' + (await auth.currentUser.getIdToken());
      return await fetch('/api/send-verification', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ type }, body)) });
    } catch (e) { return null; }
  }
  async function sendVerify() {
    let r = await mail('verify', {}, true);
    if (!(r && r.ok) && (!r || r.status >= 500)) { await new Promise((x) => setTimeout(x, 900)); r = await mail('verify', {}, true); }
    if (r && r.ok) return;
    await auth.currentUser.sendEmailVerification();
  }
  async function checkVerified(manual) {
    const u = auth.currentUser; if (!u) return;
    try { await u.reload(); } catch (e) { if (manual) say(M(), errText(e), 'err'); return; }
    if (u.emailVerified) { clearInterval(verifyTimer); handleUser(u); }
    else if (manual) say(M(), 'لم يتم التحقق بعد. افتح الرابط في بريدك ثم اضغط مجددًا', 'err');
  }
  function finishReady(isNew) {
    if (started) return;
    started = true; profile.uid = user.uid;
    try { if (!user._stub) sessionStorage.removeItem('fr_auth_retry'); } catch (e) {}
    overlay.classList.add('hide'); setTimeout(() => { overlay.style.display = 'none'; }, 520);
    saveSession();
    (async () => {
      try { await loadCachedUsers(); } catch (e) {}   // names / avatars are available before any network answer
      watchUsers(); initSession(); renderMe();
      O.onReady(profile, isNew);
    })();
  }
  // Firebase keeps the signed-in user in the browser (IndexedDB + web storage). auth.signOut() is QUEUED behind Firebase's own
  // start-up, which can hang for a long time on a bad network, so the stored session is removed directly as well.
  function purgeAuthStorage() {
    try { Object.keys(localStorage).forEach((k) => { if (k.indexOf('firebase:') === 0) localStorage.removeItem(k); }); } catch (e) {}
    try { Object.keys(sessionStorage).forEach((k) => { if (k.indexOf('firebase:') === 0) sessionStorage.removeItem(k); }); } catch (e) {}
    return new Promise((res) => {
      try {
        if (!window.indexedDB || !indexedDB.databases) return res();
        indexedDB.databases().then((list) => {
          if (!list.some((d) => d.name === 'firebaseLocalStorageDb')) return res();
          const r = indexedDB.open('firebaseLocalStorageDb');
          r.onerror = r.onblocked = () => res();
          r.onsuccess = () => {
            const d = r.result;
            try {
              if (!d.objectStoreNames.contains('firebaseLocalStorage')) { d.close(); return res(); }
              const t = d.transaction('firebaseLocalStorage', 'readwrite'), q = t.objectStore('firebaseLocalStorage').openCursor();
              q.onsuccess = () => { const c = q.result; if (c) { if (String(c.key).indexOf('firebase:authUser') === 0) c.delete(); c.continue(); } };
              t.oncomplete = () => { d.close(); res(); }; t.onerror = t.onabort = () => { d.close(); res(); };
            } catch (e) { try { d.close(); } catch (e2) {} res(); }
          };
        }, () => res());
      } catch (e) { res(); }
    });
  }
  async function logout(note) {
    if (signingOut) return; signingOut = true;
    try { localStorage.setItem('fr_signedout', '1'); } catch (e) {} // survives even if the steps below are cut short
    try { ST.freeze(); } catch (e) {}                  // from now on nothing (profile, tokens, messages) can be re-saved on this device
    show('loading');                                   // instant feedback: the app is covered at once
    const cap = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
    const uidNow = user && user.uid;
    await Promise.all([                                // server-side cleanup is best effort and time-boxed
      cap(started && O.beforeSignOut ? O.beforeSignOut() : null, 2000),
      cap(started && sid && uidNow ? db.ref('sessions/' + uidNow + '/' + sid).remove() : null, 2000)
    ]);
    await cap(ST.wipe(), 2500);                        // private data never stays on the device after sign-out
    try { localStorage.removeItem(LS_SID); if (note) sessionStorage.setItem('fr_note', note); } catch (e) {}
    await cap(auth.signOut(), 700);
    await purgeAuthStorage(); await new Promise((r) => setTimeout(r, 250)); await purgeAuthStorage(); // a late write by Firebase's start-up cannot bring the user back
    await cap(ST.wipe(), 1500);                        // and once more, last thing before leaving
    location.reload();
  }

  // ---------------- login / signup / forgot / google ----------------
  // Google sign-in in a small floating window (google-popup.html runs the redirect flow inside it).
  let gch = null;
  function offerRedirect() {
    const pane = overlay.querySelector('.auth-pane.active');
    if (pane && !pane.querySelector('.g-redir')) {
      const b = el('button', 'alink g-redir', 'المتابعة في صفحة Google بدل النافذة');
      b.onclick = () => { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); try { localStorage.removeItem('fr_signedout'); } catch (e) {} auth.signInWithRedirect(p); };
      pane.querySelector('[data-msg]').before(b);
    }
  }
  function watchGoogle() {
    if (gch || !window.BroadcastChannel) return;
    gch = new BroadcastChannel('fr-google');
    gch.onmessage = (e) => {
      const m = e.data || {};
      if (m.err) say(M(), m.err, 'err');
      else if (m.ok) setTimeout(() => { if (!started && !auth.currentUser) location.reload(); }, 7000); // the saved account is picked up after a reload if the live sync was missed
    };
  }
  function googleWindow() {
    const W = 480, Hh = 700, l = Math.max(0, Math.round(((window.screenX || 0) + (window.outerWidth - W) / 2))), t = Math.max(0, Math.round(((window.screenY || 0) + (window.outerHeight - Hh) / 2)));
    const w = window.open('/google-popup.html', 'fr_google', 'popup=yes,width=' + W + ',height=' + Hh + ',left=' + l + ',top=' + t);
    if (!w) { offerRedirect(); throw { message: 'منع المتصفح النافذة المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع ثم اضغط الزر مرة أخرى.' }; }
    watchGoogle();
    say(M(), 'أكمل تسجيل الدخول في نافذة Google، وستُغلق وحدها عند الانتهاء.', 'ok');
    try { w.focus(); } catch (e) {}
  }
  // ---- Google Identity Services: the native "Choose an account" sheet that floats over the page (no page change) ----
  const GOOGLE_CLIENT_ID = ''; // optional: paste the Web client ID here (Firebase > Authentication > Sign-in method > Google > Web SDK configuration); empty = found automatically
  let gsiLoad = null, gsiReady = null, gsiInit = false;
  function loadGsi() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    if (gsiLoad) return gsiLoad;
    gsiLoad = new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
      sc.onload = () => res(); sc.onerror = () => { gsiLoad = null; rej(new Error('gsi-load')); };
      document.head.appendChild(sc);
    });
    return gsiLoad;
  }
  async function googleClientId() {
    if (GOOGLE_CLIENT_ID) return GOOGLE_CLIENT_ID;
    let c = ''; try { c = localStorage.getItem('fr_gcid') || ''; } catch (e) {}
    if (c) return c;
    const r = await tmo(fetch('https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=' + encodeURIComponent(firebase.app().options.apiKey), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ providerId: 'google.com', continueUri: location.origin + '/' }) }), 8000);
    const j = await r.json(), m = /[?&]client_id=([^&]+)/.exec(j.authUri || '');
    if (!m) throw new Error('no-client-id');
    c = decodeURIComponent(m[1]); try { localStorage.setItem('fr_gcid', c); } catch (e) {}
    return c;
  }
  function onGoogleCredential(resp) {
    if (!resp || !resp.credential) return;
    say(M(), 'جارٍ تسجيل الدخول...', 'ok');
    auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(resp.credential)).catch((e) => say(M(), errText(e), 'err'));
  }
  function prewarmGoogle() {
    if (gsiReady) return gsiReady;
    gsiReady = (async () => {
      const cid = await googleClientId(); await loadGsi();
      if (!gsiInit) { google.accounts.id.initialize({ client_id: cid, callback: onGoogleCredential, auto_select: false, cancel_on_tap_outside: true, use_fedcm_for_prompt: true, itp_support: true }); gsiInit = true; }
      return true;
    })();
    gsiReady.catch(() => { gsiReady = null; });
    return gsiReady;
  }
  async function googlePrompt() { // true = the chooser is up (the sign-in continues in onGoogleCredential); false = not possible here
    await tmo(prewarmGoogle(), 9000);
    return new Promise((res) => {
      let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
      google.accounts.id.prompt((n) => {
        try {
          const t = n.getMomentType && n.getMomentType();
          if (t === 'display' || (n.isDisplayed && n.isDisplayed())) return fin(true);
          if (t === 'dismissed' || (n.isDismissedMoment && n.isDismissedMoment())) return fin(true); // the user closed it: nothing else to open
          if (t === 'skipped' || (n.isSkippedMoment && n.isSkippedMoment())) { const r = n.getSkippedReason && n.getSkippedReason(); return fin(r === 'user_cancel' || r === 'tap_outside'); }
          if (n.isNotDisplayed && n.isNotDisplayed()) { const r = n.getNotDisplayedReason && n.getNotDisplayedReason(); if (r === 'unregistered_origin' || r === 'invalid_client') say(M(), 'نطاق الموقع غير مسجّل لدى Google: أضفه إلى Authorized JavaScript origins ثم أعد المحاولة.', 'err'); return fin(false); }
        } catch (e) { fin(false); }
      });
      setTimeout(() => fin(true), 6000); // the native sheet may not report a moment: assume it is showing
    });
  }
  async function googleLogin() {
    try { if (await googlePrompt()) return; } catch (e) { console.warn('google chooser unavailable', e); }
    return googleWindow(); // fallback: the small sign-in window
  }
  function bindAuthUI() {
    overlay.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab],[data-pane-go],[data-eye],[data-google],[data-logout]'); if (!t) return;
      if (t.dataset.tab) show(t.dataset.tab);
      else if (t.dataset.paneGo) show(t.dataset.paneGo);
      else if (t.dataset.eye) { const i = $(t.dataset.eye), s = i.type === 'password'; i.type = s ? 'text' : 'password'; t.textContent = s ? 'إخفاء' : 'إظهار'; }
      else if (t.hasAttribute('data-google')) run(t, googleLogin);
      else if (t.hasAttribute('data-logout')) logout();
    });
    overlay.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      const b = overlay.querySelector('.auth-pane.active [data-submit]'); if (b) { e.preventDefault(); b.click(); }
    });
    $('liBtn').onclick = () => run($('liBtn'), async () => {
      const em = $('liEmail').value.trim(), pw = $('liPass').value;
      if (!em || !pw) throw { message: 'أدخل البريد الإلكتروني وكلمة المرور' };
      await auth.signInWithEmailAndPassword(em, pw);
    });
    $('suEmailBtn').onclick = () => run($('suEmailBtn'), async () => {
      const em = $('sgEmail').value.trim(), pw = $('sgPass').value;
      if (!em) throw { message: 'أدخل البريد الإلكتروني' };
      if (pw.length < 8) throw { code: 'auth/weak-password' };
      const c = await auth.createUserWithEmailAndPassword(em, pw);
      await sendVerify();
      resendAt = Date.now() + 45000;
      say(M(), 'تم إرسال رسالة التحقق إلى ' + em + '. قد تستغرق دقائق، وتفقد مجلد الرسائل غير المرغوبة (Spam).', 'ok');
    });
    $('fgBtn').onclick = () => run($('fgBtn'), async () => {
      const em = $('fgEmail').value.trim(); if (!em) throw { message: 'أدخل بريدك الإلكتروني' };
      const r = await mail('reset', { email: em }, false);
      if (r && r.status === 404) throw { message: 'هذا البريد غير مسجّل لدينا. تحقق من الكتابة أو أنشئ حسابًا جديدًا.' };
      if (r && r.status === 409) throw { message: 'هذا الحساب مسجّل عبر Google ولا توجد له كلمة مرور. استخدم زر Google.' };
      if (r && r.status === 429) throw { message: 'انتظر دقيقة ثم أعد المحاولة' };
      if (!r || !r.ok) await auth.sendPasswordResetEmail(em);
      say(M(), 'تم إرسال رابط إعادة التعيين إلى ' + em + '. تفقد الرسائل غير المرغوبة أيضًا.', 'ok');
    });
    $('vDone').onclick = () => run($('vDone'), () => checkVerified(true));
    $('vResend').onclick = () => {
      const l = Math.ceil((resendAt - Date.now()) / 1000);
      if (l > 0) return say(M(), 'انتظر ' + l + ' ثانية قبل إعادة الإرسال', 'err');
      run($('vResend'), async () => {
        await sendVerify(); resendAt = Date.now() + 45000;
        say(M(), 'تم إرسال رسالة التحقق. تفقد بريدك والرسائل غير المرغوبة.', 'ok');
      });
    };
    // profile setup
    $('suPick').onclick = () => $('suFile').click();
    $('suFile').onchange = async (e) => {
      try { suPhoto = await readPhoto(e.target.files[0]); paintAvatar($('suAv'), { photo: suPhoto }, $('suName').value); say(M(), ''); }
      catch (er) { say(M(), errText(er), 'err'); }
      e.target.value = '';
    };
    $('suUser').addEventListener('input', deb(() => { const v = $('suUser').value.trim(); if (v) checkUN(v, $('suHint'), ''); else setHint($('suHint'), ''); }, 450));
    $('suBtn').onclick = () => run($('suBtn'), createProfile);
  }
  function prepSetup() {
    suPhoto = null; $('suName').value = clean(user.displayName).slice(0, 20); $('suUser').value = ''; $('suBio').value = '';
    setHint($('suHint'), ''); const a = $('suAv'); a.dataset.uid = ''; paintAvatar(a, null, $('suName').value || '?');
  }
  async function checkUN(v, hint, cur) {
    const l = v.toLowerCase();
    if (!UN_RE.test(v)) { setHint(hint, '3–20 حرفًا: إنجليزية وأرقام و _ فقط', 'err'); return false; }
    if (l === cur) { setHint(hint, ''); return true; }
    try {
      const s = await tmo(db.ref('usernames/' + l).once('value'), 8000);
      if (s.exists()) { setHint(hint, 'اسم المستخدم محجوز', 'err'); return false; }
      setHint(hint, 'متاح', 'ok'); return true;
    } catch (e) { setHint(hint, isOnline() ? 'تعذر التحقق الآن' : 'يتطلب اتصالًا بالإنترنت', 'err'); return false; }
  }
  async function createProfile() {
    needNet();
    const dn = clean($('suName').value), un = $('suUser').value.trim(), bio = clean($('suBio').value).slice(0, 160);
    if (dn.length < 2) throw { message: 'الاسم الظاهر حرفان على الأقل' };
    if (!(await checkUN(un, $('suHint'), ''))) throw { message: 'اختر اسم مستخدم صالحًا ومتاحًا' };
    const l = un.toLowerCase(), data = { displayName: dn, username: un, usernameLower: l, joinedAt: TS(), updatedAt: TS(), hf: TS() }; // hf = server time of joining: this account can never read older messages
    if (bio) data.bio = bio; if (suPhoto) data.photo = suPhoto;
    try { await db.ref().update({ ['usernames/' + l]: user.uid, ['users/' + user.uid]: data }); }
    catch (e) { throw e.code === 'PERMISSION_DENIED' ? { message: 'اسم المستخدم محجوز أو الحساب غير مؤهل بعد. جرّب اسمًا آخر.' } : e; }
    profile = (await db.ref('users/' + user.uid).once('value')).val();
    finishReady(true);
  }

  // ---------------- sessions / devices ----------------
  function deviceLabel() {
    const u = navigator.userAgent;
    const os = /Windows/.test(u) ? 'Windows' : /Android/.test(u) ? 'Android' : /iPhone|iPad|iPod/.test(u) ? 'iOS' : /Mac OS X/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : 'جهاز';
    const br = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\/|CriOS/.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'متصفح';
    const app = (matchMedia('(display-mode: standalone)').matches || navigator.standalone) ? ' (تطبيق)' : '';
    return (br + ' • ' + os + app).slice(0, 60);
  }
  function initSession() {
    try { sid = localStorage.getItem(LS_SID) || ''; } catch (e) {}
    if (!sid) { sid = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)).replace(/[^\w-]/g, '').slice(0, 40); try { localStorage.setItem(LS_SID, sid); } catch (e) {} }
    const ref = db.ref('sessions/' + user.uid + '/' + sid);
    ref.once('value').then((s) => {
      const b = { device: deviceLabel(), lastActive: TS() }; if (!s.exists()) b.created = TS();
      return ref.update(b);
    }).catch(() => {});
    ref.child('revoked').on('value', (s) => { if (s.val() === true) logout('تم إنهاء هذه الجلسة من جهاز آخر'); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ref.update({ lastActive: TS() }).catch(() => {}); });
  }
  function watchSess() {
    if (!isOnline()) { const l = $('sessList'); l.textContent = ''; l.appendChild(el('p', 'set-note', 'عرض الأجهزة وإنهاء الجلسات يتطلبان اتصالًا بالإنترنت.')); }
    const r = db.ref('sessions/' + user.uid), h = r.on('value', (s) => renderSess(s.val() || {}));
    stopSess = () => r.off('value', h);
  }
  function renderSess(v) {
    const list = $('sessList'); list.textContent = '';
    const arr = Object.keys(v).map((k) => Object.assign({ k }, v[k])).sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0));
    arr.forEach((x) => {
      const cur = x.k === sid, row = el('div', 'sess' + (cur ? ' cur' : '')), inf = el('div', 'sess-i');
      inf.appendChild(el('b', '', x.device || 'جهاز'));
      inf.appendChild(el('small', '', cur ? 'هذا الجهاز • نشط الآن' : x.revoked ? 'جارٍ إنهاؤها...' : 'آخر نشاط: ' + fmtSeen(x.lastActive || x.created || Date.now())));
      row.appendChild(inf);
      if (!cur && !x.revoked) {
        const b = el('button', 'chipbtn danger', 'إنهاء');
        b.onclick = () => { if (!isOnline()) return toast(OFFLINE_MSG); db.ref('sessions/' + user.uid + '/' + x.k + '/revoked').set(true); };
        row.appendChild(b);
      }
      list.appendChild(row);
    });
    $('sessEndOthers').style.display = arr.some((x) => x.k !== sid && !x.revoked) ? '' : 'none';
  }

  // ---------------- date helpers ----------------
  function fmtSeen(ts) {
    const d = new Date(ts), n = new Date(), t = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((day(n) - day(d)) / 864e5);
    if (diff === 0) return 'اليوم ' + t; if (diff === 1) return 'أمس ' + t;
    return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + t;
  }
  function fmtLeft(ms) { const h = Math.ceil(ms / 36e5); return h >= 24 ? Math.ceil(h / 24) + ' يوم' : h + ' ساعة'; }

  // ---------------- confirm modal ----------------
  function askConfirm(o) {
    return new Promise((res) => {
      const b = el('div', 'cm-back'), c = el('div', 'cm');
      c.appendChild(el('h4', '', o.title)); c.appendChild(el('p', '', o.desc));
      let pw = null, ty = null;
      if (o.password) { pw = el('input'); pw.type = 'password'; pw.placeholder = 'كلمة المرور الحالية'; pw.dir = 'ltr'; c.appendChild(pw); }
      if (o.type) { ty = el('input'); ty.placeholder = 'اكتب: ' + o.type; ty.dir = 'ltr'; ty.autocapitalize = 'none'; c.appendChild(ty); }
      const ok = el('button', 'abtn ' + (o.danger ? 'danger' : 'primary'), o.label), no = el('button', 'abtn ghost', 'إلغاء');
      if (ty) { ok.disabled = true; ty.oninput = () => { ok.disabled = ty.value.trim().toLowerCase() !== o.type.toLowerCase(); }; }
      let settled = false;
      const done = (v, nav) => { if (settled) return; settled = true; b.classList.remove('show'); setTimeout(() => b.remove(), 250); if (!nav) FRNav.back('confirm'); res(v); };
      ok.onclick = () => done({ password: pw ? pw.value : '' }); no.onclick = () => done(null);
      b.addEventListener('pointerdown', (e) => { if (e.target === b) done(null); });
      c.appendChild(ok); c.appendChild(no); b.appendChild(c); document.body.appendChild(b);
      requestAnimationFrame(() => b.classList.add('show'));
      FRNav.push('confirm', () => done(null, true));
    });
  }
  async function reauth(pw) {
    if (!user.reauthenticateWithCredential) throw { message: 'انتظر حتى يكتمل الاتصال بالخادم ثم أعد المحاولة' };
    if (hasPw()) {
      if (!pw) throw { message: 'أدخل كلمة المرور الحالية' };
      await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, pw));
    } else await user.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
  }

  // ---------------- settings panel ----------------
  const page = (n) => SP.querySelector('[data-page="' + n + '"]');
  function renderMe() {
    const m = $('setMe'); if (!m || !profile) return; m.textContent = '';
    m.appendChild(mkAvatar(user.uid, profile.displayName, 'big'));
    const t = el('div', 'set-me-t'); t.appendChild(el('b', '', profile.displayName));
    const u = el('span', '', '@' + profile.username); u.dir = 'ltr'; t.appendChild(u);
    t.appendChild(el('small', '', user.email || '')); m.appendChild(t);
  }
  function setTitle() { $('setTitle').textContent = page(stack[stack.length - 1]).dataset.title; $('setBack').style.visibility = stack.length > 1 ? 'visible' : 'hidden'; }
  function enter(n) {
    if (n === 'account') fillAccount(); else if (n === 'security') fillSecurity(); else if (n === 'sessions') watchSess();
    if (O.refresh && (n === 'main' || n === 'notif' || n === 'sound')) O.refresh();
  }
  function leave(n) { if (n === 'sessions' && stopSess) { stopSess(); stopSess = null; } }
  function go(n) {
    const cur = page(stack[stack.length - 1]), nx = page(n);
    cur.classList.remove('active'); cur.classList.add('behind'); nx.classList.remove('behind'); nx.classList.add('active');
    stack.push(n); history.pushState({ frs: stack.length }, ''); enter(n); setTitle(); nx.scrollTop = 0;
  }
  function back() { if (SP.classList.contains('open')) history.back(); }
  function uiClose() { if (SP.classList.contains('open')) history.go(-stack.length); }
  function popPage() {
    if (stack.length < 2) return;
    const c = stack.pop(); leave(c); page(c).classList.remove('active');
    const p = page(stack[stack.length - 1]); p.classList.remove('behind'); p.classList.add('active'); setTitle();
  }
  function openSettings(n) {
    if (!started || SP.classList.contains('open')) return;
    stack = ['main']; history.pushState({ frs: 1 }, ''); SP.querySelectorAll('.set-page').forEach((p) => p.classList.remove('active', 'behind'));
    page('main').classList.add('active'); renderMe(); enter('main'); setTitle();
    SP.classList.add('open'); SP.setAttribute('aria-hidden', 'false');
    if (n && n !== 'main') setTimeout(() => go(n), 40);
  }
  function closeSettings() { while (stack.length > 1) leave(stack.pop()); leave('sessions'); SP.classList.remove('open'); SP.setAttribute('aria-hidden', 'true'); }

  function fillAccount() {
    acPhoto = undefined; const a = $('acAv'); a.dataset.uid = ''; paintAvatar(a, profile, profile.displayName);
    $('acName').value = profile.displayName; $('acUser').value = profile.username; $('acBio').value = profile.bio || '';
    const left = (profile.usernameChangedAt || 0) + WEEK - Date.now(), lock = left > 0;
    $('acUser').disabled = lock;
    setHint($('acUserHint'), lock ? 'يمكنك تغيير اسم المستخدم بعد ' + fmtLeft(left) : 'يمكن تغييره مرة واحدة كل 7 أيام');
    say($('acMsg'), '');
  }
  async function saveProfile() {
    needNet();
    const dn = clean($('acName').value), un = $('acUser').value.trim(), bio = clean($('acBio').value).slice(0, 160), b = 'users/' + user.uid + '/', up = {};
    if (dn.length < 2) throw { message: 'الاسم الظاهر حرفان على الأقل' };
    if (dn !== profile.displayName) up[b + 'displayName'] = dn;
    if (bio !== (profile.bio || '')) up[b + 'bio'] = bio || null;
    if (acPhoto !== undefined) up[b + 'photo'] = acPhoto;
    const l = un.toLowerCase();
    if (un !== profile.username) {
      if (!(await checkUN(un, $('acUserHint'), profile.usernameLower))) throw { message: 'اسم المستخدم غير صالح أو محجوز' };
      if (l !== profile.usernameLower) {
        if ((profile.usernameChangedAt || 0) + WEEK > Date.now()) throw { message: 'لا يمكن تغيير اسم المستخدم قبل مرور 7 أيام' };
        up['usernames/' + l] = user.uid; up['usernames/' + profile.usernameLower] = null; up[b + 'usernameLower'] = l; up[b + 'usernameChangedAt'] = TS();
      }
      up[b + 'username'] = un;
    }
    if (!Object.keys(up).length) return say($('acMsg'), 'لا توجد تغييرات لحفظها', '');
    up[b + 'updatedAt'] = TS();
    try { await tmo(db.ref().update(up)); }
    catch (e) { throw e.code === 'PERMISSION_DENIED' ? { message: 'تعذر الحفظ: اسم المستخدم محجوز أو لم تمض 7 أيام على آخر تغيير' } : e; }
    fillAccount(); say($('acMsg'), 'تم حفظ التغييرات', 'ok');
  }
  function fillSecurity() {
    const pw = hasPw(); $('secPwBoxes').style.display = pw ? '' : 'none'; $('secGoogleNote').style.display = pw ? 'none' : '';
    $('secEmailNow').textContent = user.email || '';
    ['seNewEmail', 'seEmailPw', 'sePassOld', 'sePassNew'].forEach((i) => { $(i).value = ''; });
    say($('seEmailMsg'), ''); say($('sePassMsg'), '');
  }
  async function deleteAccount() {
    needNet();
    const r = await askConfirm({ title: 'حذف الحساب نهائيًا', desc: 'سيُحذف ملفك الشخصي وصورتك وجلساتك واسم المستخدم، ولا يمكن التراجع. رسائلك السابقة تبقى في المحادثة دون ربطها بحساب.', password: hasPw(), type: profile.username, label: 'حذف حسابي نهائيًا', danger: true });
    if (!r) return;
    const m = $('seDelMsg'); say(m, '');
    await reauth(r.password);
    const uid = user.uid, up = {};
    try { if (O.beforeSignOut) await O.beforeSignOut(); } catch (e) {}
    up['users/' + uid] = null; up['usernames/' + profile.usernameLower] = null; up['sessions/' + uid] = null;
    up['chat/presence/' + uid] = null; up['chat/typing/' + uid] = null; up['chat/receipts/' + uid] = null; up['removedUsers/' + uid] = TS();
    await db.ref().update(up);
    await user.delete();
    try { localStorage.removeItem(LS_SID); } catch (e) {}
    location.reload();
  }

  function bindSettings() {
    $('settingsFab').onclick = () => openSettings();
    $('setBack').onclick = back; $('setClose').onclick = uiClose;
    window.addEventListener('popstate', (e) => {
      if (!SP.classList.contains('open')) return;
      const d = (e.state && e.state.frs) || 0;
      if (d === 0) closeSettings(); else while (stack.length > d) popPage();
    });
    SP.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (cardS) uiCloseCard(); else if (SP.classList.contains('open')) back(); } });
    $('setLogout').onclick = async () => {
      const n = window.FRNet ? window.FRNet.pending() : 0;
      if (await askConfirm({ title: 'تسجيل الخروج', desc: 'هل تريد تسجيل الخروج من هذا الجهاز؟' + (isOnline() ? '' : ' أنت غير متصل الآن: سيُسجَّل خروجك هنا، وقد تستمر الإشعارات حتى يتصل الجهاز.') + (n ? ' لديك ' + n + (n === 1 ? ' رسالة لم تُرسل' : ' رسائل لم تُرسل') + ' وستُحذف.' : '') + ' ستُمسح بيانات المحادثة المحفوظة على هذا الجهاز.', label: 'تسجيل الخروج' })) logout();
    };
    $('acPick').onclick = () => $('acFile').click();
    $('acFile').onchange = async (e) => {
      try { acPhoto = await readPhoto(e.target.files[0]); paintAvatar($('acAv'), { photo: acPhoto }, $('acName').value); }
      catch (er) { say($('acMsg'), errText(er), 'err'); }
      e.target.value = '';
    };
    $('acDelPhoto').onclick = () => { acPhoto = null; paintAvatar($('acAv'), null, $('acName').value || profile.displayName); };
    $('acUser').addEventListener('input', deb(() => { const v = $('acUser').value.trim(); if (v && v !== profile.username) checkUN(v, $('acUserHint'), profile.usernameLower); }, 450));
    $('acSave').onclick = () => run($('acSave'), saveProfile, $('acMsg'));
    $('seEmailBtn').onclick = () => run($('seEmailBtn'), async () => {
      needNet(); const ne = $('seNewEmail').value.trim(); if (!ne) throw { message: 'أدخل البريد الجديد' };
      await reauth($('seEmailPw').value);
      const r = await mail('change-email', { newEmail: ne }, true);
      if (r && r.status === 409) throw { message: 'هذا البريد مستخدم في حساب آخر' };
      if (r && r.status === 429) throw { message: 'انتظر دقيقة ثم أعد المحاولة' };
      if (!r || !r.ok) await user.verifyBeforeUpdateEmail(ne);
      say($('seEmailMsg'), 'أرسلنا رابط تأكيد إلى ' + ne + '. يتغير بريدك بعد الضغط عليه، وقد تحتاج إلى تسجيل الدخول مجددًا.', 'ok');
    }, $('seEmailMsg'));
    $('sePassBtn').onclick = () => run($('sePassBtn'), async () => {
      needNet(); const np = $('sePassNew').value; if (np.length < 8) throw { code: 'auth/weak-password' };
      await reauth($('sePassOld').value); await user.updatePassword(np);
      $('sePassOld').value = ''; $('sePassNew').value = ''; say($('sePassMsg'), 'تم تغيير كلمة المرور', 'ok');
    }, $('sePassMsg'));
    $('secDelete').onclick = () => run($('secDelete'), deleteAccount, $('seDelMsg'));
    if ($('sessEndOthers')) $('sessEndOthers').onclick = async () => {
      if (!isOnline()) return toast(OFFLINE_MSG);
      if (!(await askConfirm({ title: 'إنهاء الجلسات الأخرى', desc: 'سيتم تسجيل الخروج من كل الأجهزة الأخرى.', label: 'إنهاء الجلسات', danger: true }))) return;
      const s = (await db.ref('sessions/' + user.uid).once('value')).val() || {}, up = {};
      Object.keys(s).forEach((k) => { if (k !== sid) up['sessions/' + user.uid + '/' + k + '/revoked'] = true; });
      if (Object.keys(up).length) await db.ref().update(up);
    };
  }

  // ---------------- floating profile card ----------------
  function uiCloseCard() { if (cardS) FRNav.back('card'); }
  function openCard(uid, anchor, fb) {
    if (!started || !uid) return;
    if (cardS && cardS.uid === uid) { uiCloseCard(); return; }
    if (lastClose.uid === uid && Date.now() - lastClose.t < 600) return;
    const had = !!cardS;
    closeCard(true);
    const layer = el('div', 'pc-layer'), c = el('div', 'pcard'); layer.appendChild(c); document.body.appendChild(layer);
    const ref = db.ref('chat/presence/' + uid);
    cardS = { uid, layer, c, fb, anchor, pres: null, ref };
    layer.addEventListener('pointerdown', (e) => { if (e.target === layer) uiCloseCard(); });
    layer.addEventListener('click', (e) => e.stopPropagation());
    cardS.h = ref.on('value', (s) => { if (cardS) { cardS.pres = s.val(); renderCard(); } });
    cardS.t = setInterval(renderCard, 30000);
    renderCard(); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('show')));
    if (!had) FRNav.push('card', () => closeCard());
  }
  function renderCard() {
    const s = cardS; if (!s) return;
    const u = users.get(s.uid), p = s.pres, on = !!(p && p.online === true), c = s.c, nm = (u && u.displayName) || s.fb || 'مجهول';
    c.textContent = '';
    c.appendChild(mkAvatar(s.uid, nm, 'xl' + (on ? ' ring-on' : '')));
    c.appendChild(el('div', 'pc-name', nm));
    if (!u) { c.appendChild(el('div', 'pc-note', 'هذا الحساب غير متاح (حُذف أو رسالة قديمة)')); }
    else {
      const un = el('div', 'pc-user', '@' + u.username); un.dir = 'ltr'; c.appendChild(un);
      const st = el('div', 'pc-status' + (on ? ' on' : '')); st.appendChild(el('i', 'dot')); st.appendChild(el('span', '', on ? 'متصل' : 'غير متصل')); c.appendChild(st);
      const rows = el('div', 'pc-rows');
      const row = (k, v) => { const r = el('div', 'pc-row'); r.appendChild(el('span', '', k)); r.appendChild(el('b', '', v)); rows.appendChild(r); };
      row('آخر ظهور', on ? 'الآن' : (p && p.lastSeen ? fmtSeen(p.lastSeen) : 'غير معروف'));
      row('تاريخ الانضمام', u.joinedAt ? new Date(u.joinedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
      c.appendChild(rows);
      if (u.bio) c.appendChild(el('div', 'pc-bio', u.bio));
    }
    requestAnimationFrame(placeCard);
  }
  function placeCard() {
    const s = cardS; if (!s) return;
    const r = s.anchor.getBoundingClientRect(), c = s.c, w = c.offsetWidth, h = c.offsetHeight, m = 12;
    const left = Math.max(m, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - m));
    let top = r.bottom + 10; if (top + h > innerHeight - m) top = r.top - h - 10;
    top = Math.max(m, Math.min(top, innerHeight - h - m));
    c.style.left = left + 'px'; c.style.top = top + 'px';
    c.style.transformOrigin = (r.left + r.width / 2 - left) + 'px ' + (r.top + r.height / 2 - top) + 'px';
  }
  function closeCard(now) {
    const s = cardS; if (!s) return; cardS = null; lastClose = { uid: s.uid, t: Date.now() };
    s.ref.off('value', s.h); clearInterval(s.t);
    if (now) { s.layer.remove(); return; }
    s.c.classList.remove('show'); setTimeout(() => s.layer.remove(), 420); // layer stays briefly so the closing tap can't hit what's underneath
  }

  window.FRAuth = { start, users, nameOf, mkAvatar, openCard, openSettings, me: () => profile };
})();
