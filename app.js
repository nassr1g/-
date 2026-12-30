/* =========================================================
   Otaku Chat — App logic (v2)
   Single public room. Persistent identity. Instant realtime
   sync. Swipe/long-press reply. Context menu (reply/delete).
   Soft delete. Online list. Paginated history.
   ========================================================= */

/* (راجع التذكير في auth.js: كل نافذة/قائمة جديدة يجب أن تدعم زر الرجوع عبر FRNav.push / FRNav.back) */
/* ============================================================================
   ⚠️ تذكير إلزامي عند أي تعديل (للمطوّر / للذكاء الاصطناعي):
   كل قائمة أو نافذة أو لوحة أو بطاقة عائمة جديدة يجب أن تدعم زر الرجوع في الهاتف.
     - عند الفتح:            FRNav.push('اسم-فريد', دالة_الإغلاق_الفعلي)
     - عند الإغلاق من الواجهة: FRNav.back('اسم-فريد')   (لا تُخفِ النافذة مباشرةً)
   يجب أن يغلق زر الرجوع آخر طبقة مفتوحة أولًا، ولا يخرج من الموقع وهناك نافذة يمكن إغلاقها.
   الحالات غير المتراكبة (مثل وضع التحديد) تُعالَج في closeTopSoft داخل app.js.
   ============================================================================ */
