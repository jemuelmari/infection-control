/* Student app: login, offline data, sync, lessons, quizzes, exam. */
(function () {
  const { esc, uid, $, $$, KV, api, hashPin, transmute, gradeText, isPass, fmtDT, fmtTime, fullName, listName, initials, shuffle, mmss, inAppBrowser, ic, toast, C } = U;
  const N = window.NCM;
  const CON = N.concepts;
  const byId = Object.fromEntries(CON.map((c) => [c.id, c]));
  const ICONS = { c1: 'chain', c2: 'shield', c3: 'drop', c4: 'sterile', c5: 'trash' };
  const SHORT = { c1: 'Chain of infection', c2: 'Precautions and PPE', c3: 'Hand hygiene', c4: 'Asepsis', c5: 'Waste and sharps' };
  const SECTIONS = ['1-A', '1-B', '1-C', '1-D', '1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7'];
  const GROUPS = ['Group 1', 'Group 2', 'Group 3', 'Group 4'];
  const LETTERS = 'ABCDEFGH';
  const root = document.getElementById('app');

  const S = {
    accts: {}, last: null, id: null, pin: null, data: null, authMode: 'login', reg: { step: 1 },
    sync: { state: 'synced', msg: '' }, syncing: false, ctl: null, syncStart: 0, slow: false, fails: 0,
    quiz: null, exam: { cur: 0 }, deferred: null, swReady: false, busy: false
  };

  /* =========================== persistence =========================== */
  let saveT = null;
  function save() { if (!S.id) return Promise.resolve(); return KV.set('d:' + S.id, S.data); }
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 120); }
  function newData(b) {
    return { profile: b.profile, quizzes: b.quizzes || [], reads: {}, queue: [], exam: b.exam || { state: 'locked' }, config: b.config || null, examLocal: null, token: b.token || null, lastSync: Date.now() };
  }
  const D = () => S.data;
  const pendingCount = () => (D() ? D().queue.length + (D().examLocal && (D().examLocal.pendingSubmit || D().examLocal.dirty) ? 1 : 0) : 0);

  /* =========================== boot =========================== */
  async function boot() {
    S.accts = (await KV.get('accts')) || {};
    S.last = (await KV.get('last')) || null;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    window.addEventListener('online', () => { if (S.id) doSync(); renderPill(); });
    window.addEventListener('offline', () => { setSync(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && S.id) doSync(); });
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.deferred = e; if (S.id) route(); });
    window.addEventListener('hashchange', () => { if (S.id) route(); });
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    root.addEventListener('submit', (e) => e.preventDefault());
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
      navigator.serviceWorker.ready.then(() => { S.swReady = true; if (S.id) renderPill(); }).catch(() => {});
    }
    setInterval(tick, 15000);
    renderAuth();
  }

  /* =========================== auth =========================== */
  function pinHtml(name) {
    return `<div class="pin" data-pin="${name}"><span class="cell"></span><span class="cell"></span><span class="cell"></span><span class="cell"></span>
      <input name="${name}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="4-digit PIN" /></div>`;
  }
  function paintPin(box) {
    const v = $('input', box).value;
    $$('.cell', box).forEach((c, i) => { c.textContent = i < v.length ? '●' : ''; c.classList.toggle('on', document.activeElement === $('input', box) && i === Math.min(v.length, 3)); });
  }
  function bindPins() {
    $$('.pin').forEach((box) => {
      const inp = $('input', box);
      inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); paintPin(box); if (box.dataset.pin === 'pin' && inp.value.length === 4 && S.authMode === 'login') submitLogin(); });
      inp.addEventListener('focus', () => paintPin(box));
      inp.addEventListener('blur', () => paintPin(box));
      paintPin(box);
    });
  }
  function authShell(inner) {
    root.innerHTML = `<div class="auth">
      <header class="auth-hero">
        <div class="school"><img src="assets/logo-tsu.png" alt="" /><span>Tarlac State University<br />College of Science, Department of Nursing</span></div>
        <h1>Infection control, one concept at a time</h1>
        <p>NCM 103 skills laboratory. Learn each concept, pass the quizzes, then take the evaluation exam.</p>
      </header>
      <main class="auth-body">${inner}<p class="credit">Developed by Jemuel C. Mari, MAN, RN, LPT<br>Lecturer | Teacher V, College of Science, Department of Nursing</p></main></div>`;
  }
  function renderAuth(err) {
    const last = S.last && S.accts[S.last];
    const offlineNote = !navigator.onLine ? `<div class="banner info">${ic('wifiOff')}<div>You are offline. You can open an account already saved on this device.</div></div>` : '';
    const iab = inAppBrowser() ? `<div class="banner">${ic('alert')}<div><b>You are in Messenger's browser.</b> It works online, but offline use may not. Tap the menu and choose "Open in browser" (Chrome or Safari), then add the app to your home screen.</div></div>` : '';
    if (S.authMode === 'register') return renderRegister();
    let body;
    if (last && !S.switchUser) {
      body = `${iab}${offlineNote}<h2>Welcome back, ${esc(last.first || 'student')}</h2>
        <p class="muted" style="margin:.3rem 0 1.2rem">Enter your 4-digit PIN to open your account <b class="num">${esc(last.id)}</b>.</p>
        <form id="f-login" autocomplete="off"><input type="hidden" name="id" value="${esc(last.id)}" />
          <div class="field">${pinHtml('pin')}<div class="errtext" id="err" role="alert">${esc(err || '')}</div></div>
          <button class="btn block" type="submit" data-act="login">Open my account</button></form>
        <p style="margin-top:1.2rem" class="small"><a href="#" data-act="switch-user">Not you? Use another student ID</a></p>
        <p class="small muted" style="margin-top:.6rem">New here? <a href="#" data-act="to-register">Create an account</a></p>`;
    } else {
      body = `${iab}${offlineNote}<div class="tabs2" role="tablist"><button role="tab" aria-selected="true">Log in</button><button role="tab" aria-selected="false" data-act="to-register">Create account</button></div>
        <form id="f-login" autocomplete="off">
          <div class="field"><label for="lid">Student ID</label><input id="lid" class="input num" name="id" inputmode="numeric" autocomplete="username" placeholder="Numbers only" /></div>
          <div class="field"><span class="label">PIN</span>${pinHtml('pin')}<div class="errtext" id="err" role="alert">${esc(err || '')}</div></div>
          <button class="btn block" type="submit" data-act="login">Log in</button></form>
        <p class="hint" style="margin-top:1rem">The first time on a new device you need internet. After that, your lessons and quizzes work offline.</p>`;
    }
    authShell(body);
    bindPins();
    const f = $('#f-login'); if (f) f.addEventListener('submit', (e) => { e.preventDefault(); submitLogin(); });
    const lid = $('#lid'); if (lid) lid.addEventListener('input', () => { lid.value = lid.value.replace(/\D/g, ''); });
  }
  function setErr(m) { const e = $('#err'); if (e) e.textContent = m || ''; }
  async function submitLogin() {
    if (S.busy) return;
    const f = $('#f-login');
    const id = String(f.elements.id.value || '').replace(/\D/g, '');
    const pin = f.elements.pin.value;
    if (!id) return setErr('Enter your student ID (numbers only).');
    if (!/^\d{4}$/.test(pin)) return setErr('Enter your 4-digit PIN.');
    S.busy = true; const btn = $('[data-act="login"]'); if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    try {
      try {
        const j = await api('login', { id, pin }, { timeout: 15000 });
        await adopt(j.data, id, pin);
      } catch (e) {
        if (!e.offline) throw e;
        await openOffline(id, pin);
      }
    } catch (e) {
      S.busy = false; renderAuth(e.message || 'Could not log in.'); return;
    }
    S.busy = false;
  }
  async function openOffline(id, pin) {
    const a = S.accts[id];
    if (!a) throw new Error('No account on this device yet. Connect to the internet to log in the first time.');
    const h = await hashPin(id, pin, a.salt);
    if (h !== a.hash) throw new Error('Student ID or PIN is not correct.');
    const d = await KV.get('d:' + id);
    if (!d) throw new Error('Saved data not found on this device. Connect to the internet to log in.');
    S.id = id; S.pin = pin; S.data = d; S.last = id; await KV.set('last', id);
    enterApp();
  }
  async function adopt(b, id, pin) {
    const salt = U.uid().replace(/-/g, '').slice(0, 16);
    const hash = await hashPin(id, pin, salt);
    S.accts[id] = { id, salt, hash, first: b.profile.first };
    await KV.set('accts', S.accts);
    let d = await KV.get('d:' + id);
    S.id = id; S.pin = pin;
    if (!d) d = newData(b); else { d.token = b.token; }
    S.data = d;
    mergeServer(b, []);
    S.data.token = b.token;
    S.last = id; S.switchUser = false; await KV.set('last', id);
    await save();
    enterApp();
  }

  function renderRegister(err) {
    const r = S.reg;
    const step = r.step || 1;
    const offline = !navigator.onLine ? `<div class="banner info">${ic('wifiOff')}<div>You need internet to create your account. After that, you can use the app offline.</div></div>` : '';
    let form = '';
    if (step === 1) {
      form = `<div class="field"><label for="rid">Student ID</label><input id="rid" class="input num" name="id" inputmode="numeric" value="${esc(r.id || '')}" placeholder="Numbers only, no dashes" autocomplete="off" /><div class="hint">You cannot change this later. Only your CI can.</div></div>
        <div class="field"><label for="rl">Last name</label><input id="rl" class="input" name="last" value="${esc(r.last || '')}" autocomplete="family-name" /></div>
        <div class="grid2"><div class="field"><label for="rf">First name</label><input id="rf" class="input" name="first" value="${esc(r.first || '')}" autocomplete="given-name" /></div>
        <div class="field"><label for="rm">Middle initial</label><input id="rm" class="input" name="mi" maxlength="3" value="${esc(r.mi || '')}" /></div></div>`;
    } else if (step === 2) {
      form = `<div class="field"><label for="rs">Section</label><select id="rs" class="select" name="section"><option value="">Choose your section</option>${SECTIONS.map((s) => `<option ${r.section === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><span class="label">Group</span><div class="seg" role="group" aria-label="Group">${GROUPS.map((g) => `<button type="button" data-act="pick-group" data-v="${g}" aria-pressed="${r.group === g}">${g.replace('Group ', 'G')}</button>`).join('')}</div><div class="hint">${esc(r.group || 'Pick the group your CI assigned you.')}</div></div>`;
    } else {
      form = `<div class="field"><span class="label">Choose a 4-digit PIN</span>${pinHtml('pin1')}</div>
        <div class="field"><span class="label">Type it again</span>${pinHtml('pin2')}</div>
        <label class="row" style="align-items:flex-start;gap:.7rem;margin-bottom:1rem"><input type="checkbox" name="consent" style="width:22px;height:22px;margin-top:2px" ${r.consent ? 'checked' : ''} /><span class="small">I agree that my name, student ID, section, group, quiz scores and exam results are stored for this course and seen by my Clinical Instructor (Data Privacy Act of 2012).</span></label>`;
    }
    authShell(`${offline}<div class="tabs2" role="tablist"><button role="tab" aria-selected="false" data-act="to-login">Log in</button><button role="tab" aria-selected="true">Create account</button></div>
      <div class="steps-dots" aria-label="Step ${step} of 3">${[1, 2, 3].map((n) => `<i class="${n <= step ? 'on' : ''}"></i>`).join('')}</div>
      <form id="f-reg" autocomplete="off">${form}<div class="errtext" id="err" role="alert">${esc(err || '')}</div>
      <div class="row" style="margin-top:.5rem">${step > 1 ? '<button class="btn ghost" type="button" data-act="reg-back">Back</button>' : ''}<button class="btn grow" type="submit" data-act="reg-next">${step < 3 ? 'Continue' : 'Create my account'}</button></div></form>`);
    bindPins();
    const rid = $('#rid'); if (rid) rid.addEventListener('input', () => { rid.value = rid.value.replace(/\D/g, ''); });
    $('#f-reg').addEventListener('submit', (e) => { e.preventDefault(); regNext(); });
  }
  function readReg() {
    const f = $('#f-reg'); if (!f) return;
    ['id', 'last', 'first', 'mi', 'section', 'pin1', 'pin2'].forEach((k) => { if (f.elements[k]) S.reg[k] = f.elements[k].value; });
    if (f.elements.consent) S.reg.consent = f.elements.consent.checked;
  }
  async function regNext() {
    if (S.busy) return;
    readReg();
    const r = S.reg;
    if (r.step === 1) {
      if (!/^\d{6,12}$/.test(r.id || '')) return setErr('Student ID must be 6 to 12 digits, numbers only.');
      if (!(r.last || '').trim() || !(r.first || '').trim()) return setErr('Enter your last name and first name.');
      r.step = 2; return renderRegister();
    }
    if (r.step === 2) {
      if (!r.section) return setErr('Choose your section.');
      if (!r.group) return setErr('Choose your group.');
      r.step = 3; return renderRegister();
    }
    if (!/^\d{4}$/.test(r.pin1 || '')) return setErr('Your PIN needs 4 digits.');
    if (r.pin1 !== r.pin2) return setErr('The two PINs do not match.');
    if (!r.consent) return setErr('Tick the box to continue.');
    if (!navigator.onLine) return setErr('You need internet to create your account.');
    S.busy = true; const btn = $('[data-act="reg-next"]'); btn.disabled = true; btn.textContent = 'Creating…';
    try {
      const j = await api('register', { id: r.id, pin: r.pin1, last: r.last, first: r.first, mi: r.mi || '', section: r.section, group: r.group });
      S.busy = false; S.reg = { step: 1 };
      await adopt(j.data, r.id, r.pin1);
    } catch (e) {
      S.busy = false;
      if (e.code === 'bad_id' || e.code === 'exists' || e.code === 'not_in_roster' || e.code === 'bad_name') { r.step = 1; }
      renderRegister(e.offline ? 'Could not reach the server. Check your internet and try again.' : e.message);
    }
  }

  /* =========================== merge / sync =========================== */
  function mergeServer(b, sent) {
    const d = D();
    const applied = new Set(b.applied || []);
    d.queue = d.queue.filter((o) => !applied.has(o.opId));
    const m = new Map();
    (b.quizzes || []).forEach((q) => m.set(q.opId, q));
    d.quizzes.forEach((q) => { if (!m.has(q.opId) && d.queue.some((o) => o.opId === q.opId)) m.set(q.opId, q); });
    d.quizzes = Array.from(m.values()).sort((a, b2) => a.takenAt - b2.takenAt);
    (b.reads || []).forEach((r) => { d.reads[r.concept] = Math.min(d.reads[r.concept] || Infinity, r.ts); });
    if (!d.queue.some((o) => o.type === 'profile')) d.profile = b.profile;
    if (b.exam) d.exam = b.exam;
    if (b.config) d.config = b.config;
  }
  function enqueue(op) { op.opId = op.opId || uid(); D().queue.push(op); saveSoon(); setSync(); kick(); }
  let kickT = null;
  function kick(ms) { clearTimeout(kickT); kickT = setTimeout(() => doSync(), ms == null ? 700 : ms); }
  function setSync(state, msg) {
    if (state) S.sync = { state, msg: msg || '' };
    else S.sync.state = S.syncing ? 'syncing' : !navigator.onLine ? 'offline' : pendingCount() ? 'pending' : S.sync.state === 'error' ? 'error' : 'synced';
    renderPill();
  }
  async function ensureToken() {
    if (D().token) return;
    if (!S.pin) { const e = new Error('auth'); e.code = 'auth'; e.api = true; throw e; }
    const j = await api('login', { id: S.id, pin: S.pin }, { ctl: S.ctl });
    D().token = j.data.token; mergeServer(j.data, []);
  }
  async function doSync(opts) {
    opts = opts || {};
    if (!S.id || !D()) return;
    if (S.syncing && !opts.force) return;
    if (S.syncing && S.ctl) { try { S.ctl.abort(); } catch (e) {} }
    if (!navigator.onLine && !opts.force) { setSync(); return; }
    const id = S.id;
    S.syncing = true; S.slow = false; S.syncStart = Date.now(); S.ctl = new AbortController();
    setSync('syncing');
    try {
      await ensureToken();
      let guard = 0;
      do {
        const ops = D().queue.slice(0, 100);
        const j = await api('sync', { token: D().token, ops }, { ctl: S.ctl });
        if (S.id !== id) return;
        mergeServer(Object.assign({}, j.data), ops);
        guard++;
      } while (D().queue.length && guard < 10);
      await flushExam();
      D().lastSync = Date.now(); S.fails = 0;
      await save();
      S.syncing = false; setSync('synced'); setSync();
    } catch (e) {
      S.syncing = false;
      if (e.code === 'auth') {
        D().token = null;
        if (S.pin) { try { await ensureToken(); S.fails++; if (S.fails < 3) { kick(500); } } catch (x) { setSync('error', 'Sign in again to finish syncing. Your work is safe on this device.'); } }
        else setSync('error', 'Sign in again to finish syncing.');
      } else if (e.offline) { S.fails++; setSync(navigator.onLine ? 'error' : 'offline', navigator.onLine ? (e.aborted ? 'The server is slow. Try Force sync.' : 'Could not reach the server.') : ''); }
      else { setSync('error', e.message); }
    }
    if (S.id) { saveSoon(); refreshLive(); }
  }
  function tick() {
    if (!S.id) return;
    if (S.syncing && Date.now() - S.syncStart > 10000 && !S.slow) { S.slow = true; renderPill(); refreshBannerSlot(); }
    if (!S.syncing && navigator.onLine && (pendingCount() || S.sync.state === 'error')) doSync();
  }
  function refreshLive() { // re-render views whose content depends on synced data
    if (!S.id) return;
    const r = currentRoute();
    if (r[0] === 'exam' && D().examLocal && D().examLocal.payload && !D().examLocal.result && !D().examLocal.pendingSubmit) return;
    if (r[0] === 'quiz') return;
    route(true);
  }

  /* =========================== exam server calls =========================== */
  async function flushExam() {
    const el = D().examLocal; if (!el || !navigator.onLine) return;
    if (el.pendingSubmit) {
      const j = await api('examSubmit', { token: D().token, answers: el.answers, clientTs: el.pendingSubmit.clientTs }, { ctl: S.ctl });
      el.result = j.data; el.pendingSubmit = null; el.dirty = false;
      D().exam = { state: 'submitted', score: j.data.score, total: j.data.total, grade: j.data.grade, submittedAt: j.data.submittedAt, startedAt: j.data.startedAt };
    } else if (el.dirty && !el.result) {
      await api('examSave', { token: D().token, answers: el.answers }, { ctl: S.ctl });
      el.dirty = false;
    }
  }

  /* =========================== shell =========================== */
  function enterApp() {
    root.innerHTML = `<div class="shell" id="shell">
      <header class="topbar"><a class="brand" href="#/home"><span class="mark">${ic('shield')}</span><span>Infection control</span></a><button class="sync" id="sync" data-act="sync-sheet" aria-live="polite"></button></header>
      <main class="view" id="view" tabindex="-1"></main>
      <nav class="tabbar" aria-label="Main">
        <a href="#/home" data-tab="home">${ic('home')}<span>Home</span></a>
        <a href="#/learn" data-tab="learn">${ic('book')}<span>Learn</span></a>
        <a href="#/exam" data-tab="exam">${ic('exam')}<span>Exam</span></a>
        <a href="#/me" data-tab="me">${ic('user')}<span>Me</span></a>
      </nav></div>`;
    if (!location.hash || location.hash === '#') location.hash = '#/home';
    renderPill(); route();
    doSync();
  }
  function renderPill() {
    const el = $('#sync'); if (!el) return;
    const n = pendingCount(); const st = S.syncing ? 'syncing' : !navigator.onLine ? 'offline' : S.sync.state === 'error' ? 'error' : n ? 'pending' : 'synced';
    const label = { syncing: 'Syncing…', offline: n ? `Offline, ${n} to sync` : 'Offline', error: 'Sync failed', pending: `${n} not synced`, synced: D() && D().lastSync ? 'Synced ' + fmtTime(D().lastSync) : 'Synced' }[st];
    el.className = 'sync ' + st;
    el.innerHTML = `<span class="dot"></span>${esc(label)}`;
  }
  const currentRoute = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  function route(soft) {
    if (!S.id) return;
    const r = currentRoute();
    if (r[0] !== 'quiz' && S.quiz && S.quiz.done) S.quiz = null;
    const tab = r[0] === 'quiz' ? 'learn' : r[0];
    $$('.tabbar a').forEach((a) => a.setAttribute('aria-current', a.dataset.tab === tab ? 'page' : 'false'));
    const view = $('#view'); if (!view) return;
    const scroll = soft ? window.scrollY : 0;
    const exOn = r[0] === 'exam' && D().examLocal && D().examLocal.payload && !D().examLocal.result && !D().examLocal.pendingSubmit;
    $('#shell').classList.toggle('exam-on', !!exOn);
    $('.tabbar').style.display = exOn ? 'none' : '';
    if (r[0] === 'learn' && r[1]) view.innerHTML = viewConcept(r[1]);
    else if (r[0] === 'learn') view.innerHTML = viewLearn();
    else if (r[0] === 'quiz') view.innerHTML = viewQuiz(r[1]);
    else if (r[0] === 'exam') view.innerHTML = viewExam();
    else if (r[0] === 'me') view.innerHTML = viewMe();
    else view.innerHTML = viewHome();
    if (r[0] === 'learn' && r[1]) afterConcept(r[1]);
    if (r[0] === 'exam') afterExam();
    if (r[0] === 'home' || !r[0]) requestAnimationFrame(() => $$('.tape-seg.pre').forEach((e) => e.classList.remove('pre')));
    window.scrollTo(0, scroll);
    renderPill();
  }
  function refreshBannerSlot() { const s = $('#slow-slot'); if (s) s.innerHTML = slowBanner(); }
  function slowBanner() {
    return S.syncing && S.slow ? `<div class="banner">${ic('clock')}<div class="grow">Syncing is taking longer than usual.</div><button class="btn sm" data-act="force-sync">Force sync</button></div>` : '';
  }

  /* =========================== progress helpers =========================== */
  function cstate(cid) {
    const qs = D().quizzes.filter((q) => q.concept === cid);
    let best = null;
    qs.forEach((q) => { if (!best || q.score / q.total > best.score / best.total) best = q; });
    return { read: !!D().reads[cid], best, attempts: qs.length, passed: !!(best && isPass(best.score, best.total)) };
  }
  const passedCount = () => CON.filter((c) => cstate(c.id).passed).length;
  function examState() {
    const el = D().examLocal; const ex = D().exam || {};
    if (el && el.result) return { s: 'submitted', score: el.result.score, total: el.result.total, grade: el.result.grade, at: el.result.submittedAt, by: el.result.by };
    if (el && el.pendingSubmit) return { s: 'pending' };
    if (ex.state === 'submitted') return { s: 'submitted', score: ex.score, total: ex.total, grade: ex.grade, at: ex.submittedAt };
    if (el && el.payload) return { s: 'inprogress' };
    if (ex.state === 'inprogress') return { s: 'inprogress-remote' };
    const gate = D().config ? D().config.requireQuizzes === false ? true : passedCount() === CON.length : passedCount() === CON.length;
    if (!gate) return { s: 'locked', left: CON.length - passedCount() };
    if (ex.state === 'locked') return { s: 'wait' };
    if (ex.state === 'open') return { s: 'open' };
    return { s: 'closed' };
  }

  /* =========================== home =========================== */
  function viewHome() {
    const p = D().profile; const done = passedCount();
    const next = (() => { for (const c of CON) { const st = cstate(c.id); if (!st.passed) return { kind: st.read ? 'quiz' : 'read', c, st }; } return { kind: 'exam' }; })();
    const ex = examState();
    let card;
    if (next.kind === 'read') card = `<h2>Start with ${esc(next.c.title.toLowerCase())}</h2><p>${esc(next.c.lead)}</p><a class="btn" href="#/learn/${next.c.id}">Read the lesson</a>`;
    else if (next.kind === 'quiz') card = `<h2>Quiz time: ${esc(next.c.title.toLowerCase())}</h2><p>${next.st.attempts ? `Your best is ${next.st.best.score} of ${next.st.best.total}. You need at least 3 of 5.` : 'Five questions. You need at least 3 correct to clear it.'}</p><a class="btn" href="#/quiz/${next.c.id}">${next.st.attempts ? 'Try again' : 'Start the quiz'}</a>`;
    else if (ex.s === 'open') card = `<h2>The evaluation exam is open</h2><p>You have cleared all five quizzes. You can take the exam once. You need internet to start it.</p><a class="btn" href="#/exam">Go to the exam</a>`;
    else if (ex.s === 'submitted') card = `<h2>Exam submitted</h2><p>Score ${ex.score} of ${ex.total}. Transmuted grade ${gradeText(ex.grade)}.</p><a class="btn" href="#/exam">See result</a>`;
    else if (ex.s === 'pending') card = `<h2>Exam saved on this device</h2><p>It will be submitted as soon as you are online.</p><button class="btn" data-act="force-sync">Sync now</button>`;
    else card = `<h2>All five quizzes cleared</h2><p>${ex.s === 'wait' ? 'Syncing your results to unlock the exam.' : 'Your CI will open the exam for your group. Until then, review the lessons.'}</p><a class="btn" href="#/learn">Review lessons</a>`;
    const tape = CON.map((c, i) => { const st = cstate(c.id); return `<a class="tape-seg ${st.read ? 'is-read' : ''} ${st.passed ? 'is-done' : ''}" href="#/learn/${c.id}" aria-label="${esc(c.title)}: ${st.passed ? 'cleared' : st.read ? 'read' : 'not started'}"><span class="n">${i + 1}</span><span class="ok">${ic('check')}</span><span class="t">${esc(SHORT[c.id])}</span></a>`; }).join('');
    const tips = [];
    if (U.inAppBrowser()) tips.push(`<div class="banner">${ic('alert')}<div><b>Messenger's browser</b> may not keep the app for offline use. Open this page in Chrome or Safari and add it to your home screen.</div></div>`);
    else if (S.deferred) tips.push(`<div class="banner info">${ic('download')}<div class="grow">Install the app so it opens fast and works without internet.</div><button class="btn sm" data-act="install">Install</button></div>`);
    else if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) tips.push(`<div class="banner info">${ic('download')}<div>For offline use on iPhone: tap Share, then Add to Home Screen.</div></div>`);
    const att = D().quizzes.length;
    return `<div class="hello"><h1>Hi, ${esc(p.first)}</h1><p class="muted">${esc(p.section)}, ${esc(p.group)}</p></div>
      <div id="slow-slot">${slowBanner()}</div>${tips.join('')}
      <section aria-label="Your progress"><div class="row" style="justify-content:space-between;margin-bottom:.5rem"><h3>Your progress</h3><span class="muted small num">${done} of 5 cleared</span></div><div class="tape">${tape}</div></section>
      <div class="next">${card}</div>
      <div class="stats"><div class="stat"><b class="num">${done}/5</b><span>Quizzes cleared</span></div><div class="stat"><b class="num">${att}</b><span>Quiz attempts</span></div><div class="stat"><b class="num">${ex.s === 'submitted' ? gradeText(ex.grade) : '–'}</b><span>Exam grade</span></div></div>`;
  }

  /* =========================== learn =========================== */
  function viewLearn() {
    return `<h1>Learn</h1><p class="muted" style="margin-top:.4rem">Read each concept, then take its short quiz. Clear all five to unlock the exam.</p>
      <div class="course">${CON.map((c, i) => {
        const st = cstate(c.id);
        const chip = st.passed ? `<span class="chip good">${ic('check')} Cleared ${st.best.score}/${st.best.total}</span>` : st.attempts ? `<span class="chip warn">Best ${st.best.score}/${st.best.total}, retake</span>` : st.read ? '<span class="chip info">Read</span>' : '<span class="chip">Not started</span>';
        return `<a class="lesson" href="#/learn/${c.id}" style="--accent:${c.accent}"><span class="ic" style="background:${c.accent}">${ic(ICONS[c.id])}</span><span><h3>${i + 1}. ${esc(c.title)}</h3><span class="muted small">${esc(c.sub)}</span><span class="meta">${chip}<span class="chip">${c.minutes} min read</span></span></span>${ic('chevR')}</a>`;
      }).join('')}</div>
      <div class="cta-bar" style="margin-top:1.6rem"><div><b>Warm up for the exam</b><div class="small" style="opacity:.85">10 mixed questions from all five concepts. Not graded.</div></div><a class="btn" href="#/quiz/mixed">Start warm-up</a></div>`;
  }
  function blocksHtml(blocks, accent) {
    return blocks.map((b) => {
      switch (b.t) {
        case 'h': return `<h2>${esc(b.text)}</h2>`;
        case 'case': return `<div class="case"><b class="h">${esc(b.h)}</b><p>${esc(b.p)}</p><p class="ask">${esc(b.ask)}</p></div>`;
        case 'chain': return `<div class="chain">${b.items.map((x, i) => `<div class="lk"><span class="num">${i + 1}</span><div><b>${esc(x.h)}</b><div class="muted small">${esc(x.p)}</div><span class="ex">${esc(x.ex)}</span></div></div>`).join('')}</div>`;
        case 'callout': return `<div class="callout ${b.tone === 'warn' ? 'warn' : ''}">${ic(b.tone === 'warn' ? 'alert' : 'info')}<p>${esc(b.text)}</p></div>`;
        case 'table': return `<table class="tbl"><thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        case 'steps': return `<div class="steps">${b.items.map((x) => `<div class="st"><div><b>${esc(x.h)}</b>${x.p ? `<span>${esc(x.p)}</span>` : ''}</div></div>`).join('')}</div>`;
        case 'cards': return `<div class="cards">${b.items.map((x) => `<div class="c"><b>${esc(x.h)}</b><p>${esc(x.p)}</p></div>`).join('')}</div>`;
        case 'compare': return `<div class="compare">${b.cols.map((c) => `<div class="col ${c.tone || ''}"><h3>${esc(c.h)}</h3><dl>${c.rows.map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl></div>`).join('')}</div>`;
        case 'facts': return `<div class="facts">${b.items.map((x) => `<div class="fact"><div class="big">${esc(x.big)}</div><div class="unit">${esc(x.unit)}</div><b>${esc(x.h)}</b><p class="muted small">${esc(x.p)}</p></div>`).join('')}</div>`;
        case 'checks': return `<ul class="checks">${b.items.map((x) => `<li>${ic('check')}<span>${esc(x)}</span></li>`).join('')}</ul>`;
        case 'bins': return `<div class="bins">${b.items.map((x) => `<div class="bin ${x.color}"><div class="lid"></div><div><b>${esc(x.h)}</b><div class="muted small">${esc(x.p)}</div></div></div>`).join('')}</div>`;
        default: return '';
      }
    }).join('');
  }
  function viewConcept(cid) {
    const c = byId[cid]; if (!c) return '<p>Lesson not found.</p>';
    const st = cstate(cid); const i = CON.indexOf(c);
    return `<a class="crumb" href="#/learn">${ic('chevL')} All lessons</a>
      <header class="ch-head" style="background:${c.accent}"><h1>${esc(c.title)}</h1><p>${esc(c.lead)}</p>${ic(ICONS[cid], 'big')}</header>
      <article class="prose" style="--accent:${c.accent}">${blocksHtml(c.blocks, c.accent)}</article>
      <div id="read-end"></div>
      <div class="cta-bar"><div><b>${st.passed ? 'You cleared this quiz' : 'Ready for the quiz?'}</b><div class="small" style="opacity:.85">${st.passed ? `Best score ${st.best.score} of ${st.best.total}. You can still retake it.` : 'Five questions. Get at least 3 right.'}</div></div><a class="btn" href="#/quiz/${cid}">${st.attempts ? 'Take the quiz again' : 'Take the quiz'}</a></div>
      ${i < CON.length - 1 ? `<p style="margin-top:1rem;text-align:right"><a href="#/learn/${CON[i + 1].id}">Next lesson: ${esc(CON[i + 1].title)}</a></p>` : ''}`;
  }
  function markRead(cid) {
    if (D().reads[cid]) return;
    D().reads[cid] = Date.now();
    enqueue({ type: 'read', concept: cid, ts: Date.now() });
  }
  function afterConcept(cid) {
    const end = $('#read-end'); if (!end || D().reads[cid]) return;
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { markRead(cid); io.disconnect(); } }); io.observe(end); }
    else setTimeout(() => markRead(cid), 15000);
  }

  /* =========================== quiz =========================== */
  function prepItem(it) {
    const p = { it, type: it.type, checked: false, ok: null };
    if (it.type === 'mcq') { p.order = shuffle(it.o.map((_, i) => i)); p.sel = null; }
    if (it.type === 'sata') { p.order = shuffle(it.o.map((_, i) => i)); p.sel = []; }
    if (it.type === 'order') { p.pool = shuffle(it.items.map((_, i) => i)); p.built = []; if (p.pool.every((v, i) => v === i)) p.pool.reverse(); }
    if (it.type === 'match') { p.rorder = shuffle(it.right.map((_, i) => i)); p.vals = it.left.map(() => -1); }
    return p;
  }
  function startQuiz(cid) {
    let items;
    if (cid === 'mixed') items = shuffle(CON.flatMap((c) => N.bank[c.id])).slice(0, 10);
    else items = shuffle(N.bank[cid] || []);
    S.quiz = { cid, items: items.map(prepItem), i: 0, score: 0, done: false, startedAt: Date.now() };
  }
  function evalItem(p) {
    const it = p.it;
    if (p.type === 'mcq') return p.sel != null && p.order[p.sel] === it.a;
    if (p.type === 'sata') { const s = p.sel.map((d) => p.order[d]).sort().join(','); return s === it.a.slice().sort().join(','); }
    if (p.type === 'order') return p.built.length === it.items.length && p.built.every((v, i) => v === i);
    if (p.type === 'match') return p.vals.every((v, i) => v === it.a[i]);
    return false;
  }
  const answered = (p) => (p.type === 'mcq' ? p.sel != null : p.type === 'sata' ? p.sel.length > 0 : p.type === 'order' ? p.built.length === p.it.items.length : p.vals.every((v) => v >= 0));
  function viewQuiz(cid) {
    if (!S.quiz || S.quiz.cid !== cid || (S.quiz.done && S.quiz.restart)) startQuiz(cid);
    const Q = S.quiz; const c = byId[cid];
    if (cid !== 'mixed' && !c) return '<p>Quiz not found.</p>';
    if (Q.done) return quizResult();
    const p = Q.items[Q.i]; const it = p.it;
    const typeLabel = { mcq: 'Choose the best answer', sata: 'Select all that apply', order: 'Put the steps in order', match: 'Match each item' }[p.type];
    let body = '';
    if (p.type === 'mcq' || p.type === 'sata') {
      body = `<div class="opts ${p.type === 'sata' ? 'sq' : ''}" role="${p.type === 'sata' ? 'group' : 'radiogroup'}">${p.order.map((oi, di) => {
        const on = p.type === 'mcq' ? p.sel === di : p.sel.includes(di);
        let cls = '';
        if (p.checked) { const isRight = p.type === 'mcq' ? oi === it.a : it.a.includes(oi); if (isRight) cls = 'right'; else if (on) cls = 'wrong'; }
        return `<button class="opt ${cls}" data-act="${p.type === 'mcq' ? 'q-pick' : 'q-toggle'}" data-i="${di}" ${p.type === 'mcq' ? `aria-pressed="${on}"` : `role="checkbox" aria-checked="${on}"`} ${p.checked ? 'disabled' : ''}><span class="k">${p.type === 'sata' ? (on ? '✓' : '') : LETTERS[di]}</span><span>${esc(it.o[oi])}</span></button>`;
      }).join('')}</div>`;
    } else if (p.type === 'order') {
      body = `<p class="label" style="margin-bottom:.4rem">Your order</p><div class="built" aria-live="polite">${p.built.length ? p.built.map((v, pos) => `<button class="tok ${p.checked ? (v === pos ? 'right' : 'wrong') : ''}" data-act="q-untok" data-pos="${pos}" ${p.checked ? 'disabled' : ''}><b>${pos + 1}</b><span>${esc(it.items[v])}</span></button>`).join('') : '<span class="muted small" style="padding:.3rem">Tap the steps below in the order they happen.</span>'}</div>
        ${p.checked ? '' : `<p class="label" style="margin:1rem 0 .4rem">Steps</p><div class="pool">${p.pool.filter((v) => !p.built.includes(v)).map((v) => `<button class="tok" data-act="q-tok" data-v="${v}">${esc(it.items[v])}</button>`).join('') || '<span class="muted small">All placed. You can still tap a step above to take it back.</span>'}</div>
        <button class="btn ghost sm" style="margin-top:.7rem" data-act="q-reset">Start over</button>`}
        ${p.checked && !p.ok ? `<p class="label" style="margin:1rem 0 .4rem">Correct order</p><ol style="margin:0;padding-left:1.3rem">${it.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}`;
    } else if (p.type === 'match') {
      body = it.left.map((l, i) => `<div class="matchrow ${p.checked ? (p.vals[i] === it.a[i] ? 'right' : 'wrong') : ''}"><label for="m${i}"><b>${esc(l)}</b></label>
        <select id="m${i}" class="select" data-sel="${i}" ${p.checked ? 'disabled' : ''}><option value="-1">Choose…</option>${p.rorder.map((ri) => `<option value="${ri}" ${p.vals[i] === ri ? 'selected' : ''}>${esc(it.right[ri])}</option>`).join('')}</select>
        ${p.checked && p.vals[i] !== it.a[i] ? `<div class="ans">Correct: ${esc(it.right[it.a[i]])}</div>` : ''}</div>`).join('');
    }
    const fb = p.checked ? `<div class="fb ${p.ok ? 'good' : 'bad'}" role="status"><b>${p.ok ? 'Correct' : 'Not quite'}</b>${esc(it.r)}</div>` : '';
    const last = Q.i === Q.items.length - 1;
    const foot = p.checked ? `<button class="btn block" data-act="q-next">${last ? 'See my result' : 'Next question'}</button>` : `<button class="btn block" data-act="q-check" ${answered(p) ? '' : 'disabled'}>Check answer</button>`;
    return `<div class="q-top"><button class="iconbtn" data-act="q-exit" aria-label="Leave quiz">${ic('x')}</button><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${Q.items.length}" aria-valuenow="${Q.i + (p.checked ? 1 : 0)}"><i style="width:${((Q.i + (p.checked ? 1 : 0)) / Q.items.length) * 100}%"></i></div><span class="muted small num">${Q.i + 1} of ${Q.items.length}</span></div>
      <p class="qtype">${typeLabel}${cid === 'mixed' ? '' : ', ' + esc(c.title.toLowerCase())}</p><h2 class="qtext" style="font-family:var(--body);font-weight:600;font-size:1.18rem;line-height:1.4">${esc(it.q)}</h2>${body}${fb}<div class="q-foot">${foot}</div>`;
  }
  function quizResult() {
    const Q = S.quiz; const total = Q.items.length; const g = transmute(Q.score, total); const pass = g <= 3.0;
    const mixed = Q.cid === 'mixed'; const c = byId[Q.cid]; const i = c ? CON.indexOf(c) : -1;
    const nxt = !mixed && i < CON.length - 1 ? CON[i + 1] : null;
    return `<div class="result ${pass ? 'pass' : 'fail'}"><span class="stamp ${pass ? '' : 'fail'}">${pass ? (mixed ? 'Nice work' : 'Cleared') : 'Not yet'}</span>
      <div class="score num" style="margin-top:.8rem">${Q.score}<span class="muted" style="font-size:1.6rem"> / ${total}</span></div>
      <div class="grade">Grade ${gradeText(g)}${mixed ? '' : ', passing is 3.0'}</div>
      <p class="muted">${mixed ? 'This warm-up is not saved to your record.' : pass ? 'Saved. It will sync to your CI when you are online.' : 'You need at least 3 of 5 right. Review the lesson and try again.'}</p>
      <div class="row wrap" style="justify-content:center;margin-top:1.2rem">
        <button class="btn" data-act="q-again">Try again</button>
        ${mixed ? '<a class="btn ghost" href="#/learn">Back to lessons</a>' : `<a class="btn ghost" href="#/learn/${Q.cid}">Review lesson</a>${pass && nxt ? `<a class="btn soft" href="#/learn/${nxt.id}">Next lesson</a>` : ''}`}
      </div></div>`;
  }
  function finishQuiz() {
    const Q = S.quiz; Q.done = true; Q.score = Q.items.filter((p) => p.ok).length;
    if (Q.cid !== 'mixed') {
      const a = { opId: uid(), type: 'quiz', concept: Q.cid, score: Q.score, total: Q.items.length, takenAt: Date.now(), durationSec: Math.round((Date.now() - Q.startedAt) / 1000) };
      D().quizzes.push({ opId: a.opId, concept: a.concept, score: a.score, total: a.total, takenAt: a.takenAt, durationSec: a.durationSec });
      enqueue(a);
      if (!D().reads[Q.cid]) { D().reads[Q.cid] = Date.now(); enqueue({ type: 'read', concept: Q.cid, ts: Date.now() }); }
    }
  }

  /* =========================== exam =========================== */
  function flatExam() {
    const el = D().examLocal; if (!el || !el.payload) return [];
    const out = [];
    el.payload.blocks.forEach((b, bi) => b.items.forEach((it) => out.push(Object.assign({ no: out.length + 1, sitNo: bi + 1, sitText: b.text }, it))));
    return out;
  }
  function viewExam() {
    const ex = examState(); const el = D().examLocal;
    if (ex.s === 'inprogress' && el && el.payload) return examQuestion();
    if (ex.s === 'submitted') return examResultView(ex);
    if (ex.s === 'pending') return `<h1>Exam saved</h1><div class="card" style="margin-top:1rem"><p><b>Your answers are saved on this device.</b></p><p class="muted" style="margin-top:.4rem">They will be submitted automatically when you are online. Do not clear your browser data.</p><button class="btn" style="margin-top:1rem" data-act="force-sync">${ic('refresh')} Sync now</button></div>`;
    const rules = `<ul class="checks" style="margin:1rem 0"><li>${ic('check')}<span>30 situational questions. One question at a time.</span></li><li>${ic('check')}<span>You can take the exam <b>once</b>. Practice is unlimited and does not count.</span></li><li>${ic('check')}<span>You need internet to <b>start</b>. If your connection drops later, your answers stay on this device and submit when you are back online.</span></li><li>${ic('check')}<span>${D().config && D().config.timeLimitMin ? `You have <b>${D().config.timeLimitMin} minutes</b> once you start.` : 'There is no time limit.'}</span></li></ul>`;
    let card = '';
    if (ex.s === 'locked') card = `<div class="locked-note card">${ic('lock')}<h2 style="margin:.5rem 0">Exam locked</h2><p class="muted">Clear all five concept quizzes first. ${ex.left} to go.</p><a class="btn" style="margin-top:1rem" href="#/learn">Go to lessons</a></div>`;
    else if (ex.s === 'wait') card = `<div class="locked-note card">${ic('refresh')}<h2 style="margin:.5rem 0">Syncing your quizzes</h2><p class="muted">Your results need to reach the server before the exam can open.</p><button class="btn" style="margin-top:1rem" data-act="force-sync">Sync now</button></div>`;
    else if (ex.s === 'closed') card = `<div class="locked-note card">${ic('clock')}<h2 style="margin:.5rem 0">Not open yet</h2><p class="muted">Your CI has not opened the exam for ${esc(D().profile.section)}, ${esc(D().profile.group)}. Ask your CI, then tap refresh.</p><button class="btn ghost" style="margin-top:1rem" data-act="force-sync">${ic('refresh')} Refresh</button></div>`;
    else if (ex.s === 'inprogress-remote') card = `<div class="card"><h2>Exam already started</h2><p class="muted" style="margin:.4rem 0 1rem">Continue on this device. Your saved answers will load.</p><button class="btn block" data-act="exam-start" ${navigator.onLine ? '' : 'disabled'}>Continue exam</button>${navigator.onLine ? '' : '<p class="errtext" style="margin-top:.5rem">Connect to the internet to continue.</p>'}</div>`;
    else card = `<div class="card"><h2>You are cleared to take the exam</h2><p class="muted" style="margin:.4rem 0 1rem">Find a quiet place with a steady connection. Once you tap start, your attempt is recorded.</p><button class="btn block" data-act="exam-start" ${navigator.onLine ? '' : 'disabled'}>Start the exam</button>${navigator.onLine ? '' : '<p class="errtext" style="margin-top:.5rem">Connect to the internet to start.</p>'}</div>`;
    return `<h1>Evaluation exam</h1><p class="muted" style="margin-top:.4rem">Infection control: hand hygiene, PPE, sterile field and sterile gloving.</p>${rules}${card}`;
  }
  function examQuestion() {
    const el = D().examLocal; const items = flatExam(); const cur = Math.min(S.exam.cur || 0, items.length - 1); const it = items[cur];
    const ans = el.answers; const done = items.filter((x) => ans[x.id] != null).length;
    const first = cur === 0 || items[cur - 1].sitNo !== it.sitNo;
    return `<div class="q-top"><span class="timer num" id="timer">–:––</span><div class="bar"><i style="width:${(done / items.length) * 100}%"></i></div><button class="btn ghost sm" data-act="ex-nav">${done}/${items.length}</button></div>
      <div class="sitbox"><b>Situation ${it.sitNo}.</b> ${esc(it.sitText)}</div>
      <p class="qtype">Question ${it.no} of ${items.length}</p><h2 class="qtext" style="font-family:var(--body);font-weight:600;font-size:1.18rem;line-height:1.4">${esc(it.q)}</h2>
      <div class="opts" role="radiogroup">${it.o.map((t, di) => `<button class="opt" data-act="ex-pick" data-i="${di}" aria-pressed="${ans[it.id] === di}"><span class="k">${LETTERS[di]}</span><span>${esc(t)}</span></button>`).join('')}</div>
      <div class="q-foot"><div class="row"><button class="btn ghost" data-act="ex-prev" ${cur === 0 ? 'disabled' : ''} aria-label="Previous question">${ic('chevL')}</button>
        <button class="btn ghost" data-act="ex-flag" aria-pressed="${!!(el.flags && el.flags[it.id])}">${ic('flag')} ${el.flags && el.flags[it.id] ? 'Flagged' : 'Flag'}</button>
        ${cur < items.length - 1 ? '<button class="btn grow" data-act="ex-next">Next</button>' : '<button class="btn grow" data-act="ex-review">Review and submit</button>'}</div></div>`;
  }
  function examResultView(ex) {
    const pass = ex.grade <= 3.0; const el = D().examLocal; const by = (el && el.result && el.result.by) || ex.by;
    const bars = by ? `<div class="bars">${CON.map((c) => { const b = by[c.id]; if (!b) return ''; return `<div class="b"><div class="row" style="justify-content:space-between"><span>${esc(c.title)}</span><b class="num">${b.score}/${b.total}</b></div><div class="bar"><i style="width:${(b.score / b.total) * 100}%;background:${c.accent}"></i></div></div>`; }).join('')}</div>` : '';
    return `<h1>Exam result</h1><div class="result ${pass ? 'pass' : 'fail'}" style="margin-top:1rem"><span class="stamp ${pass ? '' : 'fail'}">${pass ? 'Passed' : 'Below passing'}</span>
      <div class="score num" style="margin-top:.8rem">${ex.score}<span class="muted" style="font-size:1.6rem"> / ${ex.total}</span></div>
      <div class="grade">Transmuted grade ${gradeText(ex.grade)}</div>
      <p class="muted">Taken ${fmtDT(ex.at)}. Passing is 3.0.</p>${bars}</div>
      <p class="hint" style="margin-top:1rem">Your CI can show you the full exam and correct answers in class.</p>`;
  }
  let timerI = null;
  function afterExam() {
    clearInterval(timerI);
    const el = D().examLocal;
    if (!el || !el.payload || el.result || el.pendingSubmit) return;
    const upd = () => {
      const t = $('#timer'); if (!t) { clearInterval(timerI); return; }
      if (!el.payload.deadline) { t.textContent = 'No limit'; return; }
      const left = el.payload.deadline - (Date.now() + el.skew);
      t.textContent = mmss(left); t.classList.toggle('low', left < 5 * 60000);
      if (left <= 0) { clearInterval(timerI); toast('Time is up. Submitting your answers.'); finishExam(); }
    };
    upd(); timerI = setInterval(upd, 1000);
  }
  async function startExam(btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Starting…'; }
    try {
      await ensureToken();
      const j = await api('examStart', { token: D().token });
      D().examLocal = { payload: j.data, answers: Object.assign({}, j.data.answers || {}), flags: {}, skew: j.serverTime - Date.now(), dirty: false, pendingSubmit: null, result: null };
      D().exam = { state: 'inprogress' };
      S.exam.cur = 0; await save(); route();
    } catch (e) {
      if (e.code === 'auth') { D().token = null; return startExam(btn); }
      toast(e.offline ? 'Could not reach the server. Check your internet.' : e.message);
      if (e.api && ['exam_done', 'exam_closed', 'exam_locked'].includes(e.code)) doSync({ force: true });
      route();
    }
  }
  let exSaveT = null;
  function exAnswer(i) {
    const el = D().examLocal; const it = flatExam()[S.exam.cur];
    el.answers[it.id] = i; el.dirty = true; saveSoon(); route(true);
    clearTimeout(exSaveT); exSaveT = setTimeout(() => { if (navigator.onLine && !S.syncing) doSync(); }, 2500);
  }
  async function finishExam() {
    const el = D().examLocal; if (!el || el.pendingSubmit || el.result) return;
    el.pendingSubmit = { clientTs: Date.now() + el.skew }; el.dirty = true;
    await save(); clearInterval(timerI); closeSheet(); route(); doSync({ force: true });
  }

  /* =========================== profile =========================== */
  function viewMe() {
    const p = D().profile; const theme = 'auto';
    return `<div class="row" style="gap:1rem;margin-bottom:1.2rem"><div class="avatar" aria-hidden="true">${esc(initials(p))}</div><div><h1 style="font-size:1.7rem">${esc(fullName(p))}</h1><p class="muted">Student ID <b class="num">${esc(p.id)}</b></p></div></div>
      <div class="list"><div class="li"><span>Student ID</span><b class="num">${ic('lock')} ${esc(p.id)}</b></div><div class="li"><span>Section</span><b>${esc(p.section)}</b></div><div class="li"><span>Group</span><b>${esc(p.group)}</b></div></div>
      <p class="hint" style="margin-top:.4rem">Student ID, section and group can only be changed by your CI.</p>
      <section class="sect"><h2>Fix your name</h2><form id="f-name" autocomplete="off">
        <div class="field"><label for="nl">Last name</label><input id="nl" class="input" name="last" value="${esc(p.last)}" /></div>
        <div class="grid2"><div class="field"><label for="nf">First name</label><input id="nf" class="input" name="first" value="${esc(p.first)}" /></div><div class="field"><label for="nm">Middle initial</label><input id="nm" class="input" name="mi" maxlength="3" value="${esc(p.mi)}" /></div></div>
        <div class="errtext" id="nerr"></div><button class="btn" data-act="save-name" type="submit">Save name</button></form></section>
      <section class="sect"><h2>Change PIN</h2><form id="f-pin" autocomplete="off"><div class="field"><span class="label">Current PIN</span>${pinHtml('oldPin')}</div><div class="field"><span class="label">New PIN</span>${pinHtml('newPin')}</div><div class="errtext" id="perr"></div><button class="btn ghost" data-act="save-pin" type="submit">Change PIN</button><p class="hint" style="margin-top:.5rem">Needs internet.</p></form></section>
      <section class="sect"><h2>This device</h2><div class="seg" role="group" aria-label="Theme"><button data-act="theme" data-v="auto">Auto</button><button data-act="theme" data-v="light">Light</button><button data-act="theme" data-v="dark">Dark</button></div>
        <button class="btn ghost" data-act="sync-sheet">${ic('refresh')} Sync status</button><button class="btn ghost" data-act="logout">${ic('out')} Log out</button></section>
      <section class="sect"><p class="credit"><b>Developed by</b><br>Jemuel C. Mari, MAN, RN, LPT<br>Lecturer | Teacher V<br>College of Science, Department of Nursing</p></section>`;
  }
  async function saveName() {
    const f = $('#f-name'); const last = f.elements.last.value.trim(), first = f.elements.first.value.trim(), mi = f.elements.mi.value.trim();
    if (!last || !first) { $('#nerr').textContent = 'Enter your last name and first name.'; return; }
    Object.assign(D().profile, { last, first, mi });
    S.accts[S.id].first = first; KV.set('accts', S.accts);
    D().queue = D().queue.filter((o) => o.type !== 'profile');
    enqueue({ type: 'profile', last, first, mi, ts: Date.now() });
    toast(navigator.onLine ? 'Name saved' : 'Name saved on this device. It will sync later.'); route(true);
  }
  async function savePin() {
    const f = $('#f-pin'); const o = f.elements.oldPin.value, n = f.elements.newPin.value; const e = $('#perr');
    if (!/^\d{4}$/.test(o) || !/^\d{4}$/.test(n)) { e.textContent = 'Both PINs need 4 digits.'; return; }
    if (!navigator.onLine) { e.textContent = 'You need internet to change your PIN.'; return; }
    try {
      await ensureToken();
      await api('changePin', { token: D().token, oldPin: o, newPin: n });
      const salt = uid().replace(/-/g, '').slice(0, 16); S.accts[S.id].salt = salt; S.accts[S.id].hash = await hashPin(S.id, n, salt); await KV.set('accts', S.accts); S.pin = n;
      toast('PIN changed'); route();
    } catch (x) { e.textContent = x.offline ? 'Could not reach the server.' : x.message; }
  }

  /* =========================== sheets =========================== */
  function openSheet(html) { closeSheet(); const d = document.createElement('div'); d.className = 'scrim'; d.id = 'scrim'; d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`; d.addEventListener('click', (e) => { if (e.target === d) closeSheet(); }); root.appendChild(d); const b = $("button, a", d); if (b) b.focus(); }
  function closeSheet() { const d = $('#scrim'); if (d) d.remove(); }
  function syncSheet() {
    const n = pendingCount(); const st = S.syncing ? 'syncing' : !navigator.onLine ? 'offline' : S.sync.state === 'error' ? 'error' : n ? 'pending' : 'synced';
    const head = { syncing: 'Syncing now', offline: 'You are offline', error: 'Sync did not finish', pending: 'Waiting to sync', synced: 'Everything is synced' }[st];
    const sub = { syncing: 'Sending your progress to the server.', offline: 'Your progress is saved on this device. It will sync when you are back online.', error: S.sync.msg || 'Try again.', pending: `${n} item${n === 1 ? '' : 's'} saved here, not on the server yet.`, synced: 'Your progress is safe on the server and on this device.' }[st];
    return `<h2>${head}</h2><p class="muted" style="margin:.4rem 0 1rem">${esc(sub)}</p>
      <div class="list"><div class="li"><span>Last synced</span><b>${D().lastSync ? fmtDT(D().lastSync) : 'Never'}</b></div><div class="li"><span>Waiting to sync</span><b class="num">${n}</b></div><div class="li"><span>Offline mode</span><b>${S.swReady ? 'Ready' : inAppBrowser() ? 'Not in this browser' : 'Getting ready…'}</b></div></div>
      ${inAppBrowser() ? `<div class="banner" style="margin-top:1rem">${ic('alert')}<div>Messenger's browser can lose saved data. Open this page in Chrome or Safari for offline use.</div></div>` : ''}
      <div class="row" style="margin-top:1rem"><button class="btn grow" data-act="force-sync-close">${ic('refresh')} Force sync</button><button class="btn ghost" data-act="close">Close</button></div>`;
  }
  function examNavSheet() {
    const items = flatExam(); const el = D().examLocal;
    return `<h2>Jump to a question</h2><div class="nav-grid" style="margin:1rem 0">${items.map((x, i) => `<button data-act="ex-go" data-i="${i}" class="${el.answers[x.id] != null ? 'ans' : ''} ${i === S.exam.cur ? 'cur' : ''} ${el.flags && el.flags[x.id] ? 'flag' : ''}">${x.no}</button>`).join('')}</div><p class="hint">Filled = answered. Yellow bar = flagged.</p><button class="btn block" style="margin-top:1rem" data-act="ex-review">Review and submit</button>`;
  }
  function examReviewSheet() {
    const items = flatExam(); const el = D().examLocal;
    const un = items.filter((x) => el.answers[x.id] == null); const fl = items.filter((x) => el.flags && el.flags[x.id]);
    return `<h2>Ready to submit?</h2><p class="muted" style="margin:.4rem 0 1rem">${un.length ? `<b>${un.length} unanswered:</b> ${un.map((x) => x.no).join(', ')}.` : 'You answered every question.'} ${fl.length ? `Flagged: ${fl.map((x) => x.no).join(', ')}.` : ''}</p><p class="small muted">You cannot take the exam again after you submit.</p>
      <div class="row" style="margin-top:1rem"><button class="btn ghost grow" data-act="close">Keep working</button><button class="btn grow" data-act="ex-submit">Submit exam</button></div>`;
  }

  /* =========================== events =========================== */
  const A = {
    'to-register'() { S.authMode = 'register'; S.reg = Object.assign({ step: 1 }, S.reg); renderAuth(); },
    'to-login'() { readReg(); S.authMode = 'login'; renderAuth(); },
    'switch-user'() { S.switchUser = true; renderAuth(); },
    'pick-group'(t) { readReg(); S.reg.group = t.dataset.v; renderRegister(); },
    'reg-back'() { readReg(); S.reg.step = Math.max(1, S.reg.step - 1); renderRegister(); },
    'login'() {}, 'reg-next'() {},
    'sync-sheet'() { openSheet(syncSheet()); },
    'force-sync'() { toast('Syncing…'); doSync({ force: true }); },
    'force-sync-close'() { closeSheet(); toast('Syncing…'); doSync({ force: true }); },
    'close'() { closeSheet(); },
    'install'() { if (S.deferred) { S.deferred.prompt(); S.deferred = null; } },
    'q-pick'(t) { const p = S.quiz.items[S.quiz.i]; if (p.checked) return; p.sel = Number(t.dataset.i); route(true); },
    'q-toggle'(t) { const p = S.quiz.items[S.quiz.i]; if (p.checked) return; const i = Number(t.dataset.i); p.sel = p.sel.includes(i) ? p.sel.filter((x) => x !== i) : p.sel.concat(i); route(true); },
    'q-tok'(t) { const p = S.quiz.items[S.quiz.i]; p.built.push(Number(t.dataset.v)); route(true); },
    'q-untok'(t) { const p = S.quiz.items[S.quiz.i]; if (p.checked) return; p.built.splice(Number(t.dataset.pos), 1); route(true); },
    'q-reset'() { S.quiz.items[S.quiz.i].built = []; route(true); },
    'q-check'() { const p = S.quiz.items[S.quiz.i]; p.checked = true; p.ok = evalItem(p); route(true); },
    'q-next'() { const Q = S.quiz; if (Q.i === Q.items.length - 1) finishQuiz(); else Q.i++; route(); },
    'q-again'() { const cid = S.quiz.cid; S.quiz = null; route(); },
    'q-exit'() { const c = S.quiz && S.quiz.cid; S.quiz = null; location.hash = c && c !== 'mixed' ? '#/learn/' + c : '#/learn'; },
    'exam-start'(t) { startExam(t); },
    'ex-pick'(t) { exAnswer(Number(t.dataset.i)); },
    'ex-next'() { S.exam.cur++; route(); window.scrollTo(0, 0); },
    'ex-prev'() { S.exam.cur--; route(); window.scrollTo(0, 0); },
    'ex-flag'() { const el = D().examLocal; const it = flatExam()[S.exam.cur]; el.flags = el.flags || {}; el.flags[it.id] = !el.flags[it.id]; saveSoon(); route(true); },
    'ex-nav'() { openSheet(examNavSheet()); },
    'ex-go'(t) { S.exam.cur = Number(t.dataset.i); closeSheet(); route(); window.scrollTo(0, 0); },
    'ex-review'() { openSheet(examReviewSheet()); },
    'ex-submit'() { finishExam(); },
    'save-name'() { saveName(); },
    'save-pin'() { savePin(); },
    'theme'(t) { const v = t.dataset.v === 'light' ? 'light' : t.dataset.v === 'dark' ? 'dark' : 'auto'; KV.set('theme', v); U.applyTheme(v); },
    'logout'() { save(); clearInterval(timerI); S.id = null; S.pin = null; S.data = null; S.quiz = null; S.switchUser = false; S.authMode = 'login'; location.hash = ''; renderAuth(); }
  };
  function onClick(e) {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const a = t.dataset.act;
    if (a === 'login' || a === 'reg-next') return; // handled by form submit
    if (A[a]) { e.preventDefault(); A[a](t, e); }
  }
  function onChange(e) {
    const s = e.target.closest('[data-sel]');
    if (s && S.quiz) { const p = S.quiz.items[S.quiz.i]; p.vals[Number(s.dataset.sel)] = Number(s.value); route(true); }
  }
  function onInput() {}

  boot();
})();