(() => {
  'use strict';
  window.addEventListener('error', (e) => {
    const pane = document.querySelector('.auth-pane.active[data-pane="loading"]');
    if (!pane) return;
    pane.textContent = '';
    const a = document.createElement('p'); a.style.cssText = 'text-align:center;line-height:1.8;margin:16px 0 6px';
    a.textContent = 'تعذر تشغيل الموقع. تأكد أن كل الملفات رُفعت بنفس الإصدار ثم أعد المحاولة.';
    const b = document.createElement('p'); b.style.cssText = 'text-align:center;font-size:11px;opacity:.6;direction:ltr;margin:0 0 14px;word-break:break-all';
    b.textContent = String(e.message || '').slice(0, 140);
    const c = document.createElement('button'); c.className = 'abtn primary'; c.innerHTML = '<span>إعادة المحاولة</span>'; c.onclick = () => location.reload();
    pane.appendChild(a); pane.appendChild(b); pane.appendChild(c);
  });

  // ---------- Config ----------
  const firebaseConfig = {
    apiKey: "AIzaSyDTVX_LM8wtrgAGgCzFAOVb5AV5d_ieI9k",
    authDomain: "friends-room-topaz.vercel.app",
    databaseURL: "https://otaku2-e2764-default-rtdb.firebaseio.com",
    projectId: "otaku2-e2764",
    storageBucket: "otaku2-e2764.firebasestorage.app",
    messagingSenderId: "1006295063792",
    appId: "1:1006295063792:web:c848a9714ee3ada87af635",
    measurementId: "G-1MR57ZC92C"
  };

  const PAGE_SIZE = 30;
  const SWIPE_TRIGGER_PX = 64;
  const SWIPE_MAX_PX = 88;
  const LS_UID_KEY = 'otaku_uid_v1';
  const LS_NAME_KEY = 'otaku_name_v1';
  const LS_MUTE_KEY = 'otaku_mute_v1';
  const LS_BANNER_KEY = 'otaku_notif_banner_closed_v1';
  const LS_SENDSND_KEY = 'otaku_send_sound_v1';
  const LS_INSTALL_KEY = 'otaku_install_dismissed_v1';
  const LS_MUTEREACT_KEY = 'otaku_mute_react_v1';
  const LS_MUTEMENT_KEY = 'otaku_mute_mention_v1';
  const LS_READ_KEY = 'otaku_lastread_v1_';
  const LS_QUICK_KEY = 'otaku_quick_react_v1';
  const LS_DBLHINT_KEY = 'otaku_dbl_hint_v1';
  const LS_CLEAR_KEY = 'otaku_clear_before_v1';
  const LS_HIDDEN_KEY = 'otaku_hidden_keys_v1';

  // Firebase Console > Project settings > Cloud Messaging > Web Push certificates
  // > Generate key pair  -> paste the PUBLIC key here.
  const VAPID_KEY = 'BGlc_HcdcSEwssUo5AdcZYNQzvYvciQuka8TfDp-sbNdJkl7QYCesAbyfZKrIgXG6N6wWrtSCK1mpZs3A__XH6Y';
  const NOTIFY_ENDPOINT = '/api/notify';

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);

  const brandIntro = $('brandIntro');
  const brandIntroText = $('brandIntroText');

  const messagesWrap = $('messagesWrap');
  const messagesList = $('messagesList');
  const welcomeCard = $('welcomeCard');
  const netBar = $('netBar');
  const netBarText = $('netBarText') || document.createElement('span');
  const jumpBottomBtn = $('jumpBottomBtn');
  const jumpBottomBadge = $('jumpBottomBadge');

  const statusDot = $('statusDot');
  const onlineCount = $('onlineCount');
  const onlineBtn = $('onlineBtn');
  const onlineSheetBackdrop = $('onlineSheetBackdrop');
  const onlineList = $('onlineList');

  const replyPreview = $('replyPreview');
  const replyPreviewWho = $('replyPreviewWho');
  const replyPreviewTxt = $('replyPreviewTxt');
  const replyCancelBtn = $('replyCancelBtn');

  const messageInput = $('messageInput');
  const sendBtn = $('sendBtn');
  const emojiToggleBtn = $('emojiToggleBtn');
  const emojiPanel = $('emojiPanel');
  const emojiTabs = $('emojiTabs');
  const emojiGrid = $('emojiGrid');
  const typingRow = $('typingRow');
  const typingNames = $('typingNames');

  const notifBtn = $('notifBtn');
  const notifDot = $('notifDot');
  const notifSheetBackdrop = $('notifSheetBackdrop');
  const notifStatus = $('notifStatus');
  const notifEnableBtn = $('notifEnableBtn');
  const notifOptions = $('notifOptions');
  const notifBanner = $('notifBanner');
  const notifBannerText = $('notifBannerText');
  const notifBannerBtn = $('notifBannerBtn');
  const notifBannerClose = $('notifBannerClose');
  const chatTonesToggle = $('chatTonesToggle');
  const muteReactToggle = $('muteReactToggle');
  const muteMentionToggle = $('muteMentionToggle') || document.createElement('button');
  const mentionPanel = $('mentionPanel') || document.createElement('div');
  const mentionBtn = $('mentionBtn') || document.createElement('button');
  const mentionBadge = $('mentionBadge') || document.createElement('span');
  const quickGrid = $('quickGrid');
  const clearHistoryBtn = $('clearHistoryBtn');
  const selectBar = $('selectBar');
  const selectCount = $('selectCount');
  const selectCancel = $('selectCancel');
  const selectDelete = $('selectDelete');
  const selectCopy = $('selectCopy');
  const bottomDock = $('bottomDock');
  const installBanner = $('installBanner');
  const installBtn = $('installBtn');
  const installClose = $('installClose');
  const installSheetBtn = $('installSheetBtn');

  // ---------- State ----------
  let db = null;
  let firebaseReady = false;
  let myUid = '';
  let myName = '';
  let isConnected = false;

  let messagesRef = null;
  let usersRef = null;
  let typingRef = null;
  let eventsRef = null;

  let oldestLoadedKey = null;
  let allMessagesByKey = new Map(); // key -> {data, el}
  let hasMoreHistory = true;
  let liveSyncStarted = false;

  let activeReply = null;       // {key, sender, text}
  let typingTimeoutLocal = null;
  let typingDebounce = null;

  let ctxMenuEl = null;
  let ctxBackdropEl = null;
  let ctxCloseTimer = null;
  let ctxMenuResizeObserver = null;
  let unseenNewCount = 0;
  let editingKey = null; // key of the message currently being edited, or null
  let myJoined = 0;      // server time when this account joined (decides which history it may read)

  // ========================================================
  // Identity (persistent, localStorage, survives refresh)
  // ========================================================
  function uuidv4() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function loadIdentity() {
    try {
      myUid = localStorage.getItem(LS_UID_KEY) || '';
      myName = localStorage.getItem(LS_NAME_KEY) || '';
    } catch (e) { myUid = ''; myName = ''; }
    if (!myUid) {
      myUid = uuidv4();
      try { localStorage.setItem(LS_UID_KEY, myUid); } catch (e) {}
    }
  }

  function saveName(name) {
    myName = name;
    try { localStorage.setItem(LS_NAME_KEY, name); } catch (e) {}
  }

  // ========================================================
  // Sanitization (XSS safety) — text nodes only, never innerHTML
  // with user-supplied text.
  // ========================================================
  function clampText(str, max) { return (str || '').toString().slice(0, max); }
  function sanitizeName(raw) { return clampText(raw, 20).replace(/<|>/g, '').trim(); }
  function sanitizeMessage(raw) { return clampText(raw, 1000).replace(/<|>/g, ''); }

  // ========================================================
  // Firebase init
  // ========================================================
  function initFirebase() {
    try {
      firebase.initializeApp(firebaseConfig);
      db = firebase.database();
      firebaseReady = true;
    } catch (e) {
      console.error('Firebase init error', e);
      firebaseReady = false;
    }
  }

  // ========================================================
  // Brand intro animation: "Hi!" -> "Nice to see you" -> site name
  // Slow, deliberate, cinematic timing per request.
  // ========================================================
  let SITE_NAME = "ᠻ𝘳𝓲ꫀꪀᦔ𝘴' 𝘳ꪮꪮꪑ";
  const SITE_DEFAULT = SITE_NAME;
  function setSiteName(n) { // the site name shown to this user (part of a custom theme); empty = the original name
    n = String(n || '').trim() || SITE_DEFAULT;
    if (n === SITE_NAME) return;
    SITE_NAME = n; document.title = n;
    const wb = document.getElementById('welcomeBrand'); if (wb) wb.textContent = n;
    if (brandMode === 'final' && introDone) brandIntroText.textContent = n;
  }

  function playBrandIntro() {
    const sequence = ['Hi!', 'Nice to see you'];
    let i = 0;
    brandIntroText.textContent = sequence[0];
    brandIntroText.classList.add('anim-in');

    function next() {
      i++;
      brandIntroText.classList.remove('anim-in');
      brandIntroText.classList.add('anim-out');
      setTimeout(() => {
        brandIntroText.classList.remove('anim-out');
        if (i < sequence.length) {
          brandIntroText.textContent = sequence[i];
          brandIntroText.classList.add('anim-in');
          setTimeout(next, 2200);
        } else {
          brandIntroText.textContent = SITE_NAME;
          brandIntroText.classList.add('final', 'anim-in');
          introDone = true;
          brandMode = 'final';
        }
      }, 700);
    }
    setTimeout(next, 2200);
  }

  // ========================================================
  // Name modal flow
  // ========================================================

  // ========================================================
  // Connection + presence
  // ========================================================
  // Header sequence: "connecting..." -> (once stably connected) Hi! -> Nice to see you -> site name.
  // If the connection drops later, "connecting..." takes the site name's place until it returns.
  const CONNECT_TEXT = 'جارِ الاتصال بالمحادثة...';
  const OFFLINE_TEXT = 'بانتظار الشبكة...';
  let introStarted = false, introDone = false, brandMode = 'connecting';
  let connTimer = null, lostTimer = null;

  function swapBrand(text, mode) {
    if (brandMode === mode) return;
    brandMode = mode;
    brandIntroText.classList.remove('anim-in');
    brandIntroText.classList.add('anim-out');
    setTimeout(() => {
      if (brandMode !== mode) return;
      brandIntroText.classList.remove('anim-out', 'final', 'connecting');
      brandIntroText.textContent = text;
      brandIntroText.classList.add(mode === 'final' ? 'final' : 'connecting');
      void brandIntroText.offsetWidth;
      brandIntroText.classList.add('anim-in');
    }, 500);
  }
  function onStableConnection() {
    if (!introStarted) {
      introStarted = true;
      brandMode = 'intro';
      brandIntroText.classList.remove('anim-in');
      brandIntroText.classList.add('anim-out');
      setTimeout(() => {
        brandIntroText.classList.remove('anim-out', 'connecting');
        playBrandIntro();
      }, 500);
    } else if (introDone) {
      swapBrand(SITE_NAME, 'final');
    }
  }
  function onConnectionLost() {
    if (introDone) swapBrand(navigator.onLine === false ? OFFLINE_TEXT : CONNECT_TEXT, 'connecting');
  }

  function updateConnectionUI() {
    clearTimeout(connTimer);
    clearTimeout(lostTimer);
    if (window.FRNet) window.FRNet.connected = !!(isConnected && firebaseReady);
    sendBtn.disabled = false; // writing is always possible: unsent messages wait in the outbox
    if (isConnected && firebaseReady) {
      statusDot.classList.remove('off');
      connTimer = setTimeout(onStableConnection, 700); // only once the connection has held steady
    } else {
      statusDot.classList.add('off');
      lostTimer = setTimeout(onConnectionLost, 1500);  // ignore tiny blips
    }
    renderNetBar();
  }

  function setupPresence() {
    const connectedRef = db.ref('.info/connected');
    db.ref('.info/serverTimeOffset').on('value', (s) => { serverOffset = Number(s.val()) || 0; });
    connectedRef.on('value', (snap) => {
      isConnected = !!snap.val();
      if (isConnected && !everConnected) { everConnected = true; connectedAt = Date.now(); }
      window.FRNet.ready = true;
      updateConnectionUI();
      if (isConnected) { retryDelay = 2000; startChangesFeed(); kickOutbox(); backfillSoon(); scheduleReceipts(); }
      if (isConnected && document.visibilityState === 'visible') announcePresence();
    });

    usersRef.on('value', (snap) => {
      const all = snap.val() || {};
      const users = {};
      Object.keys(all).forEach((k) => { if (all[k] && all[k].online === true) users[k] = all[k]; });
      const keys = Object.keys(users);
      onlineIds = new Set(keys);
      onlineCount.textContent = keys.length;
      renderOnlineList(users);
    });
  }

  function renderOnlineList(users) {
    onlineList.innerHTML = '';
    const ids = Object.keys(users).filter((k) => users[k] && users[k].name);
    if (!ids.length) {
      const empty = document.createElement('div');
      empty.className = 'sheet-empty';
      empty.textContent = 'لا يوجد أحد متصل الآن';
      onlineList.appendChild(empty);
      return;
    }
    ids.forEach((uid) => {
      const name = FRAuth.nameOf(uid, users[uid].name);
      const row = document.createElement('div');
      row.className = 'sheet-row';
      row.style.cursor = 'pointer';
      const left = document.createElement('div');
      left.className = 'sheet-row-left';
      const dot = document.createElement('span');
      dot.className = 'dot';
      const nm = document.createElement('span');
      nm.textContent = name;
      left.appendChild(dot);
      left.appendChild(FRAuth.mkAvatar(uid, name, 'sm'));
      left.appendChild(nm);
      row.appendChild(left);
      row.addEventListener('click', () => FRAuth.openCard(uid, row, name));
      onlineList.appendChild(row);
    });
  }

  onlineBtn.addEventListener('click', () => {
    if (onlineSheetBackdrop.style.display === 'flex') return;
    onlineSheetBackdrop.style.display = 'flex';
    FRNav.push('online', () => animateClose(onlineSheetBackdrop));
  });
  onlineSheetBackdrop.addEventListener('click', (e) => {
    if (e.target === onlineSheetBackdrop) FRNav.back('online');
  });

  // ========================================================
  // Typing indicator
  // ========================================================
  function setupTyping() {
    typingRef.on('value', (snap) => {
      const typers = snap.val() || {};
      const names = Object.keys(typers)
        .filter(uid => uid !== myUid)
        .map(uid => typers[uid] && typers[uid].name)
        .filter(Boolean);
      if (names.length === 0) {
        typingRow.classList.remove('show');
      } else {
        const label = names.length === 1 ? `${names[0]} يكتب` : `${names.slice(0,2).join('، ')} يكتبون`;
        typingNames.textContent = label;
        const wasNear = isNearBottom();
        typingRow.classList.add('show');
        if (wasNear) scrollToBottom();
      }
    });
  }

  function pingTyping() {
    if (!isConnected) return;
    const myTypingRef = typingRef.child(myUid);
    myTypingRef.set({ name: myName, ts: firebase.database.ServerValue.TIMESTAMP });
    clearTimeout(typingTimeoutLocal);
    typingTimeoutLocal = setTimeout(() => myTypingRef.remove(), 2500);
  }

  messageInput.addEventListener('input', () => {
    autoGrow();
    clearTimeout(typingDebounce);
    typingDebounce = setTimeout(pingTyping, 120);
  });

  function autoGrow() {
    messageInput.style.height = 'auto';
    const full = messageInput.scrollHeight;
    messageInput.style.height = Math.min(full, 110) + 'px';
    messageInput.style.overflowY = full > 110 ? 'auto' : 'hidden';
    sendBtn.classList.toggle('empty', !messageInput.value.trim());
    updateComposerExpanded();
    scheduleDraft();
  }

  // ========================================================
  // Boot
  // ========================================================
  function bootChat(isFreshJoin) {
    FRNav.init(onRootBack);
    restoreDraft();
    if (!firebaseReady) {
      showSystemError('لا يمكن الاتصال بقاعدة البيانات. تحقق من إعدادات Firebase.');
      return;
    }
    messagesRef = db.ref('chat/messages');
    usersRef = db.ref('chat/presence');
    typingRef = db.ref('chat/typing');
    eventsRef = db.ref('chat/events');
    changesRef = db.ref('chat/changes');
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {} // ask the browser not to evict our data

    setupPresence();
    setupTyping();
    bootMessages();
    startReceipts();
    listenForEvents();
    initNotifications();
    if (window.FRStickers) FRStickers.boot();

    if (isFreshJoin) {
      eventsRef.push({
        type: 'join',
        name: myName,
        senderUid: myUid,
        timestamp: firebase.database.ServerValue.TIMESTAMP
      });
    }

  }

  // ========================================================
  // Offline-first messages
  //  - IndexedDB (FRStore) is what the screen is drawn from.
  //  - Firebase is asked only for what this device doesn't have:
  //      * new messages                  -> one query "timestamp >= last cursor"
  //      * edits / deletes / reactions   -> tiny "changes" feed (ids only), then 1 message read each
  //      * older history                 -> pages, only when scrolling up / idle backfill
  //  - Messages written offline wait in the outbox and are sent in order, once each.
  // ========================================================
  const Store = window.FRStore;
  const SV = () => firebase.database.ServerValue.TIMESTAMP;
  const WINDOW = 60, INITIAL = 100, PAGE = 200, UNREAD_CAP = 400;
  const outbox = new Map();        // key -> unsent message (mirrored in IndexedDB)
  const pendingKeys = new Set();
  const lastEvt = new Map();
  let changesRef = null;
  let historyFrom = 0, historyReady = false, syncLive = false, historyComplete = false;
  let scanOldest = null, loadingOlder = false;
  let msgCursor = 0, chgCursor = 0, serverOffset = 0, cursorTimer = null;
  let flushing = false, retryTimer = null, retryDelay = 2000, feedStarted = false, storageWarned = false, reactQuiet = false;
  window.FRNet = { connected: false, ready: false, pending: () => outbox.size };

  const tmo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'TIMEOUT' }), ms))]);
  const serverNow = () => Date.now() + serverOffset;
  const toRec = (k, d) => Object.assign({ k }, d);
  const cmpTK = (at, ak, bt, bk) => ((at - bt) || (ak < bk ? -1 : ak > bk ? 1 : 0));
  const OFFLINE_ERR = 'هذه العملية تتطلب اتصالًا بالإنترنت. اتصل ثم أعد المحاولة.';
  function requireOnline(onFail) {
    if (isConnected && firebaseReady) return true;
    if (onFail) onFail();
    showSystemError(OFFLINE_ERR);
    return false;
  }

  // Accounts created from now on carry `hf` (server time of joining, enforced by the rules): they never see older messages.
  // Older accounts have no `hf` -> 0 -> full history, exactly as before.
  async function getHistoryFrom() {
    let hf = myJoined || 0;
    try {
      if (navigator.onLine !== false) { // ask the server (the authority) instead of trusting a saved copy
        const s = await tmo(db.ref('users/' + myUid + '/hf').once('value'), 6000);
        const v = s.val(); hf = typeof v === 'number' ? v : 0;
        Store.setMeta('hf', hf);
      } else { const c = await Store.getMeta('hf'); if (typeof c === 'number') hf = c; }
    } catch (e) { const c = await Store.getMeta('hf'); if (typeof c === 'number') hf = c; }
    return hf;
  }

  async function bootMessages() {
    // 1) paint from the device immediately — no network involved
    lastRead = loadRead();
    loadMentions();
    firstOpen = !lastRead;
    let local;
    if (lastRead) { // around the last message the reader saw, plus everything after it
      const older = (await Store.before(lastRead.ts, lastRead.k, WINDOW)).reverse();
      const mid = await Store.get(lastRead.k);
      const newer = await Store.after(lastRead.ts, lastRead.k, UNREAD_CAP);
      local = older.concat(mid ? [mid] : [], newer);
    } else local = (await Store.recent(WINDOW)).reverse();
    local.forEach((m) => renderMessage(m.k, m, false));
    if (local.length) scanOldest = { ts: local[0].timestamp, k: local[0].k };
    // 2) messages still waiting to be sent
    (await Store.outboxAll()).forEach((r) => { outbox.set(r.k, r); pendingKeys.add(r.k); renderPending(r); });
    scrollToBottom();
    placeDivider();
    setTimeout(() => { bootHold = false; scheduleSeen(); }, 4000); // safety: never keep the reading position frozen
    historyComplete = !!(await Store.getMeta('histDone'));
    msgCursor = (await Store.getMeta('cursor')) || 0;
    chgCursor = (await Store.getMeta('chgCursor')) || 0;
    setTimeout(() => { if (!introStarted) onStableConnection(); }, 900);
    renderNetBar();
    let topTick = false, trimT = null;
    messagesWrap.addEventListener('scroll', () => {
      if (!topTick) { topTick = true; requestAnimationFrame(() => { topTick = false; if (messagesWrap.scrollTop < 400) loadOlder(); }); }
      clearTimeout(trimT); trimT = setTimeout(trimTop, 450);
      scheduleSeen();
    }, { passive: true });
    setTimeout(() => { if (messagesWrap.scrollHeight <= messagesWrap.clientHeight + 200) loadOlder(); }, 500);
    startRemoteSync();
    kickOutbox();
  }

  // ---------- rich text: @mentions, links, e-mail, phones, code ----------
  const Rich = window.FRRich || { render: (el, t) => { el.textContent = t; }, mentionsUser: () => false };
  const myLower = () => { const m = window.FRAuth && FRAuth.me && FRAuth.me(); return m && m.usernameLower ? m.usernameLower : ''; };
  function findUserByName(lower) {
    let hit = null;
    FRAuth.users.forEach((u, uid) => { if (!hit && u && u.usernameLower === lower) hit = { uid, name: u.displayName, username: u.username }; });
    return hit;
  }
  const richCtx = () => ({ findUser: findUserByName, me: myLower(), copy: (t) => copyText(t, 1, 'تم نسخ الكود') });
  function setMsgText(el, text) { if (window.FRTheme && FRTheme.isShare(text)) { FRTheme.renderCard(el, text); return; } Rich.render(el, text || '', richCtx()); }
  const mentionsMe = (text) => Rich.mentionsUser(text || '', myLower());

  // ---------- @mention suggestions (above the composer, never covering it) ----------
  let onlineIds = new Set(), mentionOpen = false, mentionTok = null, mentionList = [], mentionKey = '';
  const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  function mentionQuery() {
    const v = messageInput.value, c = messageInput.selectionStart;
    if (c == null || v.indexOf('@') < 0) return null;
    const m = /(^|[\s(\[{«"'،؛:!?؟—\-])@([^\s@]{0,20})$/.exec(v.slice(0, c));
    return m ? { start: c - m[2].length - 1, end: c, q: m[2] } : null;
  }
  function mentionMatches(q) {
    const nq = norm(q).replace(/\s+/g, ''), out = [];
    FRAuth.users.forEach((u, uid) => {
      if (!u || uid === myUid || !u.username) return;
      const un = u.usernameLower || u.username.toLowerCase(), name = norm(u.displayName), words = name.split(/\s+/);
      let s = 0;
      if (!nq) s = 10;
      else if (un.startsWith(nq)) s = 100;
      else if (words.some((w) => w.startsWith(nq))) s = 92;
      else if (name.replace(/\s+/g, '').startsWith(nq)) s = 88;
      else if (un.indexOf(nq) >= 0) s = 60;
      else if (name.indexOf(nq) >= 0) s = 55;
      if (s) out.push({ uid, u, s: s + (onlineIds.has(uid) ? 3 : 0) });
    });
    out.sort((a, b) => b.s - a.s || String(a.u.displayName).localeCompare(String(b.u.displayName)));
    return out.slice(0, 8);
  }
  function renderMentions() {
    const tok = mentionQuery();
    if (!tok) { hideMentions(); return; }
    const list = mentionMatches(tok.q);
    if (!list.length) { hideMentions(); return; }
    mentionTok = tok;
    const key = list.map((m) => m.uid).join(',');
    if (key !== mentionKey) { // rebuild only when the suggestions really changed (avatars are costly to re-decode)
      mentionKey = key; mentionList = list;
      mentionPanel.textContent = '';
      list.forEach((m) => {
        const row = document.createElement('div'); row.className = 'mention-row';
        row.appendChild(FRAuth.mkAvatar(m.uid, m.u.displayName, 'sm'));
        const col = document.createElement('div'); col.className = 'mr-col';
        const nm = document.createElement('div'); nm.className = 'mr-name'; nm.textContent = m.u.displayName;
        const un = document.createElement('div'); un.className = 'mr-user'; un.textContent = '@' + m.u.username;
        col.appendChild(nm); col.appendChild(un); row.appendChild(col);
        row.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the keyboard open
        row.addEventListener('click', () => pickMention(m));
        mentionPanel.appendChild(row);
      });
      mentionPanel.scrollTop = 0;
    }
    mentionOpen = true;
    mentionPanel.classList.add('show');
  }
  function hideMentions() { if (!mentionOpen) return; mentionOpen = false; mentionKey = ''; mentionPanel.classList.remove('show'); }
  function pickMention(m) {
    const tok = mentionTok; if (!tok) return;
    const v = messageInput.value, after = v.slice(tok.end);
    const ins = '@' + m.u.username + (/^\s/.test(after) ? '' : ' ');
    messageInput.value = v.slice(0, tok.start) + ins + after;
    const pos = tok.start + ins.length + (/^\s/.test(after) ? 1 : 0);
    messageInput.setSelectionRange(pos, pos);
    messageInput.focus({ preventScroll: true });
    autoGrow(); hideMentions();
  }
  messageInput.addEventListener('input', renderMentions);
  messageInput.addEventListener('click', renderMentions);
  messageInput.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') renderMentions(); });
  messageInput.addEventListener('blur', () => setTimeout(hideMentions, 150));

  // ---------- delivery / read receipts (✓ sent · ✓✓ delivered · cyan ✓✓ read) ----------
  // chat/receipts/<uid> = { d: newest message delivered to that device, r: newest message read }.
  // A message counts as delivered/read only when ALL active recipients have it; partial reads show a counter.
  const receipts = new Map();
  let rcptD = 0, rcptR = 0, sentD = 0, sentR = 0, rcptTimer = null, ticksTimer = null;
  function recipientsFor(T) {
    const now = serverNow(), out = [];
    receipts.forEach((r, uid) => {
      if (uid === myUid) return;
      const u = FRAuth.users.get(uid);
      if (!u) return;                                                    // deleted account
      if (u.hf && Number(u.hf) > T) return;                              // joined after this message: can never see it
      if (Math.max(r.d || 0, r.r || 0) < now - 14 * 864e5) return;      // dormant for 2 weeks: don't hold the ticks back
      out.push({ uid, d: r.d || 0, r: r.r || 0 });
    });
    return out;
  }
  function receiptState(T) {
    const l = recipientsFor(T); let dl = 0, rd = 0;
    l.forEach((x) => { if (x.d >= T || x.r >= T) dl++; if (x.r >= T) rd++; });
    let s = 'sent';
    if (l.length) { if (rd === l.length) s = 'read'; else if (rd > 0) s = 'part'; else if (dl === l.length) s = 'deliv'; }
    return { s, tot: l.length, dl, rd };
  }
  function tickGlyph() {
    const s = document.createElement('span'); s.className = 'tick'; s.dataset.s = 'sent';
    s.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><path class="t1" d="M3.5 12.8l4 4L16 8.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path class="t2" d="M10.4 16.2l.8.8L21 8.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><i class="cnt"></i>';
    return s;
  }
  function tickGlyphMenu() {
    const w = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    w.setAttribute('viewBox', '0 0 24 24'); w.setAttribute('width', '18'); w.setAttribute('height', '18');
    w.innerHTML = '<path d="M3.5 12.8l4 4L16 8.4M10.4 16.2l.8.8L21 8.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    return w;
  }
  function applyTick(row, data) {
    const t = row.querySelector('.msg-meta .tick'); if (!t) return;
    const st = receiptState(Number(data.timestamp) || 0);
    if (t.dataset.s !== st.s) { t.dataset.s = st.s; t.classList.remove('flip'); void t.offsetWidth; t.classList.add('flip'); }
    t.querySelector('.cnt').textContent = st.s === 'part' ? st.rd + '/' + st.tot : '';
  }
  function refreshTicks() { ticksTimer = null; allMessagesByKey.forEach((e) => { if (e.data.senderUid === myUid && !e.pending && !e.data.deleted) applyTick(e.el, e.data); }); }
  function scheduleTicks() { if (!ticksTimer) ticksTimer = setTimeout(refreshTicks, 250); }
  function startReceipts() {
    const r = db.ref('chat/receipts');
    const upd = (s) => {
      const v = s.val() || {};
      receipts.set(s.key, v);
      if (s.key === myUid) { sentD = Math.max(sentD, v.d || 0); sentR = Math.max(sentR, v.r || 0); }
      scheduleTicks();
    };
    r.on('child_added', upd); r.on('child_changed', upd);
  }
  function scheduleReceipts() { if (!rcptTimer) rcptTimer = setTimeout(pushReceipts, 2200); }
  function pushReceipts() {
    rcptTimer = null;
    if (!isConnected || !firebaseReady) return;
    const d = Math.max(rcptD, rcptR), up = {};
    if (d > sentD) up.d = d;
    if (rcptR > sentR) up.r = rcptR;
    if (!up.d && !up.r) return;
    db.ref('chat/receipts/' + myUid).update(up).then(() => { if (up.d) sentD = up.d; if (up.r) sentR = up.r; }).catch(() => {});
  }
  function showReceipts(key) {
    const e = allMessagesByKey.get(key); if (!e) return;
    const T = Number(e.data.timestamp) || 0, list = recipientsFor(T);
    const backdrop = document.createElement('div'); backdrop.className = 'sheet-backdrop';
    const sheet = document.createElement('div'); sheet.className = 'sheet';
    const handle = document.createElement('div'); handle.className = 'sheet-handle';
    const h4 = document.createElement('h4'); h4.textContent = 'حالة الرسالة';
    sheet.appendChild(handle); sheet.appendChild(h4);
    const rd = list.filter((x) => x.r >= T), dl = list.filter((x) => x.d >= T && x.r < T);
    const sum = document.createElement('div'); sum.className = 'quick-hint';
    sum.textContent = (rd.length + dl.length) ? 'قرأها ' + rd.length + ' · استلمها ' + (rd.length + dl.length) + ' من أصل ' + list.length : 'لم تصل إلى أحد بعد.';
    sheet.appendChild(sum);
    [['قرأها', rd, 'read'], ['استلمها (ولم يقرأها بعد)', dl, 'deliv']].forEach(([title, arr, kind]) => {
      if (!arr.length) return;
      const h = document.createElement('div'); h.className = 'rc-h ' + kind; h.textContent = title + ' (' + arr.length + ')';
      sheet.appendChild(h);
      arr.forEach((x) => {
        const name = FRAuth.nameOf(x.uid, '');
        const row = document.createElement('div'); row.className = 'sheet-row'; row.style.cursor = 'pointer';
        const left = document.createElement('div'); left.className = 'sheet-row-left';
        const nm = document.createElement('span'); nm.textContent = name || 'مجهول';
        left.appendChild(FRAuth.mkAvatar(x.uid, name, 'sm')); left.appendChild(nm);
        const t = tickGlyph(); t.dataset.s = kind === 'read' ? 'read' : kind === 'deliv' ? 'deliv' : 'sent'; t.classList.add('big');
        row.appendChild(left); row.appendChild(t);
        row.addEventListener('click', () => FRAuth.openCard(x.uid, row, name));
        sheet.appendChild(row);
      });
    });
    backdrop.appendChild(sheet);
    backdrop.addEventListener('click', (ev) => { if (ev.target === backdrop) FRNav.back('sheet'); });
    document.body.appendChild(backdrop);
    FRNav.push('sheet', () => animateClose(backdrop, true));
  }

  // ---------- reading position, unread divider, mention button ----------
  const unread = new Set(), unreadMentions = new Set();
  let lastRead = null, unreadSep = null, sepFadeT = null, firstOpen = false, bootHold = true, bootAlign = true, alignT = null, seenT = null;
  function loadRead() {
    try { const v = localStorage.getItem(LS_READ_KEY + myUid); if (v) { const i = v.indexOf('|'); return { ts: Number(v.slice(0, i)), k: v.slice(i + 1) }; } } catch (e) {}
    return null;
  }
  const LS_MEN_KEY = 'otaku_unread_men_v1_', menSince = new Map();
  function loadMentions() { try { JSON.parse(localStorage.getItem(LS_MEN_KEY + myUid) || '[]').forEach((k) => unreadMentions.add(k)); } catch (e) {} }
  function saveMentions() { try { localStorage.setItem(LS_MEN_KEY + myUid, JSON.stringify(Array.from(unreadMentions).slice(-150))); } catch (e) {} }
  // a mention counts as read only after its message stayed fully visible for ~0.7s (like Telegram)
  function checkMentionsSeen() {
    if (!unreadMentions.size) return;
    const lim = bottomDock.getBoundingClientRect().top - 8, top = messagesWrap.getBoundingClientRect().top + 8, now = Date.now();
    let waiting = false, changed = false;
    unreadMentions.forEach((k) => {
      const e = allMessagesByKey.get(k); let vis = false;
      if (e) {
        const r = e.el.getBoundingClientRect(), vh = Math.min(r.bottom, lim) - Math.max(r.top, top);
        vis = vh >= Math.min((r.height || 1) * 0.7, (lim - top) * 0.6);
      }
      if (vis) { const s = menSince.get(k) || now; menSince.set(k, s); if (now - s >= 700) { unreadMentions.delete(k); menSince.delete(k); changed = true; } else waiting = true; }
      else menSince.delete(k);
    });
    if (changed) { saveMentions(); updateUnreadUI(); }
    if (waiting) setTimeout(scheduleSeen, 260);
  }
  function saveRead() { try { localStorage.setItem(LS_READ_KEY + myUid, lastRead.ts + '|' + lastRead.k); } catch (e) {} }
  function trackUnread(key, data) {
    if (!lastRead || data.pending || data.deleted || data.senderUid === myUid) return;
    if (cmpTK(Number(data.timestamp) || 0, key, lastRead.ts, lastRead.k) <= 0) return;
    unread.add(key);
    if (mentionsMe(data.text) && !unreadMentions.has(key)) { unreadMentions.add(key); saveMentions(); }
  }
  function markRead(ts, k) {
    if (lastRead && cmpTK(ts, k, lastRead.ts, lastRead.k) <= 0) return;
    lastRead = { ts, k }; saveRead();
    unread.forEach((key) => { const e = allMessagesByKey.get(key); if (!e || cmpTK(Number(e.data.timestamp) || 0, key, ts, k) <= 0) unread.delete(key); }); // mentions are NOT cleared by scrolling past them
    updateUnreadUI();
    rcptR = Math.max(rcptR, ts); scheduleReceipts();
  }
  function markNewestRead() {
    const rows = messagesList.children;
    for (let i = rows.length - 1; i >= 0; i--) { const el = rows[i]; if (el.classList.contains('msg-row') && !el.dataset.pend) { markRead(Number(el.dataset.ts) || 0, el.dataset.key); return; } }
  }
  function scheduleSeen() { if (!seenT) seenT = setTimeout(checkSeen, 180); }
  function checkSeen() { // the newest message whose top is on screen has been read
    seenT = null;
    if (document.visibilityState !== 'visible' || bootHold) return;
    const sp = document.getElementById('settingsPanel');
    if (sp && sp.classList.contains('open')) return;
    checkMentionsSeen();
    if (!unread.size && !firstOpen) return;
    const lim = bottomDock.getBoundingClientRect().top - 20, top = messagesWrap.getBoundingClientRect().top;
    const rows = messagesList.children;
    for (let i = rows.length - 1; i >= 0; i--) {
      const el = rows[i];
      if (!el.classList.contains('msg-row') || el.dataset.pend) continue;
      const r = el.getBoundingClientRect();
      if (r.top < lim && r.bottom > top) { markRead(Number(el.dataset.ts) || 0, el.dataset.key); return; }
    }
  }
  function placeDivider() {
    if (!unread.size) return;
    let row = null;
    for (const el of messagesList.children) { if (el.classList.contains('msg-row') && unread.has(el.dataset.key)) { row = el; break; } }
    if (!row) return;
    if (!unreadSep) { unreadSep = document.createElement('div'); unreadSep.className = 'unread-sep'; unreadSep.appendChild(document.createElement('span')); }
    const nx = unreadSep.nextElementSibling;
    if (!(nx === row || (nx && nx.classList.contains('date-sep') && nx.nextElementSibling === row))) { messagesList.insertBefore(unreadSep, row); scheduleRegroup(); }
    updateUnreadUI();
    if (bootAlign) { clearTimeout(alignT); alignT = setTimeout(alignToDivider, 260); }
  }
  function updateUnreadUI() {
    const n = unread.size;
    updateJumpBtn();
    if (unreadSep) {
      if (n) {
        unreadSep.firstChild.textContent = n + (n === 1 ? ' رسالة جديدة' : ' رسائل جديدة');
        unreadSep.classList.remove('gone'); clearTimeout(sepFadeT); sepFadeT = null;
      } else if (!sepFadeT) {
        sepFadeT = setTimeout(() => { // fully read: fade the divider out gently
          sepFadeT = null; const s = unreadSep; if (!s) return;
          s.classList.add('gone'); setTimeout(() => { withAnchor(() => s.remove()); if (unreadSep === s) unreadSep = null; }, 600); // removed without moving what is being read
        }, 1600);
      }
    }
    const m = unreadMentions.size;
    mentionBadge.textContent = m > 9 ? '9+' : String(m);
    mentionBadge.style.display = m > 1 ? 'flex' : 'none';
    mentionBtn.classList.toggle('show', m > 0);
  }
  function smoothScrollToY(y, dur) {
    cancelSmooth();
    const from = messagesWrap.scrollTop, dist = y - from;
    if (Math.abs(dist) < 4) return;
    const t0 = performance.now(), ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      messagesWrap.scrollTop = from + dist * ease(t);
      smoothRaf = t < 1 ? requestAnimationFrame(step) : null;
    };
    smoothRaf = requestAnimationFrame(step);
  }
  function alignToDivider() { // returning after a while: open where the reader stopped, new messages start below
    alignT = null;
    if (!bootAlign || !unreadSep || !unreadSep.isConnected) { return; }
    bootAlign = false;
    const wr = messagesWrap.getBoundingClientRect(), dr = unreadSep.getBoundingClientRect();
    pinnedToBottom = false; kbHold = 0;
    smoothScrollToY(Math.max(0, messagesWrap.scrollTop + (dr.top - wr.top) - Math.round(wr.height * 0.28)), 500);
    setTimeout(() => { bootHold = false; scheduleSeen(); }, 700);
  }
  ['touchstart', 'wheel', 'pointerdown'].forEach((ev) => messagesWrap.addEventListener(ev, () => { if (bootAlign || bootHold) { bootAlign = false; bootHold = false; } }, { passive: true }));
  mentionBtn.addEventListener('click', () => { // go to the oldest mention you haven't seen (push keys are time-ordered)
    let bk = null;
    unreadMentions.forEach((k) => { if (bk === null || k < bk) bk = k; });
    if (bk) jumpToMessage(bk);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleSeen(); });

  // ---------- remote -> device ----------
  let feedMode = false; // accounts that joined later (hf > 0) receive messages through the changes feed + per-message reads
  let remoteQuery = null, healTries = 0, deniedShown = false, healBusy = false, readNoLimit = false, readBump = 0;
  function attachRemote(firstRun) {
    let q = messagesRef.orderByChild('timestamp');
    const from = historyFrom + readBump;
    // Accounts that joined later (historyFrom > 0) read with a plain startAt: the rules only allow that exact query shape for them
    q = firstRun ? ((historyFrom > 0 || readNoLimit) ? q.startAt(from) : q.startAt(from).limitToLast(INITIAL)) : q.startAt(Math.max(msgCursor, from));
    remoteQuery = q;
    q.on('child_added', queueRemote, onReadDenied);
    q.on('child_changed', queueRemote, onReadDenied);
    q.once('value', () => {
      syncLive = true; renderNetBar();
      if (firstRun && historyFrom > 0) { historyComplete = true; Store.setMeta('histDone', true); } // everything since joining is now on this device
      setTimeout(() => {
        if (firstOpen) { firstOpen = false; markNewestRead(); }          // first time on this device: everything counts as read
        if (bootAlign && !unreadSep) { bootAlign = false; bootHold = false; scheduleSeen(); } // nothing new: no frozen position
      }, 900);
    });
  }
  function onReadDenied(err) { // the rules refused this query: refresh the token / join time and retry with simpler queries
    console.warn('messages read refused', err && err.message);
    if (healBusy) return;       // child_added / child_changed both report the same refusal
    healBusy = true;
    try { if (remoteQuery) remoteQuery.off(); } catch (e) {}
    if (healTries >= 4) {
      healBusy = false;
      if (!deniedShown) { deniedShown = true; showToast('تعذر قراءة الرسائل بسبب الصلاحيات (' + historyFrom + '). حدّث الصفحة أو أعد تسجيل الدخول.', null, null, true, 9000); }
      return;
    }
    healTries++;
    setTimeout(async () => {
      try { const u = firebase.auth().currentUser; if (u) await tmo(u.getIdToken(true), 8000); } catch (e) {}
      historyFrom = await getHistoryFrom();
      readNoLimit = true;
      readBump = healTries === 3 ? 1 : healTries >= 4 ? 1500 : 0; // last resorts, in case the join time and the query bound differ by a hair
      healBusy = false;
      attachRemote(!msgCursor);
    }, 500 * healTries);
  }
  async function startRemoteSync() {
    historyFrom = await getHistoryFrom();
    historyReady = true;
    feedMode = historyFrom > 0;
    if (feedMode) { historyComplete = true; Store.setMeta('histDone', true); } else attachRemote(!msgCursor);
    if (isConnected) startChangesFeed();
  }

  let remoteQ = [], remoteTimer = null;
  function queueRemote(snap) {
    const d = snap.val();
    if (!d || !d.timestamp) return;
    const k = snap.key;
    if (pendingKeys.has(k)) return;            // my own unsent/in-flight message: confirmed by the outbox
    lastEvt.set(k, Date.now());
    if (d.senderUid !== myUid) { rcptD = Math.max(rcptD, Number(d.timestamp) || 0); scheduleReceipts(); }
    if (lastEvt.size > 600) { const old = Date.now() - 20000; lastEvt.forEach((v, key) => { if (v < old) lastEvt.delete(key); }); }
    remoteQ.push({ rec: toRec(k, d), live: syncLive });
    if (!remoteTimer) remoteTimer = setTimeout(flushRemote, 16);
  }
  async function flushRemote() {
    remoteTimer = null;
    let batch = remoteQ; remoteQ = [];
    if (!batch.length) return;
    // messages already on screen: show the change immediately, save it afterwards
    const rest = [];
    batch.forEach((b) => {
      const kn = allMessagesByKey.get(b.rec.k);
      if (kn && !kn.pending && !kn.data.deleted) {
        msgCursor = Math.max(msgCursor, Number(b.rec.timestamp) || 0);
        applyUpsert({ next: b.rec }, b.live);
        Store.upsertMany([b.rec]);
      } else rest.push(b);
    });
    batch = rest;
    if (!batch.length) { persistCursors(); return; }
    const res = await Store.upsertMany(batch.map((b) => b.rec));
    res.forEach((r, i) => {
      if (!r) return;
      msgCursor = Math.max(msgCursor, Number(r.next.timestamp) || 0);
      applyUpsert(r, batch[i].live);
    });
    persistCursors();
    if (Store.failed && !storageWarned) {
      storageWarned = true;
      showToast('مساحة التخزين على الجهاز ممتلئة، لن تُحفظ الرسائل الجديدة محليًا لكنها تبقى في الخادم.', null, null, true, 6000);
    }
  }
  function persistCursors() {
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(() => { Store.setMeta('cursor', msgCursor); Store.setMeta('chgCursor', chgCursor); }, 1200);
  }

  function applyUpsert(r, live) {
    const next = r.next, k = next.k;
    const known = allMessagesByKey.get(k);
    if (known) {
      if (known.pending) { confirmPending(k, next); return; }
      reactQuiet = !live;
      updateExistingMessage(k, next);
      if (next.deleted && unreadMentions.delete(k)) { saveMentions(); updateUnreadUI(); }
      updateReactionsUI(k, reactMap(next.react));
      reactQuiet = false;
      return;
    }
    if (scanOldest && cmpTK(Number(next.timestamp) || 0, k, scanOldest.ts, scanOldest.k) < 0) return; // older than what's on screen
    renderMessage(k, next, live);
    if (!allMessagesByKey.has(k)) return; // hidden on this device
    const mine = next.senderUid === myUid;
    if (mine) scrollToBottomIfNear(false); // my own message sent from another device must not yank me away from what I am reading
    else if (!live && lastRead && !firstOpen) { /* catch-up after being away: stay at the reading position */ }
    else scrollToBottomIfNear(!live);
    if (live && !mine) handleIncomingForSound(next);
    if (live && !mine && next.fx && window.FRFx) FRFx.screen(next.fx);
    if (!mine && unread.has(k) && (document.hidden || !isNearBottom() || !live)) placeDivider();
    scheduleSeen();
  }

  // ---------- changes feed: edits / deletes / reactions that happened while we weren't looking ----------
  function startChangesFeed() {
    if (feedStarted || !historyReady || !firebaseReady) return;
    feedStarted = true;
    if (!chgCursor) chgCursor = feedMode ? historyFrom : serverNow() - 60000;
    const q = changesRef.orderByChild('ts').startAt(Math.max(chgCursor, historyFrom));
    q.on('child_added', (s) => onChange(s.val()), (e) => {
      console.warn('changes read refused', e && e.message);
      if (feedMode && !deniedShown) { deniedShown = true; showToast('تعذر قراءة الرسائل بسبب الصلاحيات. تأكد من نشر قواعد قاعدة البيانات ثم حدّث الصفحة.', null, null, true, 9000); }
    });
    if (feedMode) q.once('value', () => setTimeout(() => { // first catch-up done: from now on arrivals are live (sound / scroll)
      syncLive = true; renderNetBar();
      setTimeout(() => {
        if (firstOpen) { firstOpen = false; markNewestRead(); }
        if (bootAlign && !unreadSep) { bootAlign = false; bootHold = false; scheduleSeen(); }
      }, 900);
    }, 2500));
  }
  const chgQ = new Set(), chgNew = new Set(); let chgTimer = null;
  function onChange(c) {
    if (!c || !c.k) return;
    if (c.ts > chgCursor) { chgCursor = c.ts; persistCursors(); }
    if (c.by === myUid && !(feedMode && c.t === 'n')) return; // (a message I sent from another device still has to arrive)                                                // my own changes are applied locally
    if (lastEvt.has(c.k) && Date.now() - lastEvt.get(c.k) < 4000) return;     // already delivered live
    chgQ.add(c.k); if (feedMode && c.t === 'n') chgNew.add(c.k);
    if (!chgTimer) chgTimer = setTimeout(runChanges, 150);
  }
  async function runChanges() {
    chgTimer = null;
    const keys = Array.from(chgQ); chgQ.clear();
    for (let i = 0; i < keys.length; i += 5) {
      await Promise.all(keys.slice(i, i + 5).map(async (k) => {
        if (chgNew.delete(k)) { if (allMessagesByKey.has(k) || pendingKeys.has(k)) return; } // a new message: always fetch it
        else if (!(await Store.get(k))) return;           // not on this device -> a later download will already include the change
        try { const s = await tmo(messagesRef.child(k).once('value'), 15000); const d = s.val(); if (d) queueRemote({ key: k, val: () => d }); } catch (e) {}
      }));
    }
  }

  // ---------- older history (from the device first, then Firebase in pages) ----------
  let olderDone = false, olderTryAt = 0;
  // Keeps the page light: after the reader comes back to the bottom, rows far above are dropped
  // from the DOM (they stay in IndexedDB and are re-added when scrolling up again).
  function trimTop() {
    if (!isNearBottom()) return;
    const rows = messagesList.querySelectorAll(':scope > .msg-row');
    if (rows.length <= 280) return;
    const drop = rows.length - 160, dist = messagesWrap.scrollHeight - messagesWrap.scrollTop;
    for (let i = 0; i < drop; i++) { allMessagesByKey.delete(rows[i].dataset.key); rows[i].remove(); }
    scanOldest = { ts: Number(rows[drop].dataset.ts) || 0, k: rows[drop].dataset.key };
    olderDone = false;
    scheduleRegroup();
    messagesWrap.scrollTop = messagesWrap.scrollHeight - dist;
  }
  async function loadOlder() {
    if (loadingOlder || !scanOldest || olderDone || Date.now() < olderTryAt) return;
    loadingOlder = true;
    try {
      for (let n = 0; n < 6; n++) {
        if (clearedBefore && scanOldest.ts <= clearedBefore) break;
        let batch = await Store.before(scanOldest.ts, scanOldest.k, WINDOW);
        if (!batch.length && !historyComplete) batch = await fetchOlderPage();
        if (!batch.length) { if (historyComplete) olderDone = true; else olderTryAt = Date.now() + 1500; break; }
        const before = allMessagesByKey.size;
        prependBatch(batch);
        if (allMessagesByKey.size > before) break; // something visible was added
      }
    } finally { loadingOlder = false; }
  }
  function prependBatch(batch) { // batch: newest first
    const prevH = messagesWrap.scrollHeight, prevTop = messagesWrap.scrollTop;
    batch.forEach((m) => renderMessage(m.k, m, false, true));
    const last = batch[batch.length - 1];
    if (last && (!scanOldest || cmpTK(last.timestamp, last.k, scanOldest.ts, scanOldest.k) < 0)) scanOldest = { ts: last.timestamp, k: last.k };
    messagesWrap.scrollTop = prevTop + (messagesWrap.scrollHeight - prevH); // synchronous: no frame is painted in between
  }
  async function fetchOlderPage() {
    if (!isConnected || !firebaseReady || !historyReady) return [];
    if (historyFrom > 0) { historyComplete = true; Store.setMeta('histDone', true); return []; } // nothing exists before the join time
    const oldest = await Store.oldest();
    if (!oldest) return [];
    let s;
    try { s = await tmo(messagesRef.orderByChild('timestamp').startAt(historyFrom).endAt(oldest.timestamp).limitToLast(PAGE).once('value'), 20000); } catch (e) { return []; }
    const recs = [];
    s.forEach((c) => { const d = c.val(); if (d && d.timestamp) recs.push(toRec(c.key, d)); });
    if (recs.length < PAGE) { historyComplete = true; Store.setMeta('histDone', true); }
    const res = await Store.upsertMany(recs);
    return res.map((r) => r.next).filter((m) => cmpTK(m.timestamp, m.k, oldest.timestamp, oldest.k) < 0).sort((a, b) => cmpTK(b.timestamp, b.k, a.timestamp, a.k));
  }
  let backfilling = false;
  function backfillSoon() { if (!backfilling && !historyComplete) setTimeout(backfillLoop, 4000); }
  async function backfillLoop() { // quietly completes the local copy of the history, one page at a time
    if (backfilling) return;
    backfilling = true;
    try {
      while (!historyComplete && isConnected && document.visibilityState === 'visible') {
        const page = await fetchOlderPage();
        if (!page.length) break;
        await new Promise((r) => setTimeout(r, 1200));
      }
    } finally { backfilling = false; }
  }
  async function ensureRendered(key) { // for reply-quote jumps to messages above the rendered window
    const m = await Store.get(key);
    if (!m || !scanOldest) return false;
    const asc = await Store.between(m.timestamp, scanOldest.ts, scanOldest.k, 1500);
    if (asc.length) prependBatch(asc.reverse());
    return allMessagesByKey.has(key);
  }

  // ---------- device -> Firebase: the outbox ----------
  function pendingData(r) {
    return { text: r.text, senderUid: r.senderUid, senderName: r.senderName, timestamp: r.created, replyTo: r.replyTo, sticker: r.sticker, fx: r.fx, ff: r.ff, gl: r.gl, pending: true, state: r.state };
  }
  function renderPending(r) { renderMessage(r.k, pendingData(r), true); }

  async function queueMessage(text, sticker, fx, ext) {
    const k = db.ref('chat/messages').push().key; // generated on the device: unique, time-ordered, works offline
    const rec = { k, text, senderUid: myUid, senderName: myName, created: Date.now(), state: 'pending', tries: 0 };
    if (sticker) rec.sticker = sticker;
    if (fx) rec.fx = fx;
    if (ext) { if (ext.ff) rec.ff = ext.ff; if (ext.gl) rec.gl = true; }
    if (activeReply) rec.replyTo = { key: activeReply.key, sender: activeReply.sender, text: activeReply.text.slice(0, 120) };
    if (activeReply && !editingKey) { // no collapse animation while the message appears
      replyGap = replyPreview.offsetHeight; noSlideUntil = Date.now() + 150; // the new row provides the motion
      activeReply = null; clearTimeout(prevHideT); replyPreview.classList.remove('closing'); replyPreview.style.display = 'none';
    } else cancelReply();
    outbox.set(k, rec); pendingKeys.add(k);
    renderPending(rec);
    scrollToBottom();
    playSound('send');
    sendBtn.classList.remove('pop');
    void sendBtn.offsetWidth;
    sendBtn.classList.add('pop');
    if (navigator.vibrate) navigator.vibrate(30);
    renderNetBar();
    try { await Store.outboxPut(rec); } catch (e) {}
    if (Store.failed && !storageWarned) { storageWarned = true; showToast('تعذر حفظ الرسالة على الجهاز، ستُرسل ما دمت داخل الموقع.', null, null, true, 5000); }
    if (!isConnected) registerBgSync();
    kickOutbox();
  }

  function nextPending() {
    let best = null;
    outbox.forEach((r) => { if (r.state === 'pending' && (!best || r.k < best.k)) best = r; });
    return best;
  }
  function kickOutbox() { flushOutbox().catch(() => {}); }
  async function flushOutbox() {
    if (flushing) return;
    flushing = true; renderNetBar();
    try {
      while (isConnected && firebaseReady) {
        const rec = nextPending();
        if (!rec) break;
        const out = await sendOne(rec);
        if (out === 'retry') { clearTimeout(retryTimer); retryTimer = setTimeout(kickOutbox, retryDelay); retryDelay = Math.min(retryDelay * 2, 30000); break; }
      }
    } finally { flushing = false; renderNetBar(); }
  }
  async function sendOne(rec) {
    const ref = db.ref('chat/messages/' + rec.k);
    try {
      const payload = { text: rec.text, senderUid: rec.senderUid, senderName: rec.senderName, timestamp: SV() };
      if (rec.replyTo) payload.replyTo = rec.replyTo;
      if (rec.sticker) payload.sticker = rec.sticker;
      if (rec.fx) payload.fx = rec.fx;
      if (rec.ff) payload.ff = rec.ff;
      if (rec.gl) payload.gl = true;
      try { // message + a 'new message' record in the changes feed, in one atomic write
        await tmo(db.ref().update({ ['chat/messages/' + rec.k]: payload, ['chat/changes/n-' + rec.k]: { k: rec.k, t: 'n', ts: SV(), by: rec.senderUid } }), 15000);
      } catch (e0) { if (e0 && e0.code === 'PERMISSION_DENIED') await tmo(ref.set(payload), 15000); else throw e0; } // rules without the feed deployed yet
      const s = await tmo(ref.once('value'), 10000); // answered from the local cache
      return await confirmSent(rec, s.val() || Object.assign({}, payload, { timestamp: serverNow() }));
    } catch (e) {
      if (e && e.code === 'PERMISSION_DENIED') {
        // same key written twice is refused by the rules -> it may simply have been delivered earlier
        let s = null;
        try { s = await tmo(ref.once('value'), 10000); } catch (e2) { if (!(e2 && e2.code === 'PERMISSION_DENIED')) return 'retry'; }
        if (s && s.exists()) { db.ref('chat/changes/n-' + rec.k).set({ k: rec.k, t: 'n', ts: SV(), by: rec.senderUid }).catch(() => {}); return await confirmSent(rec, s.val()); }
        rec.tries = (rec.tries || 0) + 1;
        if (rec.tries >= 2) { markFailed(rec); return 'failed'; }
        return 'retry';
      }
      return 'retry'; // timeout / network: try again later (never blindly re-posted: same key)
    }
  }
  async function confirmSent(rec, data) {
    const k = rec.k, full = toRec(k, data);
    outbox.delete(k); pendingKeys.delete(k);
    Store.outboxDel(k);
    const r = await Store.upsertMany([full]);
    confirmPending(k, (r[0] && r[0].next) || full);
    notifyServer(k);
    retryDelay = 2000;
    renderNetBar();
    return 'sent';
  }
  function markFailed(rec) {
    rec.state = 'failed'; Store.outboxPut(rec);
    const e = allMessagesByKey.get(rec.k);
    if (e) { e.el.classList.add('failed'); setMetaState(e.el, true); }
  }
  function retryPending(k) {
    const rec = outbox.get(k); if (!rec) return;
    rec.state = 'pending'; rec.tries = 0; Store.outboxPut(rec);
    const e = allMessagesByKey.get(k);
    if (e) { e.el.classList.remove('failed'); setMetaState(e.el, false); }
    kickOutbox();
  }
  function discardPending(k) {
    outbox.delete(k); pendingKeys.delete(k); Store.outboxDel(k);
    const e = allMessagesByKey.get(k);
    if (e) { vanishRow(e.el); allMessagesByKey.delete(k); }
    renderNetBar();
  }
  function openPendingSheet(k) {
    const r = outbox.get(k); if (!r) return;
    const acts = [];
    if (r.state === 'failed') acts.push({ label: 'إعادة المحاولة', onClick: () => retryPending(k) });
    acts.push({ label: 'إلغاء الإرسال', desc: 'حذف هذه الرسالة التي لم تُرسل', danger: true, onClick: () => discardPending(k) });
    openActionSheet(r.state === 'failed' ? 'تعذر إرسال الرسالة' : 'الرسالة بانتظار الإرسال', r.state === 'failed' ? '' : 'ستُرسل تلقائيًا عند توفر الاتصال.', acts);
  }

  // the unsent row becomes a normal message: clock fades into the time, gestures attach
  function confirmPending(k, data) {
    const entry = allMessagesByKey.get(k);
    if (!entry) { renderMessage(k, data, true); return; }
    const row = entry.el;
    entry.data = data; entry.pending = false;
    row.classList.remove('pending', 'failed');
    delete row.dataset.pend;
    row.dataset.ts = data.timestamp || 0; row.dataset.sk = '0';
    const meta = row.querySelector('.msg-meta');
    if (meta) { meta.textContent = formatTime(data.timestamp); meta.appendChild(tickGlyph()); meta.classList.remove('state-in'); void meta.offsetWidth; meta.classList.add('state-in'); }
    attachGestures(row, row.querySelector('.msg-bubble-shell'), row.querySelector('.reply-swipe-icon'), k, data, true);
    applyTick(row, data);
    const prev = row.previousElementSibling && row.previousElementSibling.classList.contains('msg-row') ? row.previousElementSibling : null;
    const nxt = row.nextElementSibling && row.nextElementSibling.classList.contains('msg-row') ? row.nextElementSibling : null;
    if ((prev && cmpRow(prev, row) > 0) || (nxt && cmpRow(row, nxt) > 0)) { row.remove(); placeRow(row, data, false); }
    scheduleRegroup();
  }

  // background sending when the page is closed / offline
  function registerBgSync() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then((reg) => reg.sync && reg.sync.register('fr-outbox')).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && outbox.size) registerBgSync(); });
  window.addEventListener('pagehide', () => { if (outbox.size) registerBgSync(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    const m = e.data || {};
    if (m.type === 'outbox-sent' && m.key && outbox.has(m.key)) confirmSent(outbox.get(m.key), m.data);
  });
  window.addEventListener('online', () => { renderNetBar(); kickOutbox(); });
  window.addEventListener('offline', renderNetBar);

  // ---------- writes that must reach the server: edit / delete / reaction (+ a changes-feed record) ----------
  function writeChange(type, key, updates) {
    const withFeed = Object.assign({}, updates);
    withFeed['chat/changes/' + db.ref('chat/changes').push().key] = { k: key, t: type, ts: SV(), by: myUid };
    return db.ref().update(withFeed).catch((e) => {
      if (e && e.code === 'PERMISSION_DENIED') return db.ref().update(updates); // rules without the feed deployed yet
      throw e;
    });
  }
  async function localPatch(key, fn) {
    const entry = allMessagesByKey.get(key);
    let rec = entry ? Object.assign({ k: key }, entry.data) : await Store.get(key);
    if (!rec) return;
    rec = fn(rec) || rec;
    const r = await Store.upsertMany([rec]);
    applyUpsert({ next: r[0] ? r[0].next : rec }, true);
  }

  // ---------- connection bar ----------
  let busyAt = 0, netOffAt = 0, netTimer = null, wasOffline = false, restoredTimer = null, everConnected = false, connectedAt = 0;
  function setNetBar(state, text) { netBar.dataset.state = state; if (text) netBarText.textContent = text; document.documentElement.style.setProperty('--nb', state ? '36px' : '0px'); }
  function renderNetBar() {
    if (!netBar) return;
    clearTimeout(netTimer);
    const down = !(isConnected && firebaseReady);
    if (down && !netOffAt) netOffAt = Date.now();
    if (!down) netOffAt = 0;
    const n = outbox.size;
    if (down) {
      const el = Date.now() - netOffAt, deviceOffline = navigator.onLine === false;
      const limit = deviceOffline ? 0 : (everConnected ? 12000 : 15000); // "offline" only when the device says so, or after a real wait
      if (el >= limit) {
        wasOffline = true; clearTimeout(restoredTimer);
        setNetBar('off', n ? 'غير متصل · ' + n + (n === 1 ? ' رسالة بانتظار الإرسال' : ' رسائل بانتظار الإرسال') : 'غير متصل · يمكنك قراءة الرسائل المحفوظة');
        return;
      }
      const grace = everConnected ? 2500 : 0; // a short blip after being connected shows nothing at all
      if (el < grace) { netTimer = setTimeout(renderNetBar, grace - el); return; }
      setNetBar('sync', everConnected ? 'جارٍ إعادة الاتصال...' : 'جارٍ الاتصال وتحميل الرسائل الجديدة...');
      netTimer = setTimeout(renderNetBar, Math.max(250, limit - el));
      return;
    }
    if (!(n || flushing)) busyAt = 0;
    else {
      if (!busyAt) busyAt = Date.now();
      const wait = 2000 - (Date.now() - busyAt);
      if (wait > 0 && !netBar.dataset.state) { netTimer = setTimeout(renderNetBar, wait); return; }
    }
    if (n || flushing) { clearTimeout(restoredTimer); setNetBar('sync', n ? 'جارٍ إرسال ' + n + (n === 1 ? ' رسالة' : ' رسائل') + '...' : 'جارٍ المزامنة...'); return; }
    if (!syncLive && everConnected && Date.now() - connectedAt < 10000) { // connected, new messages still arriving
      clearTimeout(restoredTimer); setNetBar('sync', 'جارٍ تحميل الرسائل الجديدة...'); netTimer = setTimeout(renderNetBar, 1000); return;
    }
    if (wasOffline) {
      wasOffline = false; setNetBar('ok', 'عاد الاتصال');
      clearTimeout(restoredTimer); restoredTimer = setTimeout(() => { if (netBar.dataset.state === 'ok') setNetBar('', ''); }, 1800);
      return;
    }
    if (netBar.dataset.state !== 'ok') setNetBar('', '');
  }

  // ========================================================
  // System events (join notices) — broadcast to everyone live
  // ========================================================
  function listenForEvents() {
    let eventsSyncStarted = false;
    const liveQuery = eventsRef.limitToLast(20);
    liveQuery.on('child_added', (snap) => {
      if (!eventsSyncStarted) return; // skip historical replay on load
      const data = snap.val();
      if (!data || data.type !== 'join' || !data.name) return;
      if (data.senderUid === myUid) return; // never announce my own join to myself
      addSystemLine(`${data.name} انضم إلى الدردشة`);
    });
    eventsRef.limitToLast(20).once('value', () => { eventsSyncStarted = true; });
  }

  function addSystemLine(text) {
    const div = document.createElement('div');
    div.className = 'system-msg';
    div.textContent = text;
    messagesList.appendChild(div);
    scrollToBottomIfNear(false);
  }

  function showSystemError(text) { showToast(text, null, null, true); }

  function scrollToBottom() {
    messagesWrap.scrollTop = messagesWrap.scrollHeight; lastTop = messagesWrap.scrollTop;             // now (same frame as the new row) ...
    pinnedToBottom = true;
    unseenNewCount = 0;
    updateJumpBtn();
  }
  function isNearBottom() {
    const threshold = 140;
    return maxScroll() - messagesWrap.scrollTop < threshold;
  }
  // Auto-scroll only if the user is already at/near the bottom. Otherwise
  // (they're reading older messages) leave their scroll position alone and
  // surface the jump-to-bottom button with an unseen-count badge instead.
  function scrollToBottomIfNear(force) {
    if (force) { scrollToBottom(); return; }
    if (isNearBottom()) {
      scrollToBottom();
    } else {
      jumpBottomBtn.classList.add('show');
      updateJumpBtn();
    }
  }
  function updateJumpBtn() {
    if (unread.size > 0) {
      jumpBottomBadge.textContent = unread.size > 9 ? '9+' : String(unread.size);
      jumpBottomBadge.style.display = 'flex';
    } else {
      jumpBottomBadge.style.display = 'none';
    }
  }
  let smoothRaf = null;
  function cancelSmooth() { if (smoothRaf) { cancelAnimationFrame(smoothRaf); smoothRaf = null; } }
  function smoothScrollToBottom() {
    cancelSmooth();
    unseenNewCount = 0; updateJumpBtn();
    const from = messagesWrap.scrollTop;
    const dist = messagesWrap.scrollHeight - messagesWrap.clientHeight - from;
    if (dist < 4) return;
    const dur = Math.min(600, Math.max(260, 200 + Math.sqrt(dist) * 14));
    const t0 = performance.now();
    const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const target = messagesWrap.scrollHeight - messagesWrap.clientHeight;
      messagesWrap.scrollTop = from + (target - from) * ease(t);
      if (t < 1) smoothRaf = requestAnimationFrame(step);
      else { smoothRaf = null; messagesWrap.scrollTop = messagesWrap.scrollHeight; }
    };
    smoothRaf = requestAnimationFrame(step);
  }
  jumpBottomBtn.addEventListener('click', smoothScrollToBottom);
  ['touchstart', 'wheel', 'pointerdown'].forEach((ev) => messagesWrap.addEventListener(ev, cancelSmooth, { passive: true }));

  // Stay pinned to the newest message when the chat area changes size
  // (keyboard opens, reply bar appears, banner closes) - but only if the
  // reader was already at the bottom.
  let movingUntil = 0, noSlideUntil = 0, replyGap = 0;
  // A new row opens by growing, so it can never slide under the composer.
  const maxScroll = () => typingRow.offsetTop + typingRow.offsetHeight - messagesWrap.offsetTop + parseFloat(messagesWrap.style.paddingBottom || 0) - messagesWrap.clientHeight;
  function growIn(row) {
    const from0 = replyGap; replyGap = 0;
    if (bootHold || !pinnedToBottom || !row.animate) return;
    requestAnimationFrame(() => { // after regrouping, so the measured height is final
      if (!row.isConnected) return;
      const h = row.offsetHeight, from = Math.min(from0, h);
      if (h - from < 2) return;
      movingUntil = Date.now() + 400; row.style.overflow = 'hidden';
      const a = row.animate([{ height: from + 'px' }, { height: h + 'px' }], { duration: 240, easing: 'cubic-bezier(.4,0,.2,1)' });
      a.onfinish = a.oncancel = () => { row.style.overflow = ''; };
    });
  }
  let pinnedToBottom = true, kbHold = 0, touchedAt = 0, replyHold = 0, lastTop = 0, dockPrev = null;
  const IOS = 'cubic-bezier(.25,.8,.25,1)', FLIP_MS = 420; // the same calm, damped curve for every layout slide
  messagesWrap.addEventListener('scroll', () => {
    if (Date.now() < movingUntil && Date.now() - touchedAt > 300) return; // our own slide, not the reader
    lastTop = messagesWrap.scrollTop; pinnedToBottom = maxScroll() - messagesWrap.scrollTop < 24;
  }, { passive: true });
  ['touchstart', 'touchmove', 'wheel', 'pointerdown'].forEach((ev) => messagesWrap.addEventListener(ev, () => { touchedAt = Date.now(); if (kbHold) { kbHold = 0; pinnedToBottom = isNearBottom(); } }, { passive: true }));
  // Rows added above the reader (older history, date dividers, grouping) must not move what he is looking at.
  function firstVisibleRow() {
    const top = messagesWrap.getBoundingClientRect().top, kids = messagesList.children;
    let lo = 0, hi = kids.length - 1, ans = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (kids[mid].getBoundingClientRect().bottom > top) { ans = mid; hi = mid - 1; } else lo = mid + 1; }
    return ans < 0 ? null : kids[ans];
  }
  function withAnchor(fn) {
    if (pinnedToBottom) { fn(); messagesWrap.scrollTop = messagesWrap.scrollHeight; return; }
    const an = firstVisibleRow(), t0 = an ? an.getBoundingClientRect().top : 0;
    fn();
    if (an && an.isConnected) { const d = an.getBoundingClientRect().top - t0; if (d) messagesWrap.scrollTop += d; }
  }
  // ONE layout controller for keyboard, panels, reply bar, typing row and new messages.
  // Reader at the bottom: stay there and slide from the old on-screen position. Reader higher up: scrollTop is never touched.
  // One layout change, then a compositor-only slide (no per-frame relayout, so no lag).
  // Chat and composer use the same curve and duration; .app is overflow:clip, so the slide cannot shift the page.
  const composerBar = bottomDock.querySelector('.composer');
  let seenH = null, seenY = 0;
  // Critically damped spring, played by the compositor. A new change is ADDED to the running motion (position and speed
  // carry over), so reply bar + keyboard become one movement instead of restarting.
  const W = 14, DUR = 560;
  const at = (s, t) => { const w = s.w || W, e = Math.exp(-w * t), k = s.v + w * s.x; return { x: (s.x + k * t) * e, v: (s.v - w * k * t) * e, w }; };
  function take(el) { // stop the running motion and remember where it was
    const a = el._sa; if (!a) return { x: 0, v: 0 };
    const s = at(el._st, (Number(a.currentTime) || 0) / 1000);
    a.cancel(); el._sa = null; return s;
  }
  function spring(el, prop, from) {
    if (!el.animate || (Math.abs(from.x) < .5 && Math.abs(from.v) < 5)) return;
    const frames = [];
    for (let i = 0; i <= 34; i++) {
      const y = i === 34 ? 0 : at(from, i / 34 * DUR / 1000).x;
      frames.push(prop === 'translate' ? { translate: '0px ' + y + 'px' } : { transform: 'translateY(' + y + 'px)' });
    }
    const a = el.animate(frames, { duration: DUR, easing: 'linear' });
    el._st = from; el._sa = a;
    if (from.w > W) return; // keyboard: start this very frame
    a.pause(); requestAnimationFrame(() => requestAnimationFrame(() => { if (el._sa === a) a.play(); }));
    a.onfinish = () => {
      if (el._sa !== a) return;
      el._sa = null;
      if (el === messagesList && pinnedToBottom && smoothRaf === null) messagesWrap.scrollTop = messagesWrap.scrollHeight;
    };
  }
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // bottom edge of the chat content when the reader is at the bottom (from layout only: transforms cannot distort it)
  const endY = () => messagesList.offsetTop + messagesList.offsetHeight - Math.max(0, maxScroll());
  let seenEnd = 0, seenBtn = 0, seenApp = 0;
  function applyDock(h) {
    if (h === seenH) return;
    seenH = h;
    messagesWrap.style.paddingBottom = (h + 10) + 'px';
    jumpBottomBtn.style.bottom = (h + 14) + 'px';
    mentionBtn.style.bottom = (h + 66) + 'px';
    const fs = $('fastScroll'); if (fs) fs.style.bottom = (h + 14) + 'px';
  }
  function syncDock() {
    const h = bottomDock.offsetHeight, y = bottomDock.offsetTop + composerBar.offsetTop;
    const stick = pinnedToBottom && smoothRaf === null;
    if (h === seenH && y === seenY) { // only the content changed
      if (stick && !messagesList._sa) messagesWrap.scrollTop = messagesWrap.scrollHeight;
      seenEnd = endY(); seenBtn = jumpBottomBtn.offsetTop; lastTop = messagesWrap.scrollTop;
      return;
    }
    const first = seenH === null;
    const appH = bottomDock.parentElement.clientHeight, keyboardUp = appH < seenApp - 120;
    seenApp = appH;
    if (!first && Math.abs(h - seenH) < 4 && Math.abs(y - seenY) < 4) {
      applyDock(h);
      if (stick && !messagesList._sa) messagesWrap.scrollTop = messagesWrap.scrollHeight;
      seenY = y; seenEnd = endY(); seenBtn = jumpBottomBtn.offsetTop; return;
    }
    const els = [messagesList, typingRow, bottomDock, jumpBottomBtn, mentionBtn];
    const was = els.map(take);
    movingUntil = Date.now() + DUR + 100;
    const before = messagesWrap.scrollTop;
    applyDock(h);
    if (stick) messagesWrap.scrollTop = messagesWrap.scrollHeight;
    const end = endY(), btn = jumpBottomBtn.offsetTop;
    const move = stick ? seenEnd - end : before - messagesWrap.scrollTop; // higher up: only if the browser had to clamp
    const delta = [move, move, seenY - y, seenBtn - btn, seenBtn - btn];
    const animate = !first && !bootHold && !calm && Date.now() >= noSlideUntil && Math.max.apply(null, delta.map(Math.abs)) < Math.max(screen.height, 700) * .8; // bigger changes are rotations: no motion
    // keyboard opening: the send bar sticks to it at once; only the messages glide up (faster)
    if (animate) els.forEach((el, n) => { if (keyboardUp && n > 1) return; spring(el, n > 2 ? 'translate' : 'transform', { x: was[n].x + delta[n], v: was[n].v, w: keyboardUp ? 20 : W }); });
    seenY = y; seenEnd = end; seenBtn = btn; lastTop = messagesWrap.scrollTop;
  }
  window.FRSyncDock = () => syncDock();
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => syncDock());
    [bottomDock, messagesList, typingRow].forEach((el) => ro.observe(el));
    ro.observe(messagesWrap, { box: 'border-box' }); // border-box: our own padding change must not re-trigger
  }
  syncDock();
  messagesWrap.addEventListener('scroll', () => {
    if (isNearBottom()) {
      jumpBottomBtn.classList.remove('show');
      unseenNewCount = 0;
      updateJumpBtn();
    } else {
      jumpBottomBtn.classList.add('show');
    }
  });

  // ========================================================
  // Rendering a message row
  // ========================================================
  function dayLabel(ts) {
    const d = new Date(ts), n = new Date();
    const sd = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((sd(n) - sd(d)) / 864e5);
    if (diff === 0) return 'اليوم';
    if (diff === 1) return 'أمس';
    if (diff > 1 && diff < 7) return d.toLocaleDateString('ar-u-nu-latn', { weekday: 'long' });
    return d.toLocaleDateString('ar-u-nu-latn', d.getFullYear() === n.getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function renderMessage(key, data, isNew, prepend) {
    if (!data) return;
    if (isHiddenLocal(key, data)) return; // cleared / deleted on this device only
    const mine = data.senderUid === myUid;
    const isDeleted = !!data.deleted;

    const row = document.createElement('div');
    row.className = `msg-row ${mine ? 'mine' : 'theirs'}`;
    row.dataset.key = key;
    row.dataset.uid = data.senderUid || '';
    row.dataset.ts = data.timestamp || 0;
    if (data.pending) { row.classList.add('pending'); row.dataset.pend = '1'; if (data.state === 'failed') row.classList.add('failed'); }
    if (isNew) row.classList.add('appear');

    const shell = document.createElement('div');
    shell.className = 'msg-bubble-shell';

    if (!mine) {
      const sender = document.createElement('div');
      sender.className = 'msg-sender';
      sender.dataset.uid = data.senderUid || '';
      sender.dataset.fb = data.senderName || 'مجهول';
      sender.textContent = FRAuth.nameOf(data.senderUid, data.senderName);
      shell.appendChild(sender);
    }

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    if (isDeleted) {
      bubble.classList.add('deleted');
      bubble.appendChild(trashGlyph());
      const textDiv = document.createElement('div');
      textDiv.className = 'msg-text';
      textDiv.textContent = 'تم حذف هذه الرسالة';
      bubble.appendChild(textDiv);
    } else {
      if (data.replyTo && data.replyTo.key) {
        const quote = document.createElement('div');
        quote.className = 'reply-quote';
        const bar = document.createElement('div'); bar.className = 'bar';
        const info = document.createElement('div'); info.className = 'info';
        const who = document.createElement('div'); who.className = 'who';
        who.textContent = data.replyTo.sender || 'مجهول';
        const txt = document.createElement('div'); txt.className = 'txt';
        txt.textContent = data.replyTo.text || '';
        info.appendChild(who); info.appendChild(txt);
        quote.appendChild(bar); quote.appendChild(info);
        quote.addEventListener('click', (e) => { e.stopPropagation(); jumpToMessage(data.replyTo.key); });
        bubble.appendChild(quote);
      }
      const textDiv = document.createElement('div');
      textDiv.className = 'msg-text';
      if (data.sticker && window.FRStickers) { bubble.classList.add('sticker-bubble'); shell.classList.add('stk-shell'); textDiv.className = 'msg-stk'; textDiv.appendChild(FRStickers.makeEl(data.sticker)); }
      else setMsgText(textDiv, data.text);
      bubble.appendChild(textDiv);
      if (data.edited) {
        const tag = document.createElement('span');
        tag.className = 'msg-edited-tag';
        tag.textContent = '(معدّلة)';
        bubble.appendChild(tag);
      }
    }

    const meta = document.createElement('div');
    meta.className = 'msg-meta';
    meta.textContent = formatTime(data.timestamp);
    if (data.pending) meta.appendChild(stateGlyph(data.state === 'failed'));
    else if (mine && !isDeleted) meta.appendChild(tickGlyph());
    bubble.appendChild(meta);

    shell.appendChild(bubble);

    const reactionsRow = document.createElement('div');
    reactionsRow.className = 'reactions-row';
    shell.appendChild(reactionsRow);

    if (!mine) row.appendChild(FRAuth.mkAvatar(data.senderUid, data.senderName, 'msg-avatar'));
    row.appendChild(shell);

    const swipeIcon = document.createElement('div');
    swipeIcon.className = 'reply-swipe-icon';
    swipeIcon.appendChild(replyGlyph());
    row.appendChild(swipeIcon);

    if (data.pending) {
      // unsent: no swipe / menu until it is delivered (tap opens retry / cancel)
    } else if (!isDeleted) {
      attachGestures(row, shell, swipeIcon, key, data, mine);
    } else {
      attachDeletedGestures(row, key);
    }

    if (!isDeleted && !data.sticker && window.FRFx) FRFx.after(row, bubble, key, data, mine);
    placeRow(row, data, prepend);
    allMessagesByKey.set(key, { data, el: row, pending: !!data.pending });
    welcomeCard.style.display = 'none';
    scheduleRegroup();
    if (isNew && !prepend) { growIn(row); setTimeout(() => row.classList.remove('appear'), 400); }
    if (!data.pending && (!scanOldest || cmpTK(Number(data.timestamp) || 0, key, scanOldest.ts, scanOldest.k) < 0)) scanOldest = { ts: Number(data.timestamp) || 0, k: key };

    if (!isDeleted) updateReactionsUI(key, reactMap(data.react)); // also sets the reaction baseline so the very first reaction animates
    if (mine && !data.pending && !isDeleted) applyTick(row, data);
    trackUnread(key, data);
  }

  // rows are kept in order: confirmed messages by (server time, key), unsent ones last
  function cmpRow(a, b) {
    const sa = a.dataset.sk || '0', sb = b.dataset.sk || '0';
    return (sa > sb ? 1 : sa < sb ? -1 : 0) || ((Number(a.dataset.ts) || 0) - (Number(b.dataset.ts) || 0)) || (a.dataset.key < b.dataset.key ? -1 : a.dataset.key > b.dataset.key ? 1 : 0);
  }
  function placeRow(row, data, prepend) {
    row.dataset.sk = data.pending ? '1' : '0';
    if (prepend) { messagesList.insertBefore(row, messagesList.firstChild); return; }
    let ref = null;
    for (let el = messagesList.lastElementChild; el; el = el.previousElementSibling) {
      if (!el.classList.contains('msg-row')) continue;
      if (cmpRow(el, row) <= 0) break;
      ref = el;
    }
    messagesList.insertBefore(row, ref);
  }
  function stateGlyph(failed) {
    const s = document.createElement('span'); s.className = 'st';
    s.innerHTML = failed
      ? '<svg viewBox="0 0 24 24" width="12" height="12"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 7v6M12 16.5v.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>'
      : '<svg viewBox="0 0 24 24" width="12" height="12"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" fill="none"/><path class="hand" d="M12 7v5l3 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
    return s;
  }
  function setMetaState(row, failed) {
    const meta = row.querySelector('.msg-meta'); if (!meta) return;
    const old = meta.querySelector('.st'); if (old) old.remove();
    meta.appendChild(stateGlyph(failed));
  }

  // ---------- Ash / dust text effect (Telegram-style) ----------
  // Words fade+blur out in sequence while dust particles drift away; the reverse
  // (particles converging, words fading in) assembles the new text.
  function wordify(el, extraClass) {
    const text = el.textContent;
    el.textContent = '';
    const words = [];
    text.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(part)); return; }
      const s = document.createElement('span');
      s.className = 'dw' + (extraClass ? ' ' + extraClass : '');
      s.textContent = part;
      el.appendChild(s);
      words.push(s);
    });
    return words;
  }

  function wordDelays(n) {
    const max = Math.min(260, n * 16);
    const list = [];
    for (let i = 0; i < n; i++) list.push((n > 1 ? (i / (n - 1)) * max * 0.7 : 0) + Math.random() * max * 0.3);
    return { max, list };
  }

  function runDust(row, words, reverse, delays, color) {
    const rowRect = row.getBoundingClientRect();
    const M = 56;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.ceil(rowRect.width + M * 2), H = Math.ceil(rowRect.height + M * 2);
    const cv = document.createElement('canvas');
    cv.className = 'dust-canvas';
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.cssText = 'position:absolute;pointer-events:none;z-index:7;left:' + (-M) + 'px;top:' + (-M) + 'px;width:' + W + 'px;height:' + H + 'px;';
    row.appendChild(cv);
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.fillStyle = color;

    const rects = words.map((w) => w.getBoundingClientRect());
    let total = 0;
    const counts = rects.map((r) => { const c = Math.max(3, Math.round(r.width * r.height / 50)); total += c; return c; });
    const k = total > 420 ? 420 / total : 1;
    const parts = [];
    rects.forEach((r, i) => {
      const c = Math.max(2, Math.round(counts[i] * k));
      for (let j = 0; j < c; j++) {
        parts.push({
          x: r.left - rowRect.left + M + Math.random() * r.width,
          y: r.top - rowRect.top + M + Math.random() * r.height,
          dx: 8 + Math.random() * 46, dy: -(6 + Math.random() * 38),
          s: 1 + Math.random() * 1.6, d: delays[i]
        });
      }
    });
    const L = reverse ? 560 : 680;
    const dur = Math.max.apply(null, delays.concat([0])) + L;
    const t0 = performance.now();
    (function frame(now) {
      if (!cv.isConnected) return;
      const el = Math.max(0, now - t0);
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const t = (el - p.d) / L;
        if (t <= 0 || t >= 1) continue;
        let a, e;
        if (!reverse) { e = 1 - (1 - t) * (1 - t); a = 1 - t * t; }
        else { const u = 1 - t; e = 1 - (1 - u) * (1 - u); a = t < 0.8 ? Math.pow(t / 0.8, 0.7) : (1 - t) / 0.2; }
        ctx.globalAlpha = Math.max(0, a) * 0.9;
        ctx.fillRect(p.x + p.dx * e, p.y + p.dy * e, p.s, p.s);
      }
      if (el < dur) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  // ---------- Edit effect: the old text dissolves into glowing sparkles (theme colours), the new text materialises with a soft glow ----------
  const sparkCache = {};
  const toRGB = (c) => { c = String(c || '').trim(); let m = /^#([0-9a-f]{6})$/i.exec(c); if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4), 16)]; m = /(\d+)\D+(\d+)\D+(\d+)/.exec(c); return m ? [+m[1], +m[2], +m[3]] : [255, 255, 255]; };
  function sparkSprite(rgb, star) {
    const key = rgb.join(',') + (star ? 's' : 'd'); if (sparkCache[key]) return sparkCache[key];
    const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d');
    if (star) { // 4-point twinkle
      g.translate(24, 24); g.fillStyle = 'rgb(' + rgb + ')'; g.shadowColor = 'rgb(' + rgb + ')'; g.shadowBlur = 7; g.beginPath();
      for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 3.4 : 17; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
      g.closePath(); g.fill();
    } else { // soft glowing dot
      const gr = g.createRadialGradient(24, 24, 0, 24, 24, 22); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.18, 'rgba(' + rgb + ',.95)'); gr.addColorStop(.5, 'rgba(' + rgb + ',.28)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 48, 48);
    }
    return (sparkCache[key] = c);
  }
  function runSparkle(row, words, delays, light) {
    const cs = getComputedStyle(document.documentElement), pal = [cs.getPropertyValue('--neon-cyan'), cs.getPropertyValue('--accent-light'), cs.getPropertyValue('--neon-pink'), '#ffffff'].map(toRGB);
    const rr = row.getBoundingClientRect(), M = 60, dpr = Math.min(window.devicePixelRatio || 1, 1.5), W = Math.ceil(rr.width + M * 2), H = Math.ceil(rr.height + M * 2);
    const cv = document.createElement('canvas'); cv.className = 'dust-canvas'; cv.width = W * dpr; cv.height = H * dpr;
    cv.style.cssText = 'position:absolute;pointer-events:none;z-index:7;left:' + (-M) + 'px;top:' + (-M) + 'px;width:' + W + 'px;height:' + H + 'px;';
    row.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    let P = [];
    words.forEach((w, i) => {
      const r = w.getBoundingClientRect(), n = Math.max(1, Math.min(3, Math.round(r.width / 30)));
      for (let k = 0; k < n; k++) P.push({
        x: r.left - rr.left + M + r.width * (k + .5) / n + (Math.random() - .5) * 8, y: r.top - rr.top + M + r.height * (.3 + Math.random() * .5), d: (delays[i] || 0) + k * 30 + Math.random() * 70,
        L: (light ? 520 : 700) + Math.random() * 380, rise: (light ? 14 : 26) + Math.random() * 40, amp: 3 + Math.random() * 7, f: 3 + Math.random() * 3, ph: Math.random() * 6.28, drift: (Math.random() - .5) * 22,
        s: (light ? 8 : 10) + Math.random() * 10, star: Math.random() < .35, c: pal[(Math.random() * pal.length) | 0], rot: (Math.random() - .5) * 1.6
      });
    });
    if (P.length > 80) { const st = P.length / 80; P = P.filter((_, i) => Math.floor(i / st) !== Math.floor((i - 1) / st)); }
    const t0 = performance.now(), end = P.reduce((m, p) => Math.max(m, p.d + p.L), 0) + 30;
    (function frame(now) {
      if (!cv.isConnected) return;
      const el = now - t0; ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < P.length; i++) {
        const p = P[i], t = (el - p.d) / p.L; if (t <= 0 || t >= 1) continue;
        const e = 1 - Math.pow(1 - t, 2), x = p.x + p.drift * e + Math.sin(t * p.f + p.ph) * p.amp, y = p.y - p.rise * e;
        const tw = .65 + .35 * Math.sin(t * 22 + p.ph), sz = p.s * (p.star ? (.55 + .6 * Math.sin(Math.PI * t)) : (1 - .5 * t));
        ctx.globalAlpha = Math.pow(Math.sin(Math.PI * t), .7) * tw;
        const sp = sparkSprite(p.c, p.star);
        if (p.star) { ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot * t * 3); ctx.drawImage(sp, -sz / 2, -sz / 2, sz, sz); ctx.restore(); }
        else ctx.drawImage(sp, x - sz / 2, y - sz / 2, sz, sz);
      }
      if (el < end) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }
  function dissolveText(el, row) {
    const words = wordify(el); if (!words.length) return 0;
    const n = words.length, max = Math.min(120, n * 14), list = words.map((_, i) => (n > 1 ? i / (n - 1) : 0) * max * .8 + Math.random() * max * .2);
    words.forEach((w, i) => { w.style.animationDelay = list[i] + 'ms'; w.classList.add('sm-out'); });
    runSparkle(row, words, list, false);
    return max + 300;
  }
  function assembleText(el, words, row) {
    const n = words.length, max = Math.min(260, n * 24), list = words.map((_, i) => (n > 1 ? i / (n - 1) : 0) * max);
    words.forEach((w, i) => { w.style.animationDelay = list[i] + 'ms'; w.classList.remove('dw-hidden'); w.classList.add('sm-in'); });
    runSparkle(row, words, list.map((d) => d + 40), true);
    return max + 220;
  }

  // Swaps a bubble's content in three calm steps:
  // 1) old text turns to ash  2) bubble morphs to its new size  3) new text assembles.
  function swapBubble(bubble, mutate, done, opts) {
    opts = opts || {};
    if (bubble._swapping) { bubble._queued = () => swapBubble(bubble, mutate, done, opts); return; }
    bubble._swapping = true;
    const row = bubble.closest('.msg-row');
    const oldText = bubble.querySelector('.msg-text');
    let t1 = 0;
    if (oldText && row && oldText.textContent.trim()) t1 = dissolveText(oldText, row);
    if (opts.fadeOthers) bubble.classList.add('fade-others');

    setTimeout(() => {
      const h0 = bubble.offsetHeight, w0 = bubble.offsetWidth;
      mutate();
      bubble.classList.remove('fade-others');
      if (opts.fadeOthers) bubble.classList.add('swap-in');
      const fresh = bubble.querySelector('.msg-text');
      const words = fresh ? wordify(fresh, 'dw-hidden') : [];
      const h1 = bubble.offsetHeight, w1 = bubble.offsetWidth;
      bubble.style.overflow = 'hidden';
      bubble.style.height = h0 + 'px';
      bubble.style.width = w0 + 'px';
      void bubble.offsetWidth;
      bubble.style.transition = 'height .22s cubic-bezier(.2,.8,.3,1), width .22s cubic-bezier(.2,.8,.3,1), opacity .3s ease';
      bubble.style.height = h1 + 'px';
      bubble.style.width = w1 + 'px';

      setTimeout(() => {
        bubble.style.height = bubble.style.width = bubble.style.overflow = bubble.style.transition = '';
        const t2 = (fresh && row && words.length) ? assembleText(fresh, words, row) : 0;
        setTimeout(() => {
          if (fresh && fresh.isConnected) { if (opts.rich) opts.rich(fresh); else fresh.textContent = fresh.textContent; }
          bubble.classList.remove('swap-in');
          bubble._swapping = false;
          if (done) done();
          if (bubble._queued) { const q = bubble._queued; bubble._queued = null; q(); }
        }, t2 + 30);
      }, 240);
    }, t1);
  }

  // Fast content swap (used when a message is deleted for everyone): fade out, morph to the new size, fade in (~0.35s).
  function quickSwap(bubble, mutate, done) {
    if (bubble._swapping) { bubble._queued = () => quickSwap(bubble, mutate, done); return; }
    bubble._swapping = true;
    const kids = () => Array.from(bubble.children);
    kids().forEach((k) => { k.style.transition = 'opacity .11s ease'; k.style.opacity = '0'; });
    setTimeout(() => {
      const h0 = bubble.offsetHeight, w0 = bubble.offsetWidth;
      mutate();
      kids().forEach((k) => { k.style.opacity = '0'; });
      const h1 = bubble.offsetHeight, w1 = bubble.offsetWidth;
      bubble.style.overflow = 'hidden'; bubble.style.height = h0 + 'px'; bubble.style.width = w0 + 'px'; void bubble.offsetWidth;
      bubble.style.transition = 'height .2s cubic-bezier(.2,.8,.3,1), width .2s cubic-bezier(.2,.8,.3,1), opacity .3s ease';
      bubble.style.height = h1 + 'px'; bubble.style.width = w1 + 'px';
      kids().forEach((k) => { k.style.transition = 'opacity .18s ease .05s'; k.style.opacity = '1'; });
      setTimeout(() => {
        bubble.style.height = bubble.style.width = bubble.style.overflow = bubble.style.transition = '';
        kids().forEach((k) => { k.style.transition = ''; k.style.opacity = ''; });
        bubble._swapping = false;
        if (done) done();
        if (bubble._queued) { const q = bubble._queued; bubble._queued = null; q(); }
      }, 240);
    }, 110);
  }

  function updateExistingMessage(key, data) {
    const entry = allMessagesByKey.get(key);
    if (!entry) return;
    const wasDeleted = !!entry.data.deleted;
    const nowDeleted = !!data.deleted;
    const prevText = entry.data.text, prevFx = entry.data.fx;
    entry.data = data;
    if (wasDeleted) return;

    if (nowDeleted) {
      const row = entry.el;
      const bubble = row.querySelector('.msg-bubble');
      const reactionsRow = row.querySelector('.reactions-row');
      const swipeIcon = row.querySelector('.reply-swipe-icon');
      if (reactionsRow) reactionsRow.remove();
      if (swipeIcon) swipeIcon.remove();
      if (!bubble) return;

      const mutDel = () => {
        bubble.innerHTML = '';
        bubble.classList.remove('sticker-bubble'); if (window.FRFx) FRFx.clear(bubble);
        if (bubble.parentElement) bubble.parentElement.classList.remove('stk-shell');
        bubble.classList.add('deleted');
        bubble.appendChild(trashGlyph());
        const textDiv = document.createElement('div');
        textDiv.className = 'msg-text';
        textDiv.textContent = 'تم حذف هذه الرسالة';
        bubble.appendChild(textDiv);
        const meta = document.createElement('div');
        meta.className = 'msg-meta';
        meta.textContent = formatTime(data.timestamp);
        bubble.appendChild(meta);
      };
      const doneDel = () => {
        // swap in a plain clone to drop all gesture/pointer listeners cleanly
        const cur = allMessagesByKey.get(key);
        const freshRow = row.cloneNode(true);
        row.replaceWith(freshRow);
        attachDeletedGestures(freshRow, key);
        freshRow.querySelectorAll('.dust-canvas').forEach((c) => c.remove());
        allMessagesByKey.set(key, { data: cur ? cur.data : data, el: freshRow });
      };
      if (prevFx && window.FRFx) FRFx.vanish(row, prevFx, () => {
        mutDel(); doneDel();
        const e2 = allMessagesByKey.get(key), nb = e2 && e2.el.querySelector('.msg-bubble');
        if (nb) { nb.style.opacity = '0'; nb.style.transition = 'opacity .45s ease'; requestAnimationFrame(() => requestAnimationFrame(() => { nb.style.opacity = ''; setTimeout(() => { nb.style.transition = ''; }, 500); })); }
      });
      else if (!(window.FRSkins && FRSkins.vanish(row, () => { mutDel(); doneDel(); }))) quickSwap(bubble, mutDel, doneDel);
      return;
    }

    if (data.edited) {
      const bubble = entry.el.querySelector('.msg-bubble');
      if (!bubble) return;
      const apply = () => {
        const textDiv = bubble.querySelector('.msg-text');
        if (textDiv) { setMsgText(textDiv, data.text); if (window.FRFx) FRFx.edited(textDiv, key); }
        if (!bubble.querySelector('.msg-edited-tag')) {
          const meta = bubble.querySelector('.msg-meta');
          const tag = document.createElement('span');
          tag.className = 'msg-edited-tag';
          tag.textContent = '(معدّلة)';
          if (meta) bubble.insertBefore(tag, meta); else bubble.appendChild(tag);
        }
      };
      if (prevText !== data.text) {
        swapBubble(bubble, apply, () => {
          bubble.classList.add('edit-glow');
          setTimeout(() => bubble.classList.remove('edit-glow'), 950);
        }, { rich: (el) => { setMsgText(el, data.text); if (window.FRFx) FRFx.edited(el, key); } });
      } else if (!bubble._swapping) {
        apply();
      }
    }
  }

  // Small inline SVG glyphs (no emoji) ------------------------------
  function replyGlyph() {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24');
    wrap.setAttribute('width', '15');
    wrap.setAttribute('height', '15');
    wrap.innerHTML = '<path d="M10 7L5 12L10 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M5 12H14C16.7614 12 19 14.2386 19 17V18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    return wrap;
  }
  function trashGlyph() {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24');
    wrap.setAttribute('width', '14');
    wrap.setAttribute('height', '14');
    wrap.innerHTML = '<path d="M5 7H19M10 11V16M14 11V16M6 7L7 19A2 2 0 0 0 9 21H15A2 2 0 0 0 17 19L18 7M9 7V4A1 1 0 0 1 10 3H14A1 1 0 0 1 15 4V7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    return wrap;
  }

  // Glides so that `el` ends centered. Follows the ELEMENT every frame, so rows inserted meanwhile (older history, date dividers) cannot throw it off.
  function glideToEl(el, dur) {
    cancelSmooth();
    const off = () => { const w = messagesWrap.getBoundingClientRect(), r = el.getBoundingClientRect(); return (r.top + r.height / 2) - (w.top + w.height / 2); };
    const d0 = off(), t0 = performance.now(), ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    if (Math.abs(d0) < 2) return;
    const step = (now) => {
      if (!el.isConnected) { smoothRaf = null; return; }
      const t = Math.min(1, (now - t0) / dur);
      messagesWrap.scrollTop += off() - d0 * (1 - ease(t));
      smoothRaf = t < 1 ? requestAnimationFrame(step) : null;
    };
    smoothRaf = requestAnimationFrame(step);
  }
  async function jumpToMessage(key) {
    if (!allMessagesByKey.has(key)) {
      if (!(await ensureRendered(key))) return;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // let the scroll fix-up of the prepended rows and the date dividers finish before measuring
    }
    const entry = allMessagesByKey.get(key);
    if (!entry) return;
    // Scroll ONLY the messages container (scrollIntoView also scrolls the page
    // itself, which pushed the header up and the composer away from the keyboard).
    const wrapRect = messagesWrap.getBoundingClientRect();
    const elRect = entry.el.getBoundingClientRect();
    const delta = (elRect.top + elRect.height / 2) - (wrapRect.top + wrapRect.height / 2);
    const dockTop = bottomDock.getBoundingClientRect().top, seen = elRect.top >= wrapRect.top + 6 && elRect.bottom <= dockTop - 6;
    if (seen) { const bb = entry.el.querySelector('.msg-bubble'); bb.classList.remove('highlight'); void bb.offsetWidth; bb.classList.add('highlight'); return; } // already on screen: just flash it, no scrolling
    pinnedToBottom = false; kbHold = 0;
    if (Math.abs(delta) > messagesWrap.clientHeight * 1.6) { // far: hop to about one screen away from the target, then glide the last stretch
      cancelSmooth(); messagesWrap.scrollTop += delta - Math.sign(delta) * messagesWrap.clientHeight * 1.1;
    }
    glideToEl(entry.el, 480);
    const bubble = entry.el.querySelector('.msg-bubble');
    bubble.classList.remove('highlight');
    void bubble.offsetWidth;
    bubble.classList.add('highlight');
  }

  // ========================================================
  // Swipe-to-reply + long-press gesture handling
  // ========================================================
  function attachGestures(row, shell, swipeIcon, key, data, mine) {
    let startX = 0, startY = 0, dx = 0, dy = 0;
    let dragging = false;
    let decided = false;
    let pointerId = null;
    let longPressTimer = null;
    let longPressFired = false;

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest('.msg-avatar, .reaction-chip, .mention, a, .code-block, .thm-btn')) return;
      pointerId = e.pointerId;
      startX = e.clientX; startY = e.clientY;
      dx = 0; dy = 0;
      dragging = false; decided = false; longPressFired = false;

      if (!selectMode) longPressTimer = setTimeout(() => {
        longPressFired = true;
        if (navigator.vibrate) navigator.vibrate(12);
        openContextMenu(row, key, data, mine, { x: e.clientX, y: e.clientY });
      }, 420);

      row.addEventListener('pointermove', onPointerMove);
      row.addEventListener('pointerup', onPointerUp);
      row.addEventListener('pointercancel', onPointerUp);
    }

    function onPointerMove(e) {
      if (pointerId !== e.pointerId) return;
      if (selectMode) return;
      dx = e.clientX - startX; dy = e.clientY - startY;

      if (!decided) {
        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
          decided = true;
          if (Math.abs(dx) > Math.abs(dy) * 1.3) {
            dragging = true;
            clearTimeout(longPressTimer);
          } else {
            dragging = false;
            clearTimeout(longPressTimer);
            cleanup();
            return;
          }
        } else return;
      }
      if (!dragging) return;

      clearTimeout(longPressTimer);
      e.preventDefault();
      let clamped = dx;
      if (Math.abs(clamped) > SWIPE_MAX_PX) {
        const over = Math.abs(clamped) - SWIPE_MAX_PX;
        const damped = SWIPE_MAX_PX + over * 0.25;
        clamped = clamped < 0 ? -damped : damped;
      }
      shell.classList.add('dragging');
      shell.style.transform = `translateX(${clamped}px)`;

      const progress = Math.min(Math.abs(dx) / SWIPE_TRIGGER_PX, 1);
      swipeIcon.classList.add('show');
      swipeIcon.style.opacity = String(progress);
      swipeIcon.style.transform = `translateY(-50%) scale(${0.35 + progress * 0.65})`;
      swipeIcon.classList.toggle('ready', progress >= 1);
    }

    function onPointerUp(e) {
      clearTimeout(longPressTimer);
      const triggeredReply = dragging && Math.abs(dx) >= SWIPE_TRIGGER_PX;

      shell.classList.remove('dragging');
      shell.style.transform = '';
      swipeIcon.classList.remove('show', 'ready');
      swipeIcon.style.opacity = '';
      swipeIcon.style.transform = '';

      if (triggeredReply) {
        if (navigator.vibrate) navigator.vibrate(18);
        startReply(key, data);
      } else if (!dragging && !longPressFired && e && e.type === 'pointerup' && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        handleTap(e, key);
      }
      cleanup();
    }

    function cleanup() {
      row.removeEventListener('pointermove', onPointerMove);
      row.removeEventListener('pointerup', onPointerUp);
      row.removeEventListener('pointercancel', onPointerUp);
      pointerId = null; dragging = false; decided = false;
    }

    row.addEventListener('pointerdown', onPointerDown);
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (e.target.closest('.msg-avatar')) return;
      if (selectMode) return;
      openContextMenu(row, key, data, mine, { x: e.clientX, y: e.clientY });
    });
  }

  // Long-press / right-click on a "message deleted" placeholder -> remove it locally
  function attachDeletedGestures(row, key) {
    let timer = null, sx = 0, sy = 0;
    const open = (x, y) => { row._lp = true; openContextMenu(row, key, { deleted: true }, row.classList.contains('mine'), { x, y }); };
    row.addEventListener('pointerdown', (e) => {
      if (selectMode || (e.button !== undefined && e.button !== 0) || e.target.closest('.msg-avatar')) return;
      row._lp = false; sx = e.clientX; sy = e.clientY; clearTimeout(timer);
      timer = setTimeout(() => { if (navigator.vibrate) navigator.vibrate(12); open(sx, sy); }, 420);
    });
    row.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) clearTimeout(timer); });
    ['pointerup', 'pointercancel'].forEach((ev) => row.addEventListener(ev, () => clearTimeout(timer)));
    row.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!selectMode && !e.target.closest('.msg-avatar')) open(e.clientX, e.clientY); });
  }

  // ========================================================
  // WhatsApp/Telegram-style context menu
  // reactions bar (separate, on top) + text-labeled action list
  // ========================================================
  function ensureCtxDom() {
    if (ctxBackdropEl) return;
    ctxBackdropEl = document.createElement('div');
    ctxBackdropEl.className = 'ctx-backdrop';
    ctxMenuEl = document.createElement('div');
    ctxMenuEl.className = 'ctx-menu';
    document.body.appendChild(ctxBackdropEl);
    document.body.appendChild(ctxMenuEl);
    ctxBackdropEl.addEventListener('click', closeContextMenu);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeContextMenu();
    });
  }

  let ctxLayer = false;
  function closeContextMenu() { if (ctxLayer) FRNav.back('ctx'); }
  function hideContextMenu() {
    ctxLayer = false;
    if (!ctxMenuEl) return;
    ctxMenuEl.classList.remove('show');
    ctxBackdropEl.classList.remove('show');
    if (ctxMenuResizeObserver) { ctxMenuResizeObserver.disconnect(); ctxMenuResizeObserver = null; }
    clearTimeout(ctxCloseTimer);
    ctxCloseTimer = setTimeout(() => { if (ctxMenuEl) ctxMenuEl.innerHTML = ''; }, 160);
  }

  function openContextMenu(row, key, data, mine, point) {
    ensureCtxDom();
    if (!ctxLayer) { ctxLayer = true; FRNav.push('ctx', hideContextMenu); }
    clearTimeout(ctxCloseTimer);
    ctxMenuEl.classList.remove('show');
    ctxBackdropEl.classList.remove('show');
    ctxMenuEl.innerHTML = '';

    const reactionsBar = document.createElement('div');
    reactionsBar.className = 'ctx-reactions';
    QUICK_REACTIONS.forEach(em => {
      const span = document.createElement('span');
      span.textContent = em;
      span.addEventListener('click', () => { toggleMyReaction(key, em); closeContextMenu(); });
      reactionsBar.appendChild(span);
    });
    const more = document.createElement('div');
    more.className = 'ctx-more';
    more.textContent = '+';
    more.addEventListener('click', () => {
      closeContextMenu();
      openFullEmojiPickerForReaction(key);
    });
    reactionsBar.appendChild(more);

    const list = document.createElement('div');
    list.className = 'ctx-list';

    const replyItem = makeCtxItem(replyGlyphMenu(), 'رد على الرسالة', () => {
      startReply(key, data);
      closeContextMenu();
    });
    list.appendChild(replyItem);
    if (!data.deleted && !data.sticker) list.appendChild(makeCtxItem(copyGlyphMenu(), 'نسخ الرسالة', () => {
      closeContextMenu();
      copyText(((allMessagesByKey.get(key) || { data }).data.text) || '', 1);
    }));
    if (data.sticker && !data.deleted && window.FRStickers) list.appendChild(makeCtxItem(starGlyphMenu(), FRStickers.isSaved(data.sticker.h) ? 'إزالة من المحفوظة' : 'حفظ الملصق', () => { closeContextMenu(); FRStickers.toggle(data.sticker); }));
    list.appendChild(makeCtxItem(checkGlyphMenu(), 'تحديد', () => { enterSelect(key); closeContextMenu(); }));
    if (mine && !data.deleted && !(allMessagesByKey.get(key) || {}).pending) list.appendChild(makeCtxItem(tickGlyphMenu(), 'حالة الرسالة', () => { closeContextMenu(); showReceipts(key); }));

    if (mine && !data.deleted && !data.sticker && !(window.FRTheme && FRTheme.isShare(data.text))) {
      list.appendChild(makeCtxItem(editGlyphMenu(), 'تعديل الرسالة', () => {
        closeContextMenu();
        if (!canEdit(key)) { showSystemError(EDIT_ERR); return; }
        startEdit(key, data);
      }));
    }
    if (!data.deleted) {
      list.appendChild(makeCtxItem(trashGlyphMenu(), 'حذف الرسالة', () => {
        closeContextMenu();
        askDelete([key]);
      }, true));
    }

    if (data.deleted) {
      // already-deleted placeholder: the only option is removing it from this device (dust effect)
      const dl = document.createElement('div'); dl.className = 'ctx-list';
      dl.appendChild(makeCtxItem(trashGlyphMenu(), 'حذف عندي فقط', () => { closeContextMenu(); hideLocally([key]); }, true));
      ctxMenuEl.appendChild(dl);
    } else {
      ctxMenuEl.appendChild(reactionsBar);
      ctxMenuEl.appendChild(list);
    }

    document.body.appendChild(ctxBackdropEl);
    document.body.appendChild(ctxMenuEl);

    // Anchor to the actual message bubble (not the raw tap point), so the
    // menu always sits right next to the selected message with no gap or
    // off-screen clipping, even on narrow screens. Measured AFTER paint
    // (double rAF) since a hidden/just-appended element's rect can be
    // reported smaller than its true rendered size.
    const bubbleEl = row.querySelector('.msg-bubble') || row;
    const margin = 10;

    function positionMenu() {
      const bubbleRect = bubbleEl.getBoundingClientRect();
      const menuWidth = ctxMenuEl.offsetWidth;
      const menuHeight = ctxMenuEl.offsetHeight;
      if (!menuWidth || !menuHeight) return;

      let left = mine ? (bubbleRect.right - menuWidth) : bubbleRect.left;
      left = Math.max(margin, Math.min(left, window.innerWidth - menuWidth - margin));

      let top = bubbleRect.bottom + 8;
      if (top + menuHeight > window.innerHeight - margin) {
        top = bubbleRect.top - menuHeight - 8;
      }
      top = Math.max(margin, Math.min(top, window.innerHeight - menuHeight - margin));

      ctxMenuEl.style.left = left + 'px';
      ctxMenuEl.style.top = top + 'px';
    }

    ctxMenuEl.style.left = '-9999px';
    ctxMenuEl.style.top = '0px';

    // The menu's true width can keep settling for a frame or two after it's
    // appended (content/font layout), so instead of guessing how many
    // rAFs are "enough", a ResizeObserver re-positions it every time its
    // measured box actually changes - self-correcting and timing-proof.
    let ctxResizeObserver = null;
    if (window.ResizeObserver) {
      ctxResizeObserver = new ResizeObserver(() => positionMenu());
      ctxResizeObserver.observe(ctxMenuEl);
    }
    if (ctxMenuResizeObserver) { ctxMenuResizeObserver.disconnect(); }
    ctxMenuResizeObserver = ctxResizeObserver;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        positionMenu();
        ctxBackdropEl.classList.add('show');
        ctxMenuEl.classList.add('show');
      });
    });
  }

  function makeCtxItem(svgEl, label, onClick, danger) {
    const item = document.createElement('div');
    item.className = 'ctx-item' + (danger ? ' danger' : '');
    item.appendChild(svgEl);
    const span = document.createElement('span');
    span.textContent = label;
    item.appendChild(span);
    item.addEventListener('click', onClick);
    return item;
  }
  function replyGlyphMenu() {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24'); wrap.setAttribute('width', '18'); wrap.setAttribute('height', '18');
    wrap.innerHTML = '<path d="M10 7L5 12L10 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M5 12H14C16.7614 12 19 14.2386 19 17V18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    return wrap;
  }
  function trashGlyphMenu() {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24'); wrap.setAttribute('width', '18'); wrap.setAttribute('height', '18');
    wrap.innerHTML = '<path d="M5 7H19M10 11V16M14 11V16M6 7L7 19A2 2 0 0 0 9 21H15A2 2 0 0 0 17 19L18 7M9 7V4A1 1 0 0 1 10 3H14A1 1 0 0 1 15 4V7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    return wrap;
  }
  function starGlyphMenu() {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24'); wrap.setAttribute('width', '18'); wrap.setAttribute('height', '18');
    wrap.innerHTML = '<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none"/>';
    return wrap;
  }
  function copyGlyphMenu() {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24'); wrap.setAttribute('width', '18'); wrap.setAttribute('height', '18');
    wrap.innerHTML = '<rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/>';
    return wrap;
  }
  async function copyText(t, n, label) {
    try { await navigator.clipboard.writeText(t); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;top:0;opacity:0;';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (er) {} ta.remove();
    }
    showToast(label || (n > 1 ? 'تم نسخ ' + n + ' رسائل' : 'تم نسخ الرسالة'), null, null, false, 1800);
  }
  function editGlyphMenu() {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24'); wrap.setAttribute('width', '18'); wrap.setAttribute('height', '18');
    wrap.innerHTML = '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M13.5 7l3 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>';
    return wrap;
  }

  // ========================================================
  // Reply flow
  // ========================================================
  function startReply(key, data) {
    replyHold = Date.now() + 1800;
    data = (allMessagesByKey.get(key) || {}).data || data;
    cancelEdit();
    activeReply = { key, sender: data.senderName || 'مجهول', text: quoteOf(data) };
    replyPreview.classList.remove('edit-mode');
    replyPreviewWho.textContent = activeReply.sender;
    replyPreviewTxt.textContent = activeReply.text;
    messageInput.focus({ preventScroll: true });
    const reveal = () => { if (activeReply) showReplyPreview(); };
    if (window.FRKb && matchMedia('(pointer: coarse)').matches && !FRKb.isOpen()) FRKb.whenOpen(reveal); else reveal();
  }
  let prevHideT = null;
  function showReplyPreview() { clearTimeout(prevHideT); replyPreview.classList.remove('closing'); replyPreview.style.display = 'flex'; syncDock(); }
  function hideReplyPreview() {
    if (replyPreview.style.display === 'none') return;
    replyPreview.classList.add('closing');
    syncDock();
    clearTimeout(prevHideT);
    prevHideT = setTimeout(() => { if (!activeReply && !editingKey) replyPreview.style.display = 'none'; replyPreview.classList.remove('closing'); syncDock(); }, 280);
  }
  function cancelReply() { activeReply = null; if (!editingKey) hideReplyPreview(); }
  ['pointerdown', 'mousedown'].forEach((ev) => replyCancelBtn.addEventListener(ev, (e) => e.preventDefault())); // cancelling keeps the keyboard as it is
  replyCancelBtn.addEventListener('click', () => { cancelReply(); cancelEdit(); });

  // ========================================================
  // Edit flow (own messages only) — reuses the reply-preview bar
  // in a distinct "edit mode" so there's no separate UI to build.
  // ========================================================
  function startEdit(key, data) {
    replyHold = Date.now() + 1800;
    if (!canEdit(key)) { showSystemError(EDIT_ERR); return; }
    data = (allMessagesByKey.get(key) || {}).data || data;
    cancelReply();
    editingKey = key;
    messageInput.value = data.text || '';
    autoGrow();
    replyPreview.classList.add('edit-mode');
    replyPreviewWho.textContent = 'تعديل الرسالة';
    replyPreviewTxt.textContent = data.text || '';
    showReplyPreview();
    messageInput.focus();
    const len = messageInput.value.length;
    messageInput.setSelectionRange(len, len);
  }
  function cancelEdit() {
    editingKey = null;
    replyPreview.classList.remove('edit-mode');
    if (!activeReply) hideReplyPreview();
  }

  // ========================================================
  // Sending / editing messages
  // ========================================================
  function sendMessage(focusAtPress) {
    const keepFocus = (typeof focusAtPress === 'boolean') ? focusAtPress : document.activeElement === messageInput;
    let text = sanitizeMessage(messageInput.value).trim();
    if (!text) return;
    if (!firebaseReady) { showSystemError('تعذر تهيئة الاتصال، أعد فتح الموقع.'); return; }
    if (editingKey && !requireOnline()) return; // editing needs the server: keep the text and the edit mode as they are

    // Clear the composer the instant send is pressed and keep the keyboard open.
    const restore = () => { if (!messageInput.value) { messageInput.value = text; autoGrow(); } };
    clearTimeout(typingDebounce);
    clearTimeout(typingTimeoutLocal);
    if (isConnected && typingRef) typingRef.child(myUid).remove();
    messageInput.value = '';
    hideMentions();
    autoGrow();
    if (keepFocus) messageInput.focus({ preventScroll: true });

    if (editingKey) {
      const key = editingKey;
      cancelEdit();
      if (!canEdit(key)) { restore(); showSystemError(EDIT_ERR); return; }
      const p = 'chat/messages/' + key + '/';
      writeChange('e', key, { [p + 'text']: text, [p + 'edited']: true, [p + 'editedAt']: SV() })
        .then(() => localPatch(key, (r) => Object.assign(r, { text, edited: true, editedAt: serverNow() })))
        .catch((err) => { console.error('edit error', err); restore(); showSystemError('تعذر تعديل الرسالة'); });
      return;
    }
    let fx = '', ext = null;
    if (window.FRFx) { const o = FRFx.outgoing(text); text = o.text; fx = o.fx; ext = (o.ff || o.gl) ? { ff: o.ff, gl: o.gl } : null; if (fx) FRFx.screen(fx); }
    if (window.FRFx) FRFx.closePanel();
    queueMessage(text, null, fx, ext); // shows at once as "sending", delivered in order, never twice
  }
  // Tapping the send button must not steal focus from the text box (keeps the keyboard open)
  // The send button never opens or closes the keyboard: it keeps focus where it was.
  let focusAtPress = null;
  sendBtn.addEventListener('pointerdown', () => { focusAtPress = document.activeElement === messageInput; });
  ['pointerdown', 'mousedown'].forEach((ev) => sendBtn.addEventListener(ev, (e) => e.preventDefault()));
  sendBtn.addEventListener('click', () => {
    const f = focusAtPress;
    focusAtPress = null;
    sendMessage(f === null ? undefined : f);
  });
  // Enter inserts a new line (default textarea behaviour); sending is done only with the send button.

  // ========================================================
  // Soft delete (own messages only)
  // Original content is NEVER overwritten - we only add
  // `deleted` + `deletedAt` fields alongside it. The original
  // text/sender stay intact in Firebase for the sender's own
  // record; everyone else's UI shows the placeholder instead.
  // ========================================================
  function deleteOwnMessage(key) {
    const entry = allMessagesByKey.get(key);
    if (!entry || entry.data.senderUid !== myUid || entry.pending) return;
    if (!requireOnline()) return;
    const p = 'chat/messages/' + key + '/';
    writeChange('d', key, { [p + 'deleted']: true, [p + 'deletedAt']: SV() })
      .then(() => localPatch(key, (r) => Object.assign(r, { deleted: true, deletedAt: serverNow() })))
      .catch((err) => { console.error('delete error', err); showSystemError('تعذر حذف الرسالة'); });
  }

  // ========================================================
  // Reactions
  // ========================================================
  function openFullEmojiPickerForReaction(key) {
    pendingReactionTargetKey = key;
    openEmojiPanel();
  }

  // One reaction per person per message. Stored at react/<uid> = {emoji,name,ts},
  // so Firebase's own structure makes a second reaction from the same uid impossible.
  function reactMap(react) {
    const m = {};
    Object.keys(react || {}).forEach((uid) => {
      const v = react[uid];
      if (v && v.emoji) { (m[v.emoji] = m[v.emoji] || {})[uid] = { name: v.name, ts: v.ts }; }
    });
    return m;
  }

  // patch a message that is on screen right now (no waiting for storage / network), then persist it
  function patchNow(key, fn) {
    const entry = allMessagesByKey.get(key);
    if (!entry) return localPatch(key, fn);
    const rec = fn(Object.assign({ k: key }, entry.data)) || entry.data;
    applyUpsert({ next: rec }, true);
    Store.upsertMany([rec]);
  }
  function toggleMyReaction(key, emoji) {
    const entry = allMessagesByKey.get(key);
    if (entry && entry.pending) return;
    const prevReact = entry && entry.data.react;
    const cur = prevReact && prevReact[myUid];
    const off = !!cur && cur.emoji === emoji;
    patchNow(key, (r) => {          // instant feedback, exactly like before
      const m = Object.assign({}, r.react || {});
      if (off) delete m[myUid]; else m[myUid] = { emoji, name: myName, ts: serverNow() };
      if (Object.keys(m).length) r.react = m; else delete r.react;
      return r;
    });
    const path = 'chat/messages/' + key + '/react/' + myUid;
    writeChange('r', key, { [path]: off ? null : { emoji, name: myName, ts: SV() } }).then(() => {
      if (!off && entry && entry.data.senderUid !== myUid) notifyServer(key, 0, emoji);
    }).catch((err) => {
      console.error('reaction error', err);
      patchNow(key, (r) => { if (prevReact) r.react = prevReact; else delete r.react; return r; }); // undo
      showSystemError('تعذر حفظ التفاعل');
    });
  }

  function updateReactionsUI(key, reactions) {
    const entry = allMessagesByKey.get(key);
    if (!entry) return;
    detectNewReactions(key, reactions, entry);
    const reactionsRow = entry.el.querySelector('.reactions-row');
    if (!reactionsRow) return;
    reactionsRow.innerHTML = '';

    const emojiKeys = Object.keys(reactions || {}).filter(em => reactions[em] && Object.keys(reactions[em]).length > 0);
    emojiKeys.forEach(emoji => {
      const usersMap = reactions[emoji];
      const uids = Object.keys(usersMap);
      const chip = document.createElement('div');
      chip.className = 'reaction-chip' + (usersMap[myUid] ? ' mine' : '');
      const emoSpan = document.createElement('span'); emoSpan.textContent = emoji;
      const countSpan = document.createElement('span'); countSpan.className = 'count'; countSpan.textContent = uids.length;
      chip.appendChild(emoSpan); chip.appendChild(countSpan);

      let pressTimer = null, longFired = false;
      chip.addEventListener('click', (e) => { e.stopPropagation(); if (longFired) { longFired = false; return; } toggleMyReaction(key, emoji); });
      chip.addEventListener('pointerdown', () => { longFired = false; pressTimer = setTimeout(() => { longFired = true; showWhoReacted(reactions, emoji); }, 380); });
      chip.addEventListener('pointerup', () => clearTimeout(pressTimer));
      chip.addEventListener('pointerleave', () => clearTimeout(pressTimer));

      reactionsRow.appendChild(chip);
    });
  }

  // Reactors list: same style as the online list (avatar + name + emoji); tap opens the profile card.
  function showWhoReacted(reactions, focus) {
    const backdrop = document.createElement('div');
    backdrop.className = 'sheet-backdrop';
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    const handle = document.createElement('div'); handle.className = 'sheet-handle';
    const h4 = document.createElement('h4'); h4.textContent = 'التفاعلات';
    sheet.appendChild(handle); sheet.appendChild(h4);
    const list = [];
    Object.keys(reactions || {}).forEach((em) => Object.keys(reactions[em] || {}).forEach((uid) => {
      const v = reactions[em][uid] || {};
      list.push({ uid, emoji: em, name: v.name, ts: v.ts || 0 });
    }));
    list.sort((x, y) => ((y.emoji === focus) - (x.emoji === focus)) || (x.ts - y.ts));
    list.forEach((u) => {
      const name = FRAuth.nameOf(u.uid, u.name);
      const row = document.createElement('div'); row.className = 'sheet-row'; row.style.cursor = 'pointer';
      const left = document.createElement('div'); left.className = 'sheet-row-left';
      const nm = document.createElement('span'); nm.textContent = name;
      left.appendChild(FRAuth.mkAvatar(u.uid, name, 'sm')); left.appendChild(nm);
      const emo = document.createElement('span'); emo.className = 'emo'; emo.textContent = u.emoji;
      row.appendChild(left); row.appendChild(emo);
      row.addEventListener('click', () => FRAuth.openCard(u.uid, row, name));
      sheet.appendChild(row);
    });
    backdrop.appendChild(sheet);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) FRNav.back('sheet'); });
    document.body.appendChild(backdrop);
    FRNav.push('sheet', () => animateClose(backdrop, true));
  }

  // ========================================================
  // Emoji picker (composer + reaction "more" entry point)
  // ========================================================
  let emojiPanelOpen = false, emojiRest = null, emojiRestT = null;
  let pendingReactionTargetKey = null;

  function buildEmojiPanel() {
    emojiTabs.innerHTML = ''; emojiGrid.innerHTML = '';
    EMOJI_CATEGORIES.forEach((cat, idx) => {
      const tabBtn = document.createElement('button');
      tabBtn.textContent = cat.icon;
      tabBtn.dataset.cat = cat.key;
      if (idx === 0) tabBtn.classList.add('active');
      tabBtn.addEventListener('click', () => selectEmojiCategory(cat.key));
      emojiTabs.appendChild(tabBtn);
    });
    renderEmojiGrid(EMOJI_CATEGORIES[0].key);
  }

  function renderEmojiGrid(catKey) {
    emojiGrid.innerHTML = '';
    const cat = EMOJI_CATEGORIES.find(c => c.key === catKey);
    if (!cat) return;
    const label = document.createElement('div'); label.className = 'emoji-cat-label'; label.textContent = cat.name;
    emojiGrid.appendChild(label);
    const add = (list) => list.forEach(em => {
      const span = document.createElement('span'); span.textContent = em;
      span.addEventListener('click', () => onEmojiPicked(em));
      emojiGrid.appendChild(span);
    });
    clearTimeout(emojiRestT);
    add(cat.emojis.slice(0, 48));
    emojiRest = () => { emojiRest = null; add(cat.emojis.slice(48)); };
    if (emojiPanelOpen) emojiRestT = setTimeout(() => emojiRest && emojiRest(), 650);
  }

  function selectEmojiCategory(key) {
    [...emojiTabs.children].forEach(b => b.classList.toggle('active', b.dataset.cat === key));
    renderEmojiGrid(key);
  }

  function onEmojiPicked(emoji) {
    if (pendingReactionTargetKey) {
      toggleMyReaction(pendingReactionTargetKey, emoji);
      pendingReactionTargetKey = null;
      closeEmojiPanel();
      return;
    }
    const start = messageInput.selectionStart || messageInput.value.length;
    const end = messageInput.selectionEnd || messageInput.value.length;
    const val = messageInput.value;
    messageInput.value = val.slice(0, start) + emoji + val.slice(end);
    const newPos = start + emoji.length;
    messageInput.setSelectionRange(newPos, newPos);
    autoGrow();
  }

  function openEmojiPanel() { if (window.FRKb && FRKb.isOpen()) { FRKb.whenClosed(openEmojiPanel); return; } if (document.activeElement === messageInput) messageInput.blur(); bottomDock.classList.remove('swap'); if (!emojiPanelOpen && !FRNav.replace('fx', 'emoji', hideEmojiPanel)) FRNav.push('emoji', hideEmojiPanel); if (window.FRFx) FRFx.closePanel(); if (window.FRStickers) FRStickers.panelOpened(!!pendingReactionTargetKey); emojiPanel.classList.remove('closing'); emojiPanel.classList.add('open'); emojiToggleBtn.classList.add('active'); emojiPanelOpen = true; clearTimeout(emojiRestT); emojiRestT = setTimeout(() => emojiRest && emojiRest(), 650); updateComposerExpanded(); syncDock(); }
  function closeEmojiPanel() { if (emojiPanelOpen) FRNav.back('emoji'); }
  function hideEmojiPanel() { if (window.FRStickers) FRStickers.panelClosed(); emojiPanel.classList.remove('open'); emojiPanel.classList.add('closing'); clearTimeout(emojiPanel._ct); emojiPanel._ct = setTimeout(() => emojiPanel.classList.remove('closing'), 460); syncDock(); emojiToggleBtn.classList.remove('active'); emojiPanelOpen = false; pendingReactionTargetKey = null; updateComposerExpanded(); }
  emojiToggleBtn.addEventListener('click', () => { if (emojiPanelOpen) closeEmojiPanel(); else openEmojiPanel(); });

  document.addEventListener('pointerdown', (e) => {
    if (ctxMenuEl && ctxMenuEl.classList.contains('show') && !e.target.closest('.ctx-menu')) {
      closeContextMenu();
    }
  }, true);

  // ========================================================
  // Notifications: Web Push (FCM) + in-app sounds + mute modes
  // - Closed / background: the Service Worker shows the notification
  //   (pushed by /api/notify through FCM, high urgency).
  // - Page open & visible: the SW stays silent and we play our own
  //   in-app sound (normal chime vs. reply chime).
  // muteMode: 'none' | 'normal' (mute non-reply messages) | 'all'
  // ========================================================
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  let muteMode = 'none';
  let swReg = null;
  let messaging = null;
  let pushToken = null;
  let audioCtx = null;
  let chatTonesOn = true;
  let muteReactOn = false;
  let muteMentionOn = false;
  let notifBannerHidden = false;
  let installBannerHidden = false;
  let deferredInstall = null;

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function needsIOSInstall() { return isIOS && !isStandalone(); }
  function pushSupported() {
    try {
      return 'serviceWorker' in navigator && 'Notification' in window && 'PushManager' in window &&
        typeof firebase !== 'undefined' && !!firebase.messaging && firebase.messaging.isSupported();
    } catch (e) { return false; }
  }
  function vapidConfigured() { return !!VAPID_KEY && VAPID_KEY.indexOf('PUT_') !== 0; }
  function notifPermission() { return ('Notification' in window) ? Notification.permission : 'denied'; }

  function loadMuteMode() {
    try {
      const v = localStorage.getItem(LS_MUTE_KEY);
      if (v === 'normal' || v === 'all') muteMode = v;
      chatTonesOn = localStorage.getItem(LS_SENDSND_KEY) !== '0';
      muteReactOn = localStorage.getItem(LS_MUTEREACT_KEY) === '1';
      muteMentionOn = localStorage.getItem(LS_MUTEMENT_KEY) === '1';
    } catch (e) {}
  }

  async function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return null;
    try {
      swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      await navigator.serviceWorker.ready;
      return swReg;
    } catch (e) {
      console.warn('SW register failed', e);
      return null;
    }
  }

  async function fetchPushToken() {
    if (!pushSupported() || !vapidConfigured()) return null;
    if (!swReg) await registerServiceWorker();
    if (!swReg) return null;
    if (!messaging) messaging = firebase.messaging();
    return messaging.getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: swReg });
  }

  async function saveTokenRecord(token) {
    pushToken = token;
    await db.ref('chat/push/' + token).set({
      uid: myUid,
      name: myName,
      mute: muteMode,
      muteReact: muteReactOn,
      muteMention: muteMentionOn,
      ts: firebase.database.ServerValue.TIMESTAMP
    });
  }

  async function enableNotifications() {
    if (!pushSupported() || !vapidConfigured()) { updateNotifUI(); return; }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        const token = await fetchPushToken();
        if (token) await saveTokenRecord(token);
      }
    } catch (e) {
      console.error('enable notifications error', e);
    }
    updateNotifUI();
  }

  function setMuteMode(mode) {
    if (mode !== 'none' && mode !== 'normal' && mode !== 'all') return;
    muteMode = mode;
    try { localStorage.setItem(LS_MUTE_KEY, mode); } catch (e) {}
    if (pushToken && db) {
      db.ref('chat/push/' + pushToken).update({ mute: mode }).catch(() => {});
    }
    updateNotifUI();
  }

  function clearShownNotifications() {
    if (!swReg) return;
    swReg.getNotifications().then(list => list.forEach(n => n.close())).catch(() => {});
  }

  function initNotifications() {
    updateNotifUI();
    registerServiceWorker().then(() => {
      clearShownNotifications();
      if (pushSupported() && vapidConfigured() && notifPermission() === 'granted') {
        return fetchPushToken().then(t => t && saveTokenRecord(t));
      }
    }).catch((e) => console.warn('push init error', e)).then(updateNotifUI);
  }

  // Ask the server to fan the message out as push notifications.
  async function notifyServer(key, attempt, emoji) {
    if (!key) return;
    const body = { key, uid: myUid };
    if (emoji) { body.type = 'reaction'; body.emoji = emoji; }
    let tok = '';
    try { tok = await firebase.auth().currentUser.getIdToken(); } catch (e) {}
    fetch(NOTIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok },
      body: JSON.stringify(body),
      keepalive: true
    }).then((r) => {
      if (!r.ok && r.status >= 500 && !attempt) throw new Error('retry');
    }).catch(() => {
      if (!attempt) setTimeout(() => notifyServer(key, 1, emoji), 3000);
    });
  }

  // ---------- In-app sounds (WebAudio, no files) ----------
  function getAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { audioCtx = new AC(); } catch (e) {} }
    }
    return audioCtx;
  }
  function unlockAudio() {
    const ctx = getAudioCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev =>
    document.addEventListener(ev, unlockAudio, { passive: true }));

  function tone(ctx, freq, start, dur, vol, type) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  function playSound(kind) {
    if (!chatTonesOn) return;
    if (kind === 'message' || kind === 'reply' || kind === 'mention') {
      if (muteMode === 'all') return;
      if (kind === 'message' && muteMode === 'normal') return;
    }
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.02;
    if (kind === 'send') {
      tone(ctx, 660, t, 0.09, 0.11);
      tone(ctx, 990, t + 0.06, 0.16, 0.09);
    } else if (kind === 'react') {
      tone(ctx, 1568, t, 0.10, 0.09);
      tone(ctx, 2093, t + 0.07, 0.12, 0.09);
      tone(ctx, 2637, t + 0.14, 0.24, 0.08, 'triangle');
    } else if (kind === 'mention') {
      tone(ctx, 1047, t, 0.12, 0.2);
      tone(ctx, 1319, t + 0.09, 0.12, 0.2);
      tone(ctx, 1568, t + 0.18, 0.12, 0.22);
      tone(ctx, 2093, t + 0.27, 0.34, 0.18, 'triangle');
    } else if (kind === 'reply') {
      tone(ctx, 784, t, 0.16, 0.22);
      tone(ctx, 988, t + 0.11, 0.16, 0.22);
      tone(ctx, 1319, t + 0.22, 0.38, 0.24);
      tone(ctx, 2637, t + 0.22, 0.30, 0.04, 'triangle');
    } else {
      tone(ctx, 880, t, 0.14, 0.15);
      tone(ctx, 1175, t + 0.09, 0.28, 0.15);
    }
  }

  // ---------- Liquid-glass composer: alive + follows the keyboard ----------
  const composerEl = document.querySelector('.composer');
  const glassEl = document.querySelector('.composer-glass');

  // wide capsule while typing / emoji open / has text; narrower floating capsule at rest
  function updateComposerExpanded() {
    composerEl.classList.toggle('expanded',
      document.activeElement === messageInput || emojiPanelOpen || !!messageInput.value.trim() || (window.FRFx && FRFx.isOpen()));
  }
  messageInput.addEventListener('focus', updateComposerExpanded);
  messageInput.addEventListener('focus', () => { if (isNearBottom()) pinnedToBottom = true; });
  messageInput.addEventListener('blur', () => setTimeout(updateComposerExpanded, 0));

  // touch light: a soft highlight follows the finger across the glass
  function moveGlow(e) {
    const r = glassEl.getBoundingClientRect();
    glassEl.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
    glassEl.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
  }
  glassEl.addEventListener('pointerdown', (e) => { moveGlow(e); glassEl.classList.add('touching'); });
  glassEl.addEventListener('pointermove', (e) => { if (glassEl.classList.contains('touching')) moveGlow(e); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
    glassEl.addEventListener(ev, () => glassEl.classList.remove('touching')));

  // When a phone keyboard overlays the page (visual viewport shrinks), resize the app to the
  // visible area so the capsule rides on top of the keyboard instead of hiding behind it.
  (function followKeyboard() {
    const vv = window.visualViewport, appEl = document.querySelector('.app');
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    let open = false, pending = null, waitT = null, dropT = null;
    const runPending = () => { clearTimeout(waitT); const f = pending; pending = null; if (!f) return; bottomDock.classList.add('instant'); f(); setTimeout(() => bottomDock.classList.remove('instant'), 100); };
    function dropPanels() { // the keyboard takes the panel's place in a single step
      clearTimeout(dropT);
      if (!emojiPanelOpen) return;
      bottomDock.classList.add('swap');
      closeEmojiPanel();
    }
    let onOpen = null, openT = null;
    const runOpen = () => { clearTimeout(openT); const f = onOpen; onOpen = null; if (f) f(); };
    window.FRKb = { // opening a panel waits for the keyboard to leave, so both never stack
      isOpen: () => open,
      whenOpen(fn) { onOpen = fn; clearTimeout(openT); openT = setTimeout(runOpen, 420); },
      whenClosed(fn) { pending = fn; messageInput.blur(); clearTimeout(waitT); waitT = setTimeout(runPending, 500); }
    };
    messageInput.addEventListener('focus', () => { pending = null; clearTimeout(dropT); dropT = setTimeout(dropPanels, coarse ? 450 : 0); });
    messageInput.addEventListener('blur', () => clearTimeout(dropT));
    if (!vv || !appEl) return;
    let baseH = Math.max(window.innerHeight, vv.height), baseW = window.innerWidth;
    const sync = () => {
      if (window.innerWidth !== baseW) { baseW = window.innerWidth; baseH = vv.height; }
      if (vv.height > baseH) baseH = vv.height;
      const was = open; open = vv.height < baseH - 120;
      const root = document.documentElement.style;
      if (open) root.setProperty('--app-h', vv.height + 'px'); else root.removeProperty('--app-h');
      appEl.style.top = vv.offsetTop ? vv.offsetTop + 'px' : '';
      if (!open && window.scrollY) window.scrollTo(0, 0);
      if (open && !was) { if (document.activeElement === messageInput) dropPanels(); runOpen(); }
      if (coarse && was && !open) { if (document.activeElement === messageInput) messageInput.blur(); runPending(); }
      syncDock(); // same frame as the size change
    };
    appEl.addEventListener('scroll', () => { appEl.scrollTop = 0; appEl.scrollLeft = 0; }); // the page frame never scrolls (header stays whole)
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    sync();
  })();

  // ---------- Quick reaction (double tap) ----------
  const QUICK_CHOICES = ['❤️', '😂', '😮', '😢', '🙏', '👍', '🔥', '🎉', '😍', '🥰', '👏', '💯'];
  let quickEmoji = '❤️';
  let lastTap = { key: null, t: 0 };

  function renderQuickGrid() {
    quickGrid.innerHTML = '';
    QUICK_CHOICES.forEach((em) => {
      const b = document.createElement('button');
      b.className = 'quick-opt' + (em === quickEmoji ? ' active' : '');
      b.textContent = em;
      b.addEventListener('click', () => {
        quickEmoji = em;
        try { localStorage.setItem(LS_QUICK_KEY, em); } catch (e) {}
        renderQuickGrid();
      });
      quickGrid.appendChild(b);
    });
  }

  function handleTap(e, key) {
    if (selectMode) { toggleSelect(key); return; }
    if (window.FRFx && FRFx.tap(e, key)) return;
    if (!e.target.closest('.msg-bubble') || e.target.closest('.reply-quote, .reaction-chip')) { lastTap = { key: null, t: 0 }; return; }
    const now = Date.now();
    if (lastTap.key === key && now - lastTap.t < 320) {
      lastTap = { key: null, t: 0 };
      toggleMyReaction(key, quickEmoji);
      if (navigator.vibrate) navigator.vibrate(14);
      let seen = false;
      try { seen = localStorage.getItem(LS_DBLHINT_KEY) === '1'; localStorage.setItem(LS_DBLHINT_KEY, '1'); } catch (er) {}
      if (!seen) showToast('تفاعلت بـ ' + quickEmoji + ' بنقرتين. تقدر تغيّر الإيموجي من الإعدادات.', 'تغيير', () => {
        updateNotifUI();
        FRAuth.openSettings('sound');
      });
    } else {
      lastTap = { key, t: now };
    }
  }

  function showToast(text, actionLabel, onAction, isErr, dur) {
    const old = document.querySelector('.app-toast');
    if (old) old.remove();
    if (navigator.vibrate) navigator.vibrate(isErr ? [30, 50, 30] : 14); // a tiny buzz so the message is noticed
    const t = document.createElement('div');
    t.className = 'app-toast' + (isErr ? ' err' : '');
    const span = document.createElement('span');
    span.textContent = text;
    t.appendChild(span);
    if (actionLabel) {
      const b = document.createElement('button');
      b.textContent = actionLabel;
      b.addEventListener('click', () => { t.remove(); if (onAction) onAction(); });
      t.appendChild(b);
    }
    $('floatStack').appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, dur || (isErr ? 4500 : 7000));
  }

  // ---------- Local-only deletion: hide chosen messages / clear the whole history on this device ----------
  let hiddenKeys = new Set();
  let clearedBefore = 0;
  let loadedCount = 0;

  function loadLocalPrefs() {
    try {
      const q = localStorage.getItem(LS_QUICK_KEY);
      if (q) quickEmoji = q;
      clearedBefore = Number(localStorage.getItem(LS_CLEAR_KEY)) || 0;
      hiddenKeys = new Set(JSON.parse(localStorage.getItem(LS_HIDDEN_KEY) || '[]'));
    } catch (e) {}
    renderQuickGrid();
  }
  function isHiddenLocal(key, data) {
    return hiddenKeys.has(key) || (clearedBefore > 0 && (data.timestamp || 0) <= clearedBefore);
  }
  function persistHidden() {
    try { localStorage.setItem(LS_HIDDEN_KEY, JSON.stringify([...hiddenKeys].slice(-3000))); } catch (e) {}
  }

  // every sheet / menu leaves with a short fade + slide (the DOM is removed or hidden only afterwards)
  function animateClose(backdrop, remove) {
    if (!backdrop || backdrop._closing) return;
    backdrop._closing = true; backdrop.classList.add('closing');
    setTimeout(() => { backdrop._closing = false; if (remove) backdrop.remove(); else { backdrop.style.display = 'none'; backdrop.classList.remove('closing'); } }, 300);
  }
  function vanishRow(row) { // the row closes smoothly (height + fade), compositor friendly
    row.style.maxHeight = row.offsetHeight + 'px';
    row.style.overflow = 'hidden';
    void row.offsetHeight;
    row.style.transition = 'max-height .26s cubic-bezier(.4,0,.2,1), opacity .2s ease, margin .26s ease';
    row.style.maxHeight = '0px';
    row.style.opacity = '0';
    row.style.margin = '0 4px';
    setTimeout(() => { row.remove(); scheduleRegroup(); }, 280);
  }

  function dropMessageLocally(key, fancy) {
    const entry = allMessagesByKey.get(key);
    if (!entry) return;
    if (fancy) { if (entry.data.fx && !entry.data.deleted && window.FRFx) FRFx.vanish(entry.el, entry.data.fx, () => vanishRow(entry.el)); else if (!(window.FRSkins && FRSkins.vanish(entry.el, () => vanishRow(entry.el)))) dustVanish(entry.el, () => vanishRow(entry.el)); } else vanishRow(entry.el);
    allMessagesByKey.delete(key);
  }

  function hideLocally(keys) {
    keys.forEach((k, i) => { hiddenKeys.add(k); setTimeout(() => dropMessageLocally(k, true), i * 40); });
    persistHidden();
  }

  function clearHistoryLocal() {
    let maxTs = clearedBefore;
    allMessagesByKey.forEach((e) => { if ((e.data.timestamp || 0) > maxTs) maxTs = e.data.timestamp; });
    clearedBefore = maxTs;
    try { localStorage.setItem(LS_CLEAR_KEY, String(clearedBefore)); } catch (e) {}
    const wr = messagesWrap.getBoundingClientRect(), vis = [];
    [...allMessagesByKey.keys()].forEach((k) => {
      const r = allMessagesByKey.get(k).el.getBoundingClientRect();
      if (r.bottom > wr.top && r.top < wr.bottom) vis.push(k); else dropMessageLocally(k);
    });
    vis.reverse().forEach((k, i) => setTimeout(() => dropMessageLocally(k, true), i * 45));
    unseenNewCount = 0;
    updateJumpBtn();
    setTimeout(() => { if (!allMessagesByKey.size) welcomeCard.style.display = ''; }, vis.length * 45 + 700);
  }

  function openActionSheet(title, desc, actions) {
    const backdrop = document.createElement('div');
    backdrop.className = 'sheet-backdrop';
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    const handle = document.createElement('div'); handle.className = 'sheet-handle';
    const h4 = document.createElement('h4'); h4.textContent = title;
    sheet.appendChild(handle); sheet.appendChild(h4);
    if (desc) { const p = document.createElement('div'); p.className = 'quick-hint'; p.textContent = desc; sheet.appendChild(p); }
    const close = () => FRNav.back('sheet');
    actions.concat([{ label: 'إلغاء', cancel: true }]).forEach((a) => {
      const b = document.createElement('button');
      b.className = 'sheet-btn' + (a.danger ? ' danger' : '') + (a.cancel ? ' cancel' : '');
      const bl = document.createElement('b'); bl.textContent = a.label; b.appendChild(bl);
      if (a.desc) { const sm = document.createElement('small'); sm.textContent = a.desc; b.appendChild(sm); }
      b.addEventListener('click', () => { close(); if (a.onClick) a.onClick(); });
      sheet.appendChild(b);
    });
    backdrop.appendChild(sheet);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    document.body.appendChild(backdrop);
    FRNav.push('sheet', () => animateClose(backdrop, true));
  }

  clearHistoryBtn.addEventListener('click', () => {
    closeNotifSheet();
    openActionSheet('مسح سجل المحادثة؟', 'ستُحذف كل الرسائل من جهازك فقط. لن يتأثر الآخرون، وتصلك الرسائل الجديدة كالمعتاد.', [
      { label: 'مسح السجل', danger: true, onClick: clearHistoryLocal }
    ]);
  });

  // ---------- Multi-select ----------
  let selectMode = false;
  const selected = new Set();

  function enterSelect(key) {
    selectMode = true;
    document.body.classList.add('selecting');
    selectBar.classList.add('show');
    selected.clear();
    toggleSelect(key);
  }
  function exitSelect() {
    selectMode = false;
    document.body.classList.remove('selecting');
    selectBar.classList.remove('show'); selectCopy.style.display = '';
    selected.forEach((k) => { const e = allMessagesByKey.get(k); if (e) e.el.classList.remove('selected'); });
    selected.clear();
  }
  function toggleSelect(key) {
    const e = allMessagesByKey.get(key);
    if (!e) return;
    if (selected.has(key)) { selected.delete(key); e.el.classList.remove('selected'); }
    else { selected.add(key); e.el.classList.add('selected'); }
    selectCount.textContent = selected.size ? 'تم تحديد ' + selected.size : '';
    selectCopy.style.display = selected.size && [...selected].every((k) => { const x = allMessagesByKey.get(k); return x && x.data.sticker; }) ? 'none' : ''; // nothing to copy from stickers
    if (!selected.size) exitSelect();
  }
  function copySelected() {
    const items = [...selected].map((k) => allMessagesByKey.get(k)).filter((e) => e && !e.data.deleted && !e.data.sticker);
    if (!items.length) { exitSelect(); return; }
    items.sort((x, y) => (Number(x.data.timestamp) || 0) - (Number(y.data.timestamp) || 0)); // original order
    let text;
    if (items.length === 1) text = items[0].data.text || '';
    else {
      const parts = []; let lastDay = '';
      items.forEach((e) => {
        const ts = Number(e.data.timestamp) || 0, day = new Date(ts).toDateString();
        if (day !== lastDay) { lastDay = day; parts.push('—— ' + dayLabel(ts) + ' ——'); }
        parts.push(FRAuth.nameOf(e.data.senderUid, e.data.senderName) + ' (' + formatTime(ts) + '):\n' + (e.data.text || ''));
      });
      text = parts.join('\n\n');
    }
    copyText(text, items.length);
    exitSelect();
  }
  selectCopy.addEventListener('click', copySelected);
  selectCancel.addEventListener('click', exitSelect);
  selectDelete.addEventListener('click', () => { const keys = [...selected]; if (keys.length) askDelete(keys, exitSelect); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && selectMode) exitSelect(); });

  function checkGlyphMenu() {
    const w = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    w.setAttribute('viewBox', '0 0 24 24'); w.setAttribute('width', '18'); w.setAttribute('height', '18');
    w.innerHTML = '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M8.3 12.2l2.5 2.5 4.9-5.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    return w;
  }

  // ---------- Presence: show as offline the moment the user leaves ----------
  function announcePresence() {
    if (!usersRef || !isConnected) return;
    const ref = usersRef.child(myUid);
    ref.onDisconnect().set(presenceOffline()).then(() => ref.set({ name: myName, online: true, lastSeen: firebase.database.ServerValue.TIMESTAMP }));
    typingRef.child(myUid).onDisconnect().remove();
  }
  function presenceOffline() { return { name: myName, online: false, lastSeen: firebase.database.ServerValue.TIMESTAMP }; }
  function withdrawPresence() {
    if (!usersRef) return;
    usersRef.child(myUid).set(presenceOffline());
    typingRef.child(myUid).remove();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') withdrawPresence(); else announcePresence();
  });
  window.addEventListener('pagehide', withdrawPresence);
  window.addEventListener('pageshow', () => { if (document.visibilityState === 'visible') announcePresence(); });

  // ---------- Reaction effects: sound (reactor + message owner) + burst animation ----------
  const reactSeen = new Map();
  function detectNewReactions(key, reactions, entry) {
    const now = new Set();
    Object.keys(reactions || {}).forEach(em =>
      Object.keys(reactions[em] || {}).forEach(uid => now.add(em + '|' + uid)));
    const prev = reactSeen.get(key);
    reactSeen.set(key, now);
    if (!prev || entry.data.deleted || reactQuiet) return; // first snapshot = baseline, no effects
    now.forEach((id) => {
      if (prev.has(id)) return;
      const i = id.lastIndexOf('|');
      const emoji = id.slice(0, i), uid = id.slice(i + 1);
      if (document.visibilityState !== 'visible') return;
      burstReaction(entry, emoji);
      const byMe = uid === myUid;
      const myMessage = entry.data.senderUid === myUid;
      if (byMe || (myMessage && muteMode === 'none' && !muteReactOn)) playSound('react');
    });
  }

  function burstReaction(entry, emoji) {
    const bubble = entry.el.querySelector('.msg-bubble');
    if (!bubble) return;
    const wrap = document.createElement('div');
    wrap.className = 'react-burst';
    for (let i = 0; i < 7; i++) {
      const s = document.createElement('span');
      s.textContent = emoji;
      s.style.setProperty('--dx', ((Math.random() - 0.5) * 100) + 'px');
      s.style.setProperty('--dy', (-(45 + Math.random() * 70)) + 'px');
      s.style.setProperty('--rot', ((Math.random() - 0.5) * 60) + 'deg');
      s.style.fontSize = (15 + Math.random() * 11) + 'px';
      s.style.animationDelay = (i * 45) + 'ms';
      wrap.appendChild(s);
    }
    bubble.appendChild(wrap);
    setTimeout(() => wrap.remove(), 1500);
    requestAnimationFrame(() => {
      const chip = [...entry.el.querySelectorAll('.reaction-chip')].find(c => c.firstChild && c.firstChild.textContent === emoji);
      if (chip) chip.classList.add('pop');
    });
  }

  function isReplyToMe(data) {
    if (!data || !data.replyTo || !data.replyTo.key) return Promise.resolve(false);
    const entry = allMessagesByKey.get(data.replyTo.key);
    if (entry) return Promise.resolve(entry.data.senderUid === myUid);
    return Store.get(data.replyTo.key).then((m) => !!m && m.senderUid === myUid).catch(() => false);
  }

  function handleIncomingForSound(data) {
    if (!data || data.deleted) return;
    if (document.visibilityState !== 'visible') return; // hidden: the push notification handles it
    const men = !muteMentionOn && mentionsMe(data.text);
    isReplyToMe(data).then(r => playSound(r ? 'reply' : men ? 'mention' : 'message'));
  }

  document.addEventListener('pointerdown', (e) => {
    if (emojiPanelOpen && !e.target.closest('.emoji-panel') && !e.target.closest('.composer')) closeEmojiPanel();
  }, true);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') clearShownNotifications();
  });
  window.addEventListener('focus', clearShownNotifications);

  // ---------- Notification settings UI ----------
  function updateNotifUI() {
    const supported = pushSupported();
    const configured = vapidConfigured();
    const perm = notifPermission();
    const iosInstall = needsIOSInstall();

    let status = '';
    let canEnable = false;
    if (iosInstall) {
      status = 'لاستقبال الإشعارات على الآيفون: اضغط زر المشاركة ثم "إضافة إلى الشاشة الرئيسية"، وافتح الموقع من الأيقونة الجديدة.';
    } else if (!supported) {
      status = 'هذا المتصفح لا يدعم الإشعارات. جرّب Chrome أو Safari (بعد إضافته للشاشة الرئيسية).';
    } else if (!configured) {
      status = 'الإشعارات غير مهيأة بعد (مفتاح VAPID غير مضاف في app.js).';
    } else if (perm === 'granted') {
      status = pushToken ? 'الإشعارات مفعّلة على هذا الجهاز.' : 'جارٍ تفعيل الإشعارات...';
    } else if (perm === 'denied') {
      status = 'الإشعارات محظورة. فعّلها من إعدادات المتصفح أو الموقع ثم أعد فتح الصفحة.';
    } else {
      status = 'فعّل الإشعارات لتصلك الرسائل حتى لو كان الموقع أو المتصفح مغلقًا.';
      canEnable = true;
    }
    notifStatus.textContent = status;
    notifEnableBtn.style.display = canEnable ? 'block' : 'none';

    [...notifOptions.children].forEach(b => b.classList.toggle('active', b.dataset.mode === muteMode));
    notifBtn.classList.toggle('muted', muteMode === 'all');
    notifDot.style.display = canEnable ? 'block' : 'none';

    if (!notifBannerHidden && (canEnable || iosInstall)) {
      notifBannerText.textContent = canEnable
        ? 'فعّل الإشعارات لتصلك الرسائل حتى والموقع مغلق'
        : 'أضف الموقع إلى الشاشة الرئيسية لتفعيل الإشعارات';
      notifBannerBtn.style.display = canEnable ? 'block' : 'none';
      notifBanner.style.display = 'flex';
    } else {
      notifBanner.style.display = 'none';
    }
    chatTonesToggle.classList.toggle('on', chatTonesOn);
    muteReactToggle.classList.toggle('on', muteReactOn);
    muteMentionToggle.classList.toggle('on', muteMentionOn);
    updateInstallUI();
  }

  notifBtn.addEventListener('click', () => { updateNotifUI(); FRAuth.openSettings('notif'); });
  function openNotifSheet() {
    if (notifSheetBackdrop.style.display === 'flex') return;
    notifSheetBackdrop.style.display = 'flex';
    FRNav.push('chatmenu', () => animateClose(notifSheetBackdrop));
  }
  function closeNotifSheet() { if (notifSheetBackdrop.style.display === 'flex') FRNav.back('chatmenu'); }
  $('chatMenuBtn').addEventListener('click', openNotifSheet);
  notifSheetBackdrop.addEventListener('click', (e) => {
    if (e.target === notifSheetBackdrop) closeNotifSheet();
  });
  notifOptions.addEventListener('click', (e) => {
    const btn = e.target.closest('.notif-opt');
    if (btn) setMuteMode(btn.dataset.mode);
  });
  notifEnableBtn.addEventListener('click', enableNotifications);
  const notifTestBtn = $('notifTestBtn'), notifTestOut = $('notifTestOut');
  const errTxt = (e) => String((e && (e.message || e.code)) || e || '').slice(0, 120);
  if (notifTestBtn) notifTestBtn.addEventListener('click', async () => {
    const label = notifTestBtn.textContent;
    let run = null;
    const add = (r) => { // each finished step appears with a soft animation above the "running" line
      if (!notifTestOut) return;
      const d = document.createElement('div'); d.className = 'nt-row ' + (r[0] ? 'ok' : 'bad'); d.textContent = (r[0] ? '✓ ' : '✗ ') + r[1];
      notifTestOut.insertBefore(d, run);
    };
    notifTestBtn.disabled = true; notifTestBtn.classList.add('busy'); notifTestBtn.textContent = 'جارٍ الفحص...';
    if (notifTestOut) {
      notifTestOut.style.display = 'block'; notifTestOut.textContent = '';
      run = document.createElement('div'); run.className = 'nt-row run'; run.textContent = 'الاختبار قيد التنفيذ'; notifTestOut.appendChild(run);
    }
    await new Promise((r) => setTimeout(r, 450)); // let the user see that something is happening
    const perm = notifPermission();
    add([perm === 'granted', 'الإذن: ' + (perm === 'granted' ? 'مفعّل' : perm === 'denied' ? 'محظور من إعدادات المتصفح' : 'لم يُطلب بعد')]);
    try {
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 6000))]);
      add([!!(reg && reg.active), 'الخدمة الخلفية: ' + (reg && reg.active ? 'تعمل' : 'غير جاهزة')]);
      if (perm === 'granted' && reg) {
        let tok = pushToken;
        try { if (!tok) tok = await fetchPushToken(); } catch (e) { add([false, 'تعذر إنشاء رمز الجهاز: ' + errTxt(e)]); }
        if (tok) {
          try { await tmo(saveTokenRecord(tok), 8000); add([true, 'رمز الجهاز مسجّل في الخادم']); }
          catch (e) { add([false, 'تعذر تسجيل رمز الجهاز: ' + errTxt(e)]); }
        }
        try {
          await reg.showNotification(SITE_NAME, { body: 'هذا اختبار لشكل الإشعار', icon: '/icons/notif-message.png', badge: '/icons/badge-message.png', tag: 'test', dir: 'rtl', lang: 'ar', vibrate: [120, 60, 120] });
          add([true, 'تم عرض إشعار تجريبي بالتصميم الحقيقي']);
        } catch (e) { add([false, 'تعذر عرض الإشعار: ' + errTxt(e)]); }
      }
    } catch (e) { add([false, 'خطأ: ' + errTxt(e)]); }
    if (run) run.remove();
    notifTestBtn.classList.remove('busy'); notifTestBtn.textContent = label; notifTestBtn.disabled = false;
  });
  muteReactToggle.addEventListener('click', () => {
    muteReactOn = !muteReactOn;
    try { localStorage.setItem(LS_MUTEREACT_KEY, muteReactOn ? '1' : '0'); } catch (e) {}
    if (pushToken && db) db.ref('chat/push/' + pushToken).update({ muteReact: muteReactOn }).catch(() => {});
    updateNotifUI();
  });
  muteMentionToggle.addEventListener('click', () => {
    muteMentionOn = !muteMentionOn;
    try { localStorage.setItem(LS_MUTEMENT_KEY, muteMentionOn ? '1' : '0'); } catch (e) {}
    if (pushToken && db) db.ref('chat/push/' + pushToken).update({ muteMention: muteMentionOn }).catch(() => {});
    updateNotifUI();
  });
  chatTonesToggle.addEventListener('click', () => {
    chatTonesOn = !chatTonesOn;
    try { localStorage.setItem(LS_SENDSND_KEY, chatTonesOn ? '1' : '0'); } catch (e) {}
    updateNotifUI();
    if (chatTonesOn) playSound('send');
  });

  // ---------- Install prompt (our own, dismissible) ----------
  function installDismissed() { return installBannerHidden; }
  function updateInstallUI() {
    const can = !!deferredInstall && !isStandalone();
    installSheetBtn.style.display = can ? 'block' : 'none';
    installBanner.style.display = (can && !installDismissed()) ? 'flex' : 'none';
  }
  function promptInstall() {
    if (!deferredInstall) return;
    const ev = deferredInstall;
    deferredInstall = null;
    ev.prompt();
    if (ev.userChoice) ev.userChoice.then(updateInstallUI, updateInstallUI);
    updateInstallUI();
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // stop Chrome's automatic prompt on every load
    deferredInstall = e;
    updateInstallUI();
  });
  window.addEventListener('appinstalled', () => { deferredInstall = null; updateInstallUI(); });
  installBtn.addEventListener('click', promptInstall);
  installSheetBtn.addEventListener('click', () => { closeNotifSheet(); promptInstall(); });
  installClose.addEventListener('click', () => {
    installBannerHidden = true;
    installBanner.style.display = 'none';
  });
  notifBannerBtn.addEventListener('click', enableNotifications);
  notifBannerClose.addEventListener('click', () => {
    notifBannerHidden = true;
    notifBanner.style.display = 'none';
  });

  // ========================================================
  // Message grouping (name + avatar only on the first message of a run),
  // avatar -> floating profile card, sign-out cleanup
  // ========================================================
  let regroupQueued = false;
  function scheduleRegroup() {
    if (regroupQueued) return;
    regroupQueued = true;
    requestAnimationFrame(() => { regroupQueued = false; regroup(); });
  }
  function makeDateSep() { const s = document.createElement('div'); s.className = 'date-sep'; s.appendChild(document.createElement('span')); return s; }
  function regroup() { withAnchor(regroupNow); }
  function regroupNow() {
    let prev = null, lastDay = '';
    const kids = [...messagesList.children], keep = new Set();
    for (const el of kids) {
      if (el.classList.contains('date-sep')) continue;
      if (!el.classList.contains('msg-row')) { prev = null; continue; }
      if (el.style.maxHeight === '0px') continue;
      const a = Number(el.dataset.ts) || 0, day = new Date(a).toDateString();
      if (day !== lastDay) { // date divider before the first message of each day
        lastDay = day;
        let s = el.previousElementSibling;
        if (!(s && s.classList.contains('date-sep'))) { s = makeDateSep(); messagesList.insertBefore(s, el); }
        const lbl = dayLabel(a);
        if (s.firstChild.textContent !== lbl) s.firstChild.textContent = lbl;
        keep.add(s);
      }
      const cont = !!prev && prev.dataset.uid === el.dataset.uid &&
        Math.abs(a - (Number(prev.dataset.ts) || 0)) < 300000 &&
        new Date(a).toDateString() === new Date(Number(prev.dataset.ts) || 0).toDateString();
      el.classList.toggle('cont', cont);
      prev = el;
    }
    kids.forEach((el) => { if (el.classList.contains('date-sep') && !keep.has(el)) el.remove(); });
  }
  messagesList.addEventListener('click', (e) => {
    const mn = e.target.closest('.mention');
    if (mn) { e.stopPropagation(); FRAuth.openCard(mn.dataset.uid, mn, mn.dataset.name); return; }
    const a = e.target.closest('.msg-avatar');
    if (a) { e.stopPropagation(); FRAuth.openCard(a.dataset.uid, a, a.dataset.name); return; }
    const pb = e.target.closest('.msg-row.pending .msg-bubble');
    if (pb && !selectMode) { openPendingSheet(pb.closest('.msg-row').dataset.key); return; }
    const d = e.target.closest('.msg-bubble.deleted');
    const row = d && d.closest('.msg-row');
    if (row && row._lp) { row._lp = false; return; }
    if (row && !selectMode && row.dataset.key) {
      openActionSheet('الرسالة المحذوفة', '', [{ label: 'حذف عندي فقط', desc: 'إزالة هذه الرسالة من جهازك', danger: true, onClick: () => hideLocally([row.dataset.key]) }]);
    }
  });

  const EDIT_ERR = 'لا يمكن تعديل رسالة مرّ عليها أكثر من نصف ساعة';
  function canEdit(key) { const e = allMessagesByKey.get(key); return !!e && Date.now() - (Number(e.data.timestamp) || 0) <= 1800000; }

  function askDelete(keys, after) {
    const allMine = keys.every((k) => { const e = allMessagesByKey.get(k); return e && e.data.senderUid === myUid && !e.data.deleted; });
    const done = () => { if (after) after(); };
    const actions = [{ label: 'حذف عندي فقط', desc: 'تُحذف من جهازك ولا تتأثر المحادثة عند الآخرين', onClick: () => { hideLocally(keys); done(); } }];
    if (allMine) actions.push({ label: 'حذف للجميع', desc: 'تظهر "تم حذف هذه الرسالة" عند الجميع', danger: true, onClick: () => { keys.forEach(deleteOwnMessage); done(); } });
    openActionSheet('حذف ' + keys.length + (keys.length === 1 ? ' رسالة' : ' رسائل'), '', actions);
  }

  // Telegram-style "vaporize": a fast wave dissolves the bubble into fine dust that drifts up and away, then the row closes.
  // Dust colours come from the active theme (--dust-mine / --dust-theirs). Total ~0.6s.
  function dustVanish(row, done) {
    const bubble = row.querySelector('.msg-bubble');
    const br = bubble && bubble.getBoundingClientRect();
    if (!bubble || !br.width || !br.height) { done(); return; }
    const mine = row.classList.contains('mine'), dv = getComputedStyle(document.documentElement).getPropertyValue(mine ? '--dust-mine' : '--dust-theirs').trim();
    const pal = dv ? dv.split('|') : (mine ? ['138,79,192', '107,63,168', '79,47,133', '170,120,225', '243,238,252'] : ['48,25,79', '29,18,48', '80,50,130', '155,89,182', '243,238,252']);
    const M = 44, dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.ceil(br.width + M * 2), H = Math.ceil(br.height + M * 2);
    const cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr;
    cv.style.cssText = 'position:fixed;pointer-events:none;z-index:60;left:' + (br.left - M) + 'px;top:' + (br.top - M) + 'px;width:' + W + 'px;height:' + H + 'px';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const bw = br.width, bh = br.height, SW = 210, LIFE = 430, n = Math.max(80, Math.min(240, Math.round(bw * bh / 60))), P = [];
    for (let i = 0; i < n; i++) {
      const f = Math.random(); // position along the wave (left -> right)
      P.push({ x: M + f * bw, y: M + Math.random() * bh, c: pal[(Math.random() * pal.length) | 0], s: 1 + Math.random() * 1.7, dx: 6 + Math.random() * 36, dy: -(4 + Math.random() * 30) + (Math.random() - .5) * 10, d: f * SW * .9 + Math.random() * 35 });
    }
    row.querySelectorAll('.msg-sender,.reactions-row,.msg-avatar,.reply-swipe-icon').forEach((e) => { e.style.transition = 'opacity .16s ease'; e.style.opacity = '0'; });
    const t0 = performance.now(); let closed = false;
    (function frame(now) {
      const el = Math.max(0, now - t0), edge = el / (SW * .9) * 118 - 14;
      const m = 'linear-gradient(90deg, transparent ' + edge + '%, #000 ' + (edge + 14) + '%)';
      bubble.style.webkitMaskImage = m; bubble.style.maskImage = m;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < P.length; i++) {
        const q = P[i], t = (el - q.d) / LIFE; if (t <= 0 || t >= 1) continue;
        const e = 1 - (1 - t) * (1 - t);
        ctx.globalAlpha = (1 - t * t) * .9; ctx.fillStyle = 'rgb(' + q.c + ')';
        ctx.fillRect(q.x + q.dx * e, q.y + q.dy * e, q.s, q.s);
      }
      if (!closed && el >= SW) { closed = true; bubble.style.opacity = '0'; done(); } // the row closes while the last dust is still flying
      if (el < SW + LIFE + 40) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  // ---------- back button: close soft overlays first, otherwise ask before leaving ----------
  // Only non-stacked states live here (selection mode). Every real window/menu is an FRNav layer.
  function closeTopSoft() {
    if (mentionOpen) { hideMentions(); return true; }
    if (selectMode) { exitSelect(); return true; }
    return false;
  }
  let exitArmed = false, exitTimer = null;
  function onRootBack() {
    if (closeTopSoft()) return;
    if (exitArmed) { clearTimeout(exitTimer); exitArmed = false; FRNav.exit(); return; }
    exitArmed = true;
    showToast('حاول مرة أخرى للخروج', null, null, false, 2200);
    exitTimer = setTimeout(() => { exitArmed = false; }, 2200);
  }

  // ---------- drafts: the composer text survives leaving / reloading the site ----------
  const LS_DRAFT_KEY = 'otaku_draft_v1_';
  let draftTimer = null;
  function saveDraft() {
    if (editingKey || !myUid) return;
    try { const v = messageInput.value; if (v.trim()) localStorage.setItem(LS_DRAFT_KEY + myUid, v); else localStorage.removeItem(LS_DRAFT_KEY + myUid); } catch (e) {}
  }
  function scheduleDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 250); }
  function restoreDraft() {
    try { const v = localStorage.getItem(LS_DRAFT_KEY + myUid); if (v && !messageInput.value) { messageInput.value = v; autoGrow(); } } catch (e) {}
  }
  window.addEventListener('pagehide', saveDraft);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveDraft(); });

  // ---------- fast scrollbar: appears while scrolling, draggable, fades out when idle ----------
  (function fastScroll() {
    const fs = $('fastScroll'), thumb = $('fsThumb'), tip = $('fsTip');
    if (!fs) return;
    let hideT = null, drag = false, raf = 0, grab = 0;
    const metrics = () => {
      const ch = messagesWrap.clientHeight, sh = messagesWrap.scrollHeight, trackH = fs.clientHeight;
      return { ch, sh, trackH, th: Math.max(46, Math.min(trackH, trackH * ch / Math.max(sh, 1))), max: Math.max(1, sh - ch) };
    };
    const place = () => {
      raf = 0;
      const m = metrics(), r = Math.min(1, Math.max(0, messagesWrap.scrollTop / m.max));
      thumb.style.height = m.th + 'px';
      thumb.style.transform = 'translateY(' + (r * (m.trackH - m.th)) + 'px)';
    };
    const armHide = () => { clearTimeout(hideT); hideT = setTimeout(() => { if (!drag) fs.classList.remove('show'); }, 1300); };
    const show = () => { const m = metrics(); if (m.sh < m.ch * 1.6) return; fs.classList.add('show'); armHide(); };
    const updateTip = () => {
      const top = messagesWrap.getBoundingClientRect().top + 24;
      for (const el of messagesList.children) {
        if (el.classList.contains('msg-row') && el.getBoundingClientRect().bottom > top) { tip.textContent = dayLabel(Number(el.dataset.ts) || Date.now()); return; }
      }
    };
    messagesWrap.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(place); show(); }, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(place); }).observe(messagesWrap);
    thumb.addEventListener('pointerdown', (e) => {
      drag = true; cancelSmooth(); grab = e.clientY - thumb.getBoundingClientRect().top;
      try { thumb.setPointerCapture(e.pointerId); } catch (er) {}
      fs.classList.add('drag', 'show'); clearTimeout(hideT); updateTip(); e.preventDefault();
    });
    thumb.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const m = metrics(), r = fs.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientY - r.top - grab) / Math.max(1, m.trackH - m.th)));
      messagesWrap.scrollTop = ratio * m.max;
      updateTip();
    });
    const end = () => { if (!drag) return; drag = false; fs.classList.remove('drag'); armHide(); };
    thumb.addEventListener('pointerup', end); thumb.addEventListener('pointercancel', end);
    place();
  })();

  // ---------- date picker: jump to the first message of an exact day (opened by tapping the floating date) ----------
  async function goToDay(ds) {
    const de = ds + 864e5; showToast('جارٍ البحث عن رسائل ذلك اليوم...', null, null, false, 1500);
    let oldest = await Store.oldest(), guard = 0;
    while (!historyComplete && oldest && oldest.timestamp > ds && guard++ < 80 && isConnected) { const page = await fetchOlderPage(); if (!page.length) break; oldest = await Store.oldest(); }
    const list = await Store.after(ds - 1, '', 60);
    const m = list.find((x) => (Number(x.timestamp) || 0) >= ds && (Number(x.timestamp) || 0) < de && !isHiddenLocal(x.k, x));
    if (!m) { showToast('لا توجد رسائل في هذا اليوم', null, null, true, 2600); return; }
    pinnedToBottom = false; kbHold = 0;
    await jumpToMessage(m.k);
  }
  async function openDatePicker(initTs) {
    if (document.querySelector('.dp-sheet')) return;
    const sd = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const oldest = await Store.oldest(), today = sd(Date.now());
    const minDay = oldest ? sd(oldest.timestamp) - (historyComplete ? 0 : 400 * 864e5) : today;
    const sel = sd(initTs || Date.now()); let view = new Date(sel); view = new Date(view.getFullYear(), view.getMonth(), 1);
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const backdrop = el('div', 'sheet-backdrop'), sheet = el('div', 'sheet dp-sheet'), head = el('div', 'dp-head'), title = el('div', 'dp-title');
    const nav = (d) => { const b = el('button', 'dp-nav'); b.type = 'button'; b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="' + d + '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'; return b; };
    const prev = nav('M9 6l6 6-6 6'), next = nav('M15 6l-6 6 6 6');   // RTL: the right arrow goes back in time
    head.appendChild(prev); head.appendChild(title); head.appendChild(next);
    const wd = el('div', 'dp-wd'); ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].forEach((d) => wd.appendChild(el('span', '', d)));
    const grid = el('div', 'dp-grid'), foot = el('div', 'dp-foot'), tb = el('button', 'dp-today', 'اليوم'); tb.type = 'button'; foot.appendChild(tb);
    const handle = el('div', 'sheet-handle'); sheet.appendChild(handle); [head, wd, grid, foot].forEach((n) => sheet.appendChild(n)); backdrop.appendChild(sheet);
    const go = (ts) => { FRNav.back('sheet'); setTimeout(() => goToDay(ts), 320); };
    const draw = () => {
      const y = view.getFullYear(), mo = view.getMonth();
      title.textContent = view.toLocaleDateString('ar-u-nu-latn', { month: 'long', year: 'numeric' }); grid.textContent = '';
      for (let i = (new Date(y, mo, 1).getDay() + 1) % 7; i > 0; i--) grid.appendChild(el('span'));
      for (let d = 1, n = new Date(y, mo + 1, 0).getDate(); d <= n; d++) {
        const ts = new Date(y, mo, d).getTime(), b = el('button', 'dp-d' + (ts === today ? ' today' : '') + (ts === sel ? ' sel' : ''), String(d)); b.type = 'button';
        if (ts > today || ts < minDay) b.disabled = true; else b.addEventListener('click', () => go(ts));
        grid.appendChild(b);
      }
      prev.disabled = new Date(y, mo, 0).getTime() < minDay; next.disabled = new Date(y, mo + 1, 1).getTime() > today;
    };
    prev.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); draw(); });
    next.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); draw(); });
    tb.addEventListener('click', () => go(today));
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) FRNav.back('sheet'); });
    draw(); document.body.appendChild(backdrop); FRNav.push('sheet', () => animateClose(backdrop, true));
  }

  // ---------- floating date: shows the day of the top message while scrolling (like WhatsApp / Telegram) ----------
  (function floatingDate() {
    const pill = document.createElement('div'), lbl = document.createElement('span');
    pill.className = 'float-date'; pill.appendChild(lbl); document.querySelector('.app').appendChild(pill);
    pill.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(hideT); openDatePicker(pill._ts); });
    let hideT = null, raf = 0, last = '', userT = 0;
    const mark = () => { userT = Date.now(); };
    const cur = () => {
      raf = 0;
      const top = messagesWrap.getBoundingClientRect().top + 14, kids = messagesList.children;
      let lo = 0, hi = kids.length - 1, ans = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (kids[mid].getBoundingClientRect().bottom > top) { ans = mid; hi = mid - 1; } else lo = mid + 1; }
      let el = ans < 0 ? null : kids[ans];
      while (el && !el.classList.contains('msg-row')) el = el.nextElementSibling;
      if (!el) return;
      const text = dayLabel(Number(el.dataset.ts) || Date.now());
      if (text !== last) { last = text; lbl.textContent = text; pill.classList.remove('tick'); void pill.offsetWidth; pill.classList.add('tick'); }
      pill._ts = Number(el.dataset.ts) || Date.now(); pill.classList.add('show'); clearTimeout(hideT); hideT = setTimeout(() => pill.classList.remove('show'), 2600);
    };
    [messagesWrap, $('fastScroll')].forEach((n) => n && ['touchstart', 'touchmove', 'touchend', 'wheel', 'pointerdown'].forEach((ev) => n.addEventListener(ev, mark, { passive: true })));
    messagesWrap.addEventListener('scroll', () => { if (Date.now() - userT < 3000 && !raf) raf = requestAnimationFrame(cur); }, { passive: true });
  })();

  // ---------- chat search (Telegram / WhatsApp style): results list + prev / next + highlighted matches ----------
  (function chatSearch() {
    const openBtn = $('searchChatBtn'); if (!openBtn) return;
    const DIA = /[\u064B-\u065F\u0670\u0640]/;
    const nch = (c) => { // same letter-folding as the mention search: diacritics dropped, alef / yaa / taa marbuta variants unified
      if (DIA.test(c)) return '';
      const l = c.toLowerCase();
      if (l.length === 1) { if ('أإآٱ'.indexOf(l) >= 0) return 'ا'; if (l === 'ى' || l === 'ئ') return 'ي'; if (l === 'ة') return 'ه'; if (l === 'ؤ') return 'و'; }
      return l;
    };
    function nmap(text) { // normalized text + the original offsets of every normalized char (so matches can be marked in the real text)
      let s = '', idx = [], end = [], pos = 0;
      for (const cp of text) { const n = nch(cp); for (let j = 0; j < n.length; j++) { s += n[j]; idx.push(pos); end.push(pos + cp.length); } pos += cp.length; }
      return { s, idx, end };
    }
    const nstr = (t) => nmap(t).s;
    function ranges(text, terms) {
      const m = nmap(text), out = [];
      terms.forEach((t) => { let i = 0; while (t && (i = m.s.indexOf(t, i)) >= 0) { out.push([m.idx[i], m.end[i + t.length - 1]]); i += t.length; } });
      out.sort((a, b) => a[0] - b[0]);
      const merged = [];
      out.forEach((r) => { const l = merged[merged.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else merged.push(r.slice()); });
      return merged;
    }
    const I = {
      x: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
      s: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
      u: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 14l6-6 6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
      d: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 10l6 6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
    };
    const ui = document.createElement('div'); ui.className = 'srch';
    ui.innerHTML = '<div class="srch-bar"><button class="srch-x" aria-label="إغلاق">' + I.x + '</button>'
      + '<div class="srch-field">' + I.s + '<input type="text" enterkeyhint="search" placeholder="بحث في المحادثة" autocomplete="off" autocapitalize="none" maxlength="80"><button class="srch-clr" aria-label="مسح" style="display:none">' + I.x + '</button></div>'
      + '<div class="srch-nav"><span class="srch-cnt"></span><button class="srch-up" aria-label="الأقدم">' + I.u + '</button><button class="srch-dn" aria-label="الأحدث">' + I.d + '</button></div></div>'
      + '<div class="srch-res"><div class="srch-sum"></div><div class="srch-list"></div></div>';
    document.querySelector('.app').appendChild(ui);
    const q1 = (s) => ui.querySelector(s);
    const input = q1('input'), cnt = q1('.srch-cnt'), up = q1('.srch-up'), dn = q1('.srch-dn'), clr = q1('.srch-clr'), sum = q1('.srch-sum'), list = q1('.srch-list');
    let isOpen = false, corpus = null, loading = null, terms = [], results = [], cur = -1, mode = 'list', marks = [], tok = 0, gTok = 0, shown = 0, dT = null;

    async function loadCorpus() { // every message saved on this device (older pages are read from IndexedDB in chunks)
      const map = new Map();
      const add = (m) => {
        if (!m || m.deleted || m.pending || m.sticker || !m.text || String(m.text).indexOf('FRTHEME1:') === 0 || isHiddenLocal(m.k, m)) return;
        const tx = window.FRFx ? FRFx.search(m) : String(m.text); map.set(m.k, { k: m.k, ts: Number(m.timestamp) || 0, uid: m.senderUid, name: m.senderName, text: tx, s: nstr(tx) });
      };
      let page = await Store.recent(500);
      while (page.length && map.size < 80000) {
        page.forEach(add);
        const last = page[page.length - 1];
        page = await Store.before(last.timestamp, last.k, 500);
        await new Promise((r) => setTimeout(r));
      }
      allMessagesByKey.forEach((e, k) => add(Object.assign({ k }, e.data)));
      return Array.from(map.values()).sort((a, b) => (b.ts - a.ts) || (a.k < b.k ? 1 : -1)); // newest first
    }

    function setMode(m) { mode = m; ui.classList.toggle('list', m === 'list'); updateNav(); }
    function updateNav() {
      const n = results.length;
      cnt.textContent = !terms.length ? '' : (mode === 'nav' && cur >= 0) ? (cur + 1) + ' / ' + n : (n ? String(n) : '');
      up.disabled = !n || (mode === 'nav' && cur >= n - 1);
      dn.disabled = !n || (mode === 'nav' && cur <= 0);
      clr.style.display = input.value ? '' : 'none';
    }
    const note = (text, cls) => { const d = document.createElement('div'); d.className = 'srch-empty' + (cls ? ' ' + cls : ''); d.textContent = text; return d; };
    function snippet(r) {
      const rg = ranges(r.text, terms), box = document.createElement('div'); box.className = 'srch-snip';
      const first = rg[0] ? rg[0][0] : 0, from = Math.max(0, first - 36), to = Math.min(r.text.length, from + 120), tn = (t) => document.createTextNode(t.replace(/\s+/g, ' '));
      let p = from; if (from > 0) box.appendChild(tn('… '));
      rg.forEach((x) => {
        if (x[1] <= from || x[0] >= to) return;
        const a = Math.max(x[0], from), b = Math.min(x[1], to);
        if (a > p) box.appendChild(tn(r.text.slice(p, a)));
        const m = document.createElement('mark'); m.className = 'srch-hit'; m.textContent = r.text.slice(a, b); box.appendChild(m); p = b;
      });
      if (p < to) box.appendChild(tn(r.text.slice(p, to)));
      if (to < r.text.length) box.appendChild(tn(' …'));
      return box;
    }
    function item(i) {
      const r = results[i], name = FRAuth.nameOf(r.uid, r.name), row = document.createElement('div');
      row.className = 'srch-item'; row.style.animationDelay = ((i % 40) * 16) + 'ms';
      const col = document.createElement('div'); col.className = 'srch-col';
      const top = document.createElement('div'); top.className = 'srch-top';
      const nm = document.createElement('span'); nm.className = 'srch-nm'; nm.textContent = name;
      const tm = document.createElement('span'); tm.className = 'srch-tm'; tm.textContent = dayLabel(r.ts) + ' • ' + formatTime(r.ts);
      top.appendChild(nm); top.appendChild(tm); col.appendChild(top); col.appendChild(snippet(r));
      row.appendChild(FRAuth.mkAvatar(r.uid, name, 'sm')); row.appendChild(col);
      row.addEventListener('click', () => go(i));
      return row;
    }
    function more() { const end = Math.min(results.length, shown + 40); for (let i = shown; i < end; i++) list.appendChild(item(i)); shown = end; }
    list.addEventListener('scroll', () => { if (shown < results.length && list.scrollHeight - list.scrollTop - list.clientHeight < 320) more(); }, { passive: true });
    function renderList() {
      list.textContent = ''; shown = 0; list.scrollTop = 0; sum.textContent = '';
      if (!terms.length) list.appendChild(note('اكتب كلمة أو جملة للبحث في رسائل المحادثة المحفوظة على جهازك'));
      else if (!results.length) list.appendChild(note('لا توجد نتائج مطابقة'));
      else { sum.textContent = results.length + ' نتيجة'; more(); }
      updateNav();
    }
    async function run() {
      const my = ++tok, q = input.value.trim();
      terms = q.split(/\s+/).map(nstr).filter(Boolean);
      if (!terms.length) { results = []; cur = -1; setMode('list'); renderList(); return; }
      if (!corpus) { list.textContent = ''; list.appendChild(note('جارٍ تجهيز البحث...', 'run')); await loading; if (my !== tok || !isOpen) return; }
      results = corpus.filter((r) => terms.every((t) => r.s.indexOf(t) >= 0));
      cur = -1; setMode('list'); renderList();
    }

    // ----- marks inside the real message bubble -----
    function unmark() { marks.forEach((m) => { const p = m.parentNode; if (p) { p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); } }); marks = []; }
    function markEl(root) {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement && n.parentElement.closest('.code-block')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), nodes = [];
      while (w.nextNode()) nodes.push(w.currentNode);
      nodes.forEach((n) => {
        const v = n.nodeValue, rg = ranges(v, terms); if (!rg.length) return;
        const frag = document.createDocumentFragment(); let p = 0;
        rg.forEach((x) => {
          if (x[0] > p) frag.appendChild(document.createTextNode(v.slice(p, x[0])));
          const m = document.createElement('mark'); m.className = 'srch-hit'; m.textContent = v.slice(x[0], x[1]); frag.appendChild(m); marks.push(m); p = x[1];
        });
        if (p < v.length) frag.appendChild(document.createTextNode(v.slice(p)));
        n.parentNode.replaceChild(frag, n);
      });
    }
    async function go(i) {
      if (i < 0 || i >= results.length) return;
      const my = ++gTok; cur = i; unmark(); setMode('nav'); input.blur();
      pinnedToBottom = false; kbHold = 0; // keep the reading position where the result is, not at the bottom
      const r = results[i];
      await jumpToMessage(r.k);
      if (my !== gTok || !isOpen) return;
      const e = allMessagesByKey.get(r.k);
      if (!e) { showToast('تعذر عرض هذه الرسالة', null, null, true); return; }
      const t = e.el.querySelector('.msg-text'); if (t) markEl(t);
    }

    function openSearch() {
      if (isOpen) return; isOpen = true;
      if (emojiPanelOpen) closeEmojiPanel();
      if (selectMode) exitSelect();
      document.body.classList.add('searching');
      input.value = ''; terms = []; results = []; cur = -1; corpus = null; setMode('list'); renderList();
      ui.classList.add('on'); FRNav.push('search', hideSearch);
      loading = loadCorpus().then((c) => { corpus = c; }, () => { corpus = []; });
      setTimeout(() => { if (isOpen) input.focus(); }, 330);
    }
    function hideSearch() {
      isOpen = false; tok++; gTok++; unmark(); input.blur(); clearTimeout(dT);
      ui.classList.remove('on', 'list'); document.body.classList.remove('searching');
      setTimeout(() => { if (!isOpen) { list.textContent = ''; results = []; corpus = null; } }, 450);
    }
    openBtn.addEventListener('click', () => { closeNotifSheet(); setTimeout(openSearch, 220); });
    q1('.srch-x').addEventListener('click', () => FRNav.back('search'));
    clr.addEventListener('click', () => { input.value = ''; run(); input.focus(); });
    input.addEventListener('input', () => { updateNav(); clearTimeout(dT); dT = setTimeout(run, 170); });
    input.addEventListener('focus', () => { if (terms.length && mode === 'nav') setMode('list'); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (results.length) go(mode === 'nav' ? Math.min(cur + 1, results.length - 1) : 0); } });
    up.addEventListener('click', () => go(mode === 'nav' ? cur + 1 : 0)); // older
    dn.addEventListener('click', () => go(mode === 'nav' ? cur - 1 : 0)); // newer
  })();

  async function teardownForSignOut() {
    try { localStorage.removeItem(LS_DRAFT_KEY + myUid); } catch (e) {}
    if (!usersRef) return;
    try { await usersRef.child(myUid).set(presenceOffline()); } catch (e) {}
    try { usersRef.child(myUid).onDisconnect().cancel(); typingRef.child(myUid).onDisconnect().cancel(); typingRef.child(myUid).remove(); } catch (e) {}
    try {
      if (pushToken) await db.ref('chat/push/' + pushToken).remove();
      if (messaging) await messaging.deleteToken();
    } catch (e) {}
  }

  // ========================================================
  // Init
  // ========================================================
  // ---------- themes: built-in + user-made (saved on the account: users/<uid>/theme and users/<uid>/customThemes/<id>) ----------
  const THEMES = {"default": "#14091f", "galaxy": "#050a1c", "brown": "#120b06", "green": "#06100b", "pink": "#15070f", "orange": "#140a04", "night": "#040107"};
  let customs = {}, curTheme = 'default', curKey = '';
  const FT = () => window.FRTheme;
  const keyOf = (t) => t + (customs[t] ? ':' + customs[t].v : '');
  (function () { const d = document.documentElement.dataset.theme; try { if (THEMES[d]) curTheme = d; else if (d === 'custom') { curTheme = localStorage.getItem('fr_theme') || 'default'; curKey = curTheme + ':' + localStorage.getItem('fr_theme_v'); } } catch (e) {} if (!curKey) curKey = curTheme; })();
  function markThemeUI() { document.querySelectorAll('[data-theme-pick]').forEach((b) => b.classList.toggle('active', b.dataset.themePick === curTheme)); }
  function applyTheme(t, animate, force) {
    if (!THEMES[t] && !customs[t]) t = 'default';
    const cp = customs[t] && FT() && FT().parse(customs[t].v); setSiteName(cp ? cp.site : '');
    const key = keyOf(t);
    if (!force && key === curKey) { markThemeUI(); return; }
    const doc = document.documentElement;
    const run = () => {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (customs[t] && FT() && FT().parse(customs[t].v)) {
        doc.dataset.theme = 'custom'; FT().apply(FT().parse(customs[t].v), doc, true);
        try { localStorage.setItem('fr_theme_v', customs[t].v); } catch (e) {}
      } else {
        if (FT()) FT().clear(doc);
        if (t === 'default' || !THEMES[t]) { t = 'default'; delete doc.dataset.theme; } else doc.dataset.theme = t;
        if (meta) meta.content = THEMES[t];
      }
      curTheme = t; curKey = keyOf(t);
      try { localStorage.setItem('fr_theme', t); } catch (e) {}
      markThemeUI();
    };
    if (animate && document.startViewTransition && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { const vt = document.startViewTransition(run); ['ready', 'finished', 'updateCallbackDone'].forEach((k) => { if (vt && vt[k] && vt[k].catch) vt[k].catch(() => {}); }); }
    else if (animate) { doc.classList.add('theme-anim'); run(); setTimeout(() => doc.classList.remove('theme-anim'), 650); }
    else run();
  }
  function syncTheme(p, animate) {
    customs = (p && p.customThemes) || {};
    if (FT()) { FT().renderList(); if (FT().busy()) return; }
    applyTheme((p && p.theme) || 'default', animate);
  }
  const themeGridEl = $('themeGrid'); // null when an older cached index.html is served together with this file
  if (themeGridEl) themeGridEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-pick]'); if (!b) return;
    const t = b.dataset.themePick; if (t === curTheme) return;
    applyTheme(t, true);
    if (db && myUid) db.ref('users/' + myUid).update({ theme: t, updatedAt: SV() }).catch(() => showSystemError('تعذر حفظ المظهر في حسابك، سيبقى على هذا الجهاز فقط'));
  });
  window.FRThemeHost = {
    current: () => curTheme, customs: () => customs, apply: applyTheme, site: setSiteName,
    save(id, name, v, activate) {
      const up = {}, b = 'users/' + myUid + '/';
      up[b + 'customThemes/' + id] = { name, v }; if (activate) up[b + 'theme'] = id; up[b + 'updatedAt'] = SV();
      customs = Object.assign({}, customs, { [id]: { name, v } }); if (FT()) FT().renderList();
      return db.ref().update(up).catch(() => showSystemError('تعذر حفظ الثيم في حسابك'));
    },
    remove(id) {
      const up = {}, b = 'users/' + myUid + '/';
      up[b + 'customThemes/' + id] = null; up[b + 'updatedAt'] = SV();
      if (curTheme === id) up[b + 'theme'] = 'default';
      const c = Object.assign({}, customs); delete c[id]; customs = c;
      if (curTheme === id) applyTheme('default', true);
      if (FT()) FT().renderList();
      return db.ref().update(up).catch(() => showSystemError('تعذر حذف الثيم'));
    },
    send: (text) => queueMessage(text),
    toast: (m, err) => showToast(m, null, null, !!err, 2800)
  };
  function quoteOf(d) { const s = FT() && FT().parseShare(d.text); return s ? 'ثيم مشارك: ' + s.name : (window.FRFx ? FRFx.quote(d) : (d.text || '')); }

  window.FRChat = { expand: () => updateComposerExpanded(), closeEmoji: () => closeEmojiPanel(), sendSticker: (s) => queueMessage('ملصق', s), toast: showToast, sheet: openActionSheet, db: () => db, uid: () => myUid, online: () => !!(isConnected && firebaseReady) };

  function init() {
    const bt = $('buildTag'); if (bt) { bt.textContent = 'رقم الإصدار: '; const bi = document.createElement('bdi'); bi.dir = 'ltr'; bi.textContent = '2026-12-26.8'; bt.appendChild(bi); }
    registerServiceWorker(); // offline shell + background sending: register as early as possible
    if ('serviceWorker' in navigator) {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => { // a new version took over: reload once to use its files
        if (!hadController || messageInput.value.trim()) return;
        try { if (sessionStorage.getItem('fr_sw_reload')) return; sessionStorage.setItem('fr_sw_reload', '1'); } catch (e) {}
        location.reload();
      });
    }
    loadMuteMode();
    loadLocalPrefs();
    brandIntroText.textContent = CONNECT_TEXT;
    brandIntroText.classList.add('connecting', 'anim-in');
    initFirebase();
    buildEmojiPanel();
    setTimeout(() => { // draw the first emoji once while idle, so the first opening has them cached
      const g = document.createElement('canvas').getContext('2d'); g.font = '22px sans-serif';
      EMOJI_CATEGORIES[0].emojis.slice(0, 48).forEach((em) => g.fillText(em, 0, 24));
    }, 2500);
    updateConnectionUI();

    if (!firebaseReady) { // the Firebase scripts could not be loaded (never leave the spinner running forever)
      const pane = document.querySelector('[data-pane="loading"]');
      if (pane) pane.innerHTML = '<p style="text-align:center;line-height:1.8;margin:18px 0">تعذر تحميل مكتبات الموقع.<br>اتصل بالإنترنت مرة واحدة ثم أعد المحاولة.</p><button class="abtn primary" onclick="location.reload()"><span>إعادة المحاولة</span></button>';
      return;
    }
    FRAuth.start({
      db,
      onReady: (p, isNew) => { myUid = p.uid; myName = p.displayName; myJoined = Number(p.hf) || 0; try { syncTheme(p, false); } catch (e) { console.error('theme', e); } bootChat(isNew); },
      onProfile: (p) => {
        myName = p.displayName; try { syncTheme(p, true); } catch (e) { console.error('theme', e); }
        if (pushToken && db) db.ref('chat/push/' + pushToken).update({ name: myName }).catch(() => {});
        if (usersRef && isConnected && document.visibilityState === 'visible') announcePresence();
      },
      beforeSignOut: teardownForSignOut,
      toast: showSystemError,
      refresh: () => updateNotifUI()
    });
  }

  document.addEventListener('touchstart', () => {}, { passive: true });
  init();
})();
