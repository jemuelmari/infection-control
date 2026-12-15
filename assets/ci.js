/* Clinical Instructor page. */
(function () {
  const { esc, $, $$, api, ic, fmtDT, fmtDate, gradeText, listName, fullName, toast, transmute, isPass, KV } = U;
  const CON = window.NCM.concepts;
  const SECTIONS = ['1-A', '1-B', '1-C', '1-D', '1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7'];
  const GROUPS = ['Group 1', 'Group 2', 'Group 3', 'Group 4'];
  const root = $('#app');
  const C = { token: null, ci: null, tab: 'overview', roster: null, f: { section: '', group: '', q: '', status: '', view: 'roster' }, drawer: null, printSel: new Set(), pf: { section: '', group: '' }, pdfUrl: null, pdfBlob: null, docxList: null, audit: null, cis: null, busy: false };

  /* ------------------------------ api ------------------------------ */
  async function call(action, body) {
    try { const j = await api(action, Object.assign({ token: C.token }, body || {})); return j.data; }
    catch (e) {
      if (e.code === 'auth') { logout('Your session ended. Log in again.'); throw e; }
      throw e;
    }
  }
  const errMsg = (e) => (e.offline ? 'Could not reach the server. Check your internet connection.' : e.message || 'Something went wrong.');
  function saveSession() { localStorage.setItem('ncm-ci', JSON.stringify({ token: C.token, ci: C.ci, exp: Date.now() + 11 * 3600 * 1000 })); }
  function logout(msg) { localStorage.removeItem('ncm-ci'); C.token = null; C.roster = null; closeAll(); authView('login', msg); }

  /* ------------------------------ auth ------------------------------ */
  function authShell(inner) {
    root.innerHTML = `<div class="authbox"><div class="card"><div class="brandline"><img src="assets/logo-tsu.png" alt="" /><div><h2>Clinical Instructor</h2><div class="muted small">NCM 103 Infection Control</div></div></div>${inner}</div></div>`;
  }
  async function boot() {
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
    root.addEventListener('click', onClick); root.addEventListener('submit', onSubmit); root.addEventListener('change', onChange); root.addEventListener('input', onInput);
    if (!U.C.apiUrl) return authShell('<div class="banner bad">The app is not connected to its server. Open config.js and paste the Apps Script web app URL.</div>');
    const s = JSON.parse(localStorage.getItem('ncm-ci') || 'null');
    if (s && s.exp > Date.now()) { C.token = s.token; C.ci = s.ci; try { await loadRoster(); return shell(); } catch (e) { if (!e.offline) logout(); else authShell(`<div class="banner bad">${esc(errMsg(e))}</div><button class="btn" data-act="retry">Try again</button>`); return; } }
    try { const st = await api('ciStatus'); authView(st.data.needsSetup ? 'setup' : 'login'); }
    catch (e) { authShell(`<div class="banner bad">${esc(errMsg(e))}</div><button class="btn" data-act="retry">Try again</button>`); }
  }
  function authView(mode, msg) {
    const m = msg ? `<div class="banner info" role="alert">${esc(msg)}</div>` : '';
    if (mode === 'setup') return authShell(`${m}<p class="muted" style="margin-bottom:1rem">First-time setup. Run <b>startSetup</b> in Apps Script and copy the 6-digit code from the Execution log.</p>
      <form id="f-setup" autocomplete="off"><div class="field"><label>Setup code</label><input class="input num" name="code" inputmode="numeric" maxlength="6" /></div>
      <div class="field"><label>Your name (shown on printouts)</label><input class="input" name="name" placeholder="Full name with credentials" /></div>
      <div class="field"><label>Email</label><input class="input" type="email" name="email" autocomplete="username" /></div>
      <div class="field"><label>Password</label><input class="input" type="password" name="pw" autocomplete="new-password" /><div class="hint">At least 8 characters.</div></div>
      <div class="errtext" id="err"></div><button class="btn block" type="submit">Create CI account</button></form>`);
    if (mode === 'forgot') return authShell(`${m}<p class="muted" style="margin-bottom:1rem">We will email a 6-digit code to your CI email.</p><form id="f-forgot"><div class="field"><label>Email</label><input class="input" type="email" name="email" /></div><div class="errtext" id="err"></div><button class="btn block" type="submit">Send code</button></form><p class="small" style="margin-top:1rem"><a href="#" data-act="to-login">Back to log in</a></p>`);
    if (mode === 'reset') return authShell(`${m}<form id="f-reset"><div class="field"><label>Email</label><input class="input" type="email" name="email" value="${esc(C.resetEmail || '')}" /></div><div class="field"><label>6-digit code</label><input class="input num" name="code" inputmode="numeric" maxlength="6" /></div><div class="field"><label>New password</label><input class="input" type="password" name="pw" autocomplete="new-password" /></div><div class="errtext" id="err"></div><button class="btn block" type="submit">Set new password</button></form>`);
    authShell(`${m}<form id="f-login"><div class="field"><label>Email</label><input class="input" type="email" name="email" autocomplete="username" /></div><div class="field"><label>Password</label><input class="input" type="password" name="pw" autocomplete="current-password" /></div><div class="errtext" id="err"></div><button class="btn block" type="submit">Log in</button></form><p class="small" style="margin-top:1rem"><a href="#" data-act="to-forgot">Forgot password?</a></p>`);
  }
  const setErr = (m) => { const e = $('#err'); if (e) e.textContent = m || ''; };
  async function authDone(d) { C.token = d.token; C.ci = d.ci; saveSession(); await loadRoster(); shell(); }

  /* ------------------------------ data ------------------------------ */
  async function loadRoster() { C.roster = await call('ciRoster', { includeArchived: true }); C.roster.students.sort((a, b) => (a.last + a.first).localeCompare(b.last + b.first)); }
  const S = () => (C.roster ? C.roster.students : []);
  const cfg = () => (C.roster ? C.roster.config : {});
  function examLabel(s) { const e = s.exam; return e.state === 'submitted' ? `<span class="chip ${e.grade <= 3 ? 'good' : 'bad'}">${e.score}/${e.total} = ${gradeText(e.grade)}</span>` : e.state === 'inprogress' ? '<span class="chip warn">In progress</span>' : '<span class="muted">–</span>'; }
  function statusChip(s) { if (s.status === 'archived') return '<span class="chip">Archived</span>'; if (!s.hasAccount) return '<span class="chip">No account yet</span>'; if (s.locked) return '<span class="chip bad">PIN locked</span>'; return '<span class="chip good">Active</span>'; }
  function miniTape(s) { return `<span class="mt" title="${s.quizzesPassed} of 5 cleared">${CON.map((c) => `<i class="${s.quizzes[c.id] && s.quizzes[c.id].pass ? 'd' : ''}"></i>`).join('')}</span> <span class="small muted num">${s.quizzesPassed}/5</span>`; }
  function filtered() {
    const f = C.f; const q = f.q.trim().toLowerCase();
    return S().filter((s) => {
      if (s.status === 'archived' && f.status !== 'archived') return false;
      if (f.section && s.section !== f.section) return false; if (f.group && s.group !== f.group) return false;
      if (q && !(s.id.includes(q) || (s.last + ' ' + s.first).toLowerCase().includes(q))) return false;
      if (f.status === 'noacct') return !s.hasAccount; if (f.status === 'cleared') return s.quizzesPassed === 5; if (f.status === 'noexam') return s.quizzesPassed === 5 && s.exam.state !== 'submitted';
      if (f.status === 'submitted') return s.exam.state === 'submitted'; if (f.status === 'failed') return s.exam.state === 'submitted' && s.exam.grade > 3; if (f.status === 'archived') return s.status === 'archived';
      return true;
    });
  }
  const opts = (arr, cur, blank) => (blank != null ? `<option value="">${esc(blank)}</option>` : '') + arr.map((x) => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');

  /* ------------------------------ shell ------------------------------ */
  const TABS = [['overview', 'Overview', 'home'], ['roster', 'Roster and grades', 'users'], ['exam', 'Exam control', 'exam'], ['print', 'Print results', 'printer'], ['settings', 'Settings', 'cog']];
  function shell() {
    root.innerHTML = `<div class="ci"><aside class="side"><a class="brand" href="ci.html"><span class="mark">${ic('shield')}</span><span>CI page</span></a><nav aria-label="Main">${TABS.map((t) => `<button data-act="tab" data-t="${t[0]}" aria-current="${C.tab === t[0] ? 'page' : 'false'}">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}</nav>
      <div class="who"><span>${esc(C.ci.name || C.ci.email)}<br /><span style="opacity:.7">${esc(cfg().semester)}, AY ${esc(cfg().ay)}</span></span><button class="btn sm" data-act="logout">${ic('out')} Log out</button></div><p class="credit"><b>Developed by</b><br>Jemuel C. Mari, MAN, RN, LPT<br>Lecturer | Teacher V<br>College of Science, Department of Nursing</p></aside><main class="main" id="main" tabindex="-1"></main></div>`;
    render();
  }
  function render() {
    $$('.side nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.t === C.tab ? 'page' : 'false'));
    const m = $('#main'); if (!m) return;
    m.innerHTML = { overview: vOverview, roster: vRoster, exam: vExam, print: vPrint, settings: vSettings }[C.tab]();
    if (C.tab === 'print') afterPrintRender();
  }
  const head = (title, sub, right) => `<div class="pagehead"><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div><div class="row wrap">${right || ''}</div></div>`;

  /* ------------------------------ overview ------------------------------ */
  function vOverview() {
    const s = S().filter((x) => x.status !== 'archived'); const acc = s.filter((x) => x.hasAccount).length; const clr = s.filter((x) => x.quizzesPassed === 5).length;
    const sub = s.filter((x) => x.exam.state === 'submitted'); const pass = sub.filter((x) => x.exam.grade <= 3).length; const prog = s.filter((x) => x.exam.state === 'inprogress').length;
    const avg = sub.length ? (sub.reduce((a, x) => a + x.exam.score, 0) / sub.length).toFixed(1) : '–';
    const bySec = SECTIONS.map((sec) => { const l = s.filter((x) => x.section === sec); return l.length ? { sec, n: l.length, acc: l.filter((x) => x.hasAccount).length, clr: l.filter((x) => x.quizzesPassed === 5).length, sub: l.filter((x) => x.exam.state === 'submitted').length, pass: l.filter((x) => x.exam.state === 'submitted' && x.exam.grade <= 3).length } : null; }).filter(Boolean);
    const un = s.filter((x) => !x.section || !x.group).length;
    const attention = s.filter((x) => x.locked || (x.exam.state === 'submitted' && x.exam.late) || x.exam.state === 'inprogress');
    return `${head('Overview', `${esc(cfg().semester)}, Academic Year ${esc(cfg().ay)}`, `<button class="btn ghost" data-act="refresh">${ic('refresh')} Refresh</button>`)}
      <div class="tiles"><div class="tile"><b>${s.length}</b><span>Students on the roster</span></div><div class="tile"><b>${acc}</b><span>Accounts activated</span></div><div class="tile"><b>${clr}</b><span>Cleared all 5 quizzes</span></div><div class="tile"><b>${sub.length}</b><span>Exams submitted</span></div><div class="tile"><b>${pass}</b><span>Passed the exam (3.0)</span></div><div class="tile"><b>${avg}</b><span>Average exam score of 30</span></div></div>
      ${attention.length ? `<div class="card flat" style="margin-bottom:1.2rem"><h3>Needs your attention</h3><div class="pills" style="margin-top:.6rem">${attention.slice(0, 20).map((x) => `<button class="chip ${x.locked ? 'bad' : 'warn'}" data-act="open-student" data-id="${x.id}">${esc(listName(x))}: ${x.locked ? 'PIN locked' : x.exam.state === 'inprogress' ? 'exam in progress' : 'late submission'}</button>`).join('')}</div></div>` : ''}
      <h3 style="margin-bottom:.6rem">By section</h3><div class="tablewrap"><table class="t"><thead><tr><th>Section</th><th class="num">Students</th><th class="num">Accounts</th><th class="num">Cleared quizzes</th><th class="num">Exam submitted</th><th class="num">Passed</th></tr></thead><tbody>${bySec.map((r) => `<tr><td><b>${r.sec}</b></td><td class="num">${r.n}</td><td class="num">${r.acc}</td><td class="num">${r.clr}</td><td class="num">${r.sub}</td><td class="num">${r.pass}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No students yet. Import your roster in Settings, or ask students to create accounts.</td></tr>'}</tbody></table></div>
      ${un ? `<p class="hint" style="margin-top:.6rem">${un} student${un === 1 ? ' has' : 's have'} no section or group yet.</p>` : ''}`;
  }

  /* ------------------------------ roster / grades ------------------------------ */
  function vRoster() {
    const f = C.f; const list = filtered();
    const rows = f.view === 'roster' ? list.map((s) => `<tr class="click" data-act="open-student" data-id="${s.id}"><td class="num">${esc(s.id)}</td><td><b>${esc(listName(s))}</b></td><td>${esc(s.section || '–')}</td><td>${esc(s.group || '–')}</td><td>${miniTape(s)}</td><td>${examLabel(s)}</td><td>${statusChip(s)}</td></tr>`).join('')
      : list.map((s) => `<tr class="click" data-act="open-student" data-id="${s.id}"><td class="num">${esc(s.id)}</td><td><b>${esc(listName(s))}</b></td><td>${esc(s.section || '–')} / ${esc((s.group || '–').replace('Group ', 'G'))}</td>${CON.map((c) => { const q = s.quizzes[c.id]; return `<td class="c">${q ? `<span class="cellq ${q.pass ? 'p' : 'f'}">${q.score}/${q.total}</span>` : '<span class="cellq n">–</span>'}</td>`; }).join('')}<td class="c num">${s.quizzesPassed}/5</td><td class="c num">${s.exam.state === 'submitted' ? s.exam.score + '/' + s.exam.total : '–'}</td><td class="c"><b>${s.exam.state === 'submitted' ? gradeText(s.exam.grade) : '–'}</b></td><td class="small">${s.exam.state === 'submitted' ? fmtDT(s.exam.submittedAt) : '–'}</td></tr>`).join('');
    const th = f.view === 'roster' ? '<th>Student ID</th><th>Name</th><th>Section</th><th>Group</th><th>Quizzes</th><th>Exam</th><th>Account</th>' : `<th>Student ID</th><th>Name</th><th>Sec / Grp</th>${CON.map((c, i) => `<th class="c" title="${esc(c.title)}">Q${i + 1}</th>`).join('')}<th class="c">Cleared</th><th class="c">Exam</th><th class="c">Grade</th><th>Date taken</th>`;
    return `${head('Roster and grades', `${list.length} of ${S().filter((x) => x.status !== 'archived').length} students shown`, `<button class="btn ghost" data-act="export-csv">${ic('download')} Export CSV</button><button class="btn" data-act="add-student">${ic('plus')} Add student</button>`)}
      <div class="toolbar"><div class="seg" role="group" aria-label="View" style="min-width:230px"><button data-act="view" data-v="roster" aria-pressed="${f.view === 'roster'}">Roster</button><button data-act="view" data-v="grades" aria-pressed="${f.view === 'grades'}">Gradesheet</button></div>
        <select class="select" data-f="section" aria-label="Section">${opts(SECTIONS, f.section, 'All sections')}</select><select class="select" data-f="group" aria-label="Group">${opts(GROUPS, f.group, 'All groups')}</select>
        <select class="select" data-f="status" aria-label="Filter">${[['', 'Everyone'], ['noacct', 'No account yet'], ['cleared', 'Cleared all quizzes'], ['noexam', 'Cleared, exam not taken'], ['submitted', 'Exam submitted'], ['failed', 'Below passing on exam'], ['archived', 'Archived']].map((o) => `<option value="${o[0]}" ${f.status === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
        <input class="input search" data-f="q" placeholder="Search name or ID" value="${esc(f.q)}" aria-label="Search" /></div>
      <div class="tablewrap"><table class="t"><thead><tr>${th}</tr></thead><tbody>${rows || `<tr><td colspan="9" class="empty">No students match these filters.</td></tr>`}</tbody></table></div>
      <p class="hint" style="margin-top:.6rem">Quiz cells show the best score of 5. A quiz is cleared at 3 of 5 (grade 2.5, passing is 3.0). The exam grade uses the 30-item column of the TSU transmutation table.</p>`;
  }
  function exportCsv() {
    const list = filtered(); const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const hdr = ['Student ID', 'Last name', 'First name', 'MI', 'Section', 'Group', ...CON.map((c, i) => 'Quiz ' + (i + 1) + ' best'), 'Quizzes cleared', 'Exam set', 'Exam score', 'Exam total', 'Transmuted grade', 'Date taken', 'Semester', 'Academic year'];
    const rows = list.map((s) => [s.id, s.last, s.first, s.mi, s.section, s.group, ...CON.map((c) => (s.quizzes[c.id] ? s.quizzes[c.id].score + '/' + s.quizzes[c.id].total : '')), s.quizzesPassed, s.exam.set || s.examSet || '', s.exam.state === 'submitted' ? s.exam.score : '', s.exam.state === 'submitted' ? s.exam.total : '', s.exam.state === 'submitted' ? gradeText(s.exam.grade) : '', s.exam.state === 'submitted' ? fmtDT(s.exam.submittedAt) : '', cfg().semester, cfg().ay]);
    const text = '﻿' + [hdr].concat(rows).map((r) => r.map((v, i) => (i === 0 ? '="' + v + '"' : q(v))).join(',')).join('\r\n');
    download(new Blob([text], { type: 'text/csv;charset=utf-8' }), 'NCM103_gradesheet_' + (C.f.section || 'all') + '_' + (C.f.group || 'all').replace(/\s/g, '') + '.csv');
  }
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }

  /* ------------------------------ drawer / student ------------------------------ */
  async function openStudent(id) {
    try { const s = await call('ciStudent', { id }); C.drawer = { s, edit: false }; drawer(); } catch (e) { if (e.code !== 'auth') toast(errMsg(e)); }
  }
  function drawer() {
    closeDrawerEl(); const { s, edit } = C.drawer;
    const q = CON.map((c, i) => { const b = s.quizzes[c.id]; return `<tr><td>${i + 1}. ${esc(c.title)}</td><td class="c">${b ? `<span class="cellq ${b.pass ? 'p' : 'f'}">${b.score}/${b.total}</span>` : '–'}</td><td class="c">${b ? gradeText(b.grade) : '–'}</td><td class="c">${b ? b.attempts : 0}</td><td>${b ? (b.pass ? '<span class="chip good">Cleared</span>' : '<span class="chip bad">Retake</span>') : '<span class="chip">Not taken</span>'}</td></tr>`; }).join('');
    const ex = s.exam;
    const exBlock = ex.state === 'submitted' ? `<dl class="kv"><dt>Score</dt><dd>${ex.score} of ${ex.total}</dd><dt>Transmuted grade</dt><dd>${gradeText(ex.grade)} ${ex.grade <= 3 ? '<span class="chip good">Passed</span>' : '<span class="chip bad">Below passing</span>'}</dd><dt>Exam set</dt><dd>Set ${esc(ex.set)}</dd><dt>Date taken</dt><dd>${fmtDT(ex.submittedAt)}</dd><dt>Started</dt><dd>${fmtDT(ex.startedAt)}</dd>${ex.late ? '<dt>Flag</dt><dd><span class="chip warn">Submitted after the time limit</span></dd>' : ''}</dl>`
      : ex.state === 'inprogress' ? `<p>Exam in progress (Set ${esc(ex.set)}), started ${fmtDT(ex.startedAt)}.</p>` : `<p class="muted">Not taken yet. Assigned set: <b>Set ${esc(s.examSet)}</b>.</p>`;
    const att = (s.attempts || []).slice(0, 12).map((a) => `<tr><td>${fmtDT(a.takenAt)}</td><td>${esc(SH(a.concept))}</td><td class="c">${a.score}/${a.total}</td><td class="c">${gradeText(a.grade)}</td></tr>`).join('');
    const editForm = edit ? `<form id="f-edit" class="card" autocomplete="off"><h3>Edit details</h3>
      <div class="grid2" style="margin-top:.8rem"><div class="field"><label>Last name</label><input class="input" name="last" value="${esc(s.last)}" /></div><div class="field"><label>First name</label><input class="input" name="first" value="${esc(s.first)}" /></div></div>
      <div class="grid2"><div class="field"><label>Middle initial</label><input class="input" name="mi" maxlength="3" value="${esc(s.mi)}" /></div><div class="field"><label>Exam set</label><select class="select" name="examSet" ${ex.state !== 'none' ? 'disabled' : ''}>${opts(['A', 'B', 'C', 'D'], s.examSet)}</select></div></div>
      <div class="grid2"><div class="field"><label>Section</label><select class="select" name="section">${opts(SECTIONS, s.section, 'Not set')}</select></div><div class="field"><label>Group</label><select class="select" name="group">${opts(GROUPS, s.group, 'Not set')}</select></div></div>
      <div class="field"><label>Student ID</label><input class="input num" name="newId" inputmode="numeric" value="${esc(s.id)}" /><div class="hint">Numbers only. If you change it, the student must create the account again with a new PIN. Their quiz and exam records move to the new ID.</div></div>
      <div class="errtext" id="err"></div><div class="row"><button class="btn" type="submit">Save changes</button><button class="btn ghost" type="button" data-act="edit-off">Cancel</button></div></form>` : '';
    const d = document.createElement('div'); d.className = 'drawer-scrim'; d.id = 'drawer';
    d.innerHTML = `<aside class="drawer" role="dialog" aria-label="Student gradesheet"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h2>${esc(listName(s))}</h2><p class="muted num">ID ${esc(s.id)}</p><div class="pills" style="margin-top:.4rem"><span class="chip">${esc(s.section || 'No section')}</span><span class="chip">${esc(s.group || 'No group')}</span>${statusChip(s)}</div></div><button class="iconbtn" data-act="close-drawer" aria-label="Close">${ic('x')}</button></div>
      <div class="row wrap" style="margin-top:1rem"><button class="btn sm ghost" data-act="edit-on">${ic('edit')} Edit details</button><button class="btn sm ghost" data-act="reset-pin">${ic('key')} Reset PIN</button><button class="btn sm ghost" data-act="print-gradesheet">${ic('printer')} Print gradesheet</button><button class="btn sm ghost" data-act="archive">${s.status === 'archived' ? 'Restore' : 'Archive'}</button></div>
      ${editForm}
      <div class="card"><h3>Concept quizzes</h3><div class="tablewrap" style="margin-top:.7rem;border:0"><table class="t"><thead><tr><th>Concept</th><th class="c">Best</th><th class="c">Grade</th><th class="c">Tries</th><th>Status</th></tr></thead><tbody>${q}</tbody></table></div><p class="hint" style="margin-top:.5rem">Lessons read: ${s.reads} of 5</p></div>
      <div class="card"><h3>Evaluation exam</h3><div style="margin-top:.7rem">${exBlock}</div><div class="row wrap" style="margin-top:1rem">${ex.state === 'submitted' ? `<button class="btn sm" data-act="print-exam">${ic('printer')} Print exam result</button>` : ''}${ex.state !== 'none' ? '<button class="btn sm danger" data-act="reset-exam">Reset exam attempt</button>' : ''}</div></div>
      <div class="card"><h3>Quiz attempts</h3>${att ? `<div class="tablewrap" style="margin-top:.7rem;border:0"><table class="t"><thead><tr><th>When</th><th>Concept</th><th class="c">Score</th><th class="c">Grade</th></tr></thead><tbody>${att}</tbody></table></div>` : '<p class="muted" style="margin-top:.5rem">No attempts yet.</p>'}</div></aside>`;
    d.addEventListener('click', (e) => { if (e.target === d) closeDrawerEl(); });
    root.appendChild(d);
  }
  const SH = (cid) => (CON.find((c) => c.id === cid) || {}).title || cid;
  function closeDrawerEl() { const d = $('#drawer'); if (d) d.remove(); }
  function modal(html) { closeModal(); const m = document.createElement('div'); m.className = 'scrim modal'; m.id = 'modal'; m.style.zIndex = 70; m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.addEventListener('click', (e) => { if (e.target === m) closeModal(); }); root.appendChild(m); const i = $('input,textarea,select,button', m); if (i) i.focus(); }
  function closeModal() { const m = $('#modal'); if (m) m.remove(); }
  function closeAll() { closeModal(); closeDrawerEl(); C.drawer = null; }
  async function refreshAfterEdit(id) { await loadRoster(); render(); if (id) await openStudent(id); }

  function gradesheetHtml(s) {
    const rows = CON.map((c, i) => { const b = s.quizzes[c.id]; return `<tr><td>${i + 1}. ${esc(c.title)}</td><td>${b ? b.score + ' / ' + b.total : '–'}</td><td>${b ? gradeText(b.grade) : '–'}</td><td>${b ? b.attempts : 0}</td><td>${b ? (b.pass ? 'Cleared' : 'Retake') : 'Not taken'}</td></tr>`; }).join('');
    const ex = s.exam;
    return `<div style="text-align:center"><b>TARLAC STATE UNIVERSITY</b><br />College of Science, Department of Nursing<br /><b>NCM 103 Infection Control: Student gradesheet</b><br />${esc(cfg().semester)}, Academic Year ${esc(cfg().ay)}</div>
      <table><tr><th>Name</th><td>${esc(listName(s))}</td><th>Student ID</th><td>${esc(s.id)}</td></tr><tr><th>Section / Group</th><td>${esc(s.section)} / ${esc(s.group)}</td><th>Clinical Instructor</th><td>${esc(cfg().ciName || C.ci.name || '')}</td></tr></table>
      <table><tr><th>Concept quiz</th><th>Best score</th><th>Grade</th><th>Tries</th><th>Status</th></tr>${rows}</table>
      <table><tr><th>Evaluation exam</th><th>Score</th><th>Transmuted grade</th><th>Set</th><th>Date taken</th></tr><tr><td>30 items</td><td>${ex.state === 'submitted' ? ex.score + ' / ' + ex.total : 'Not taken'}</td><td>${ex.state === 'submitted' ? gradeText(ex.grade) : '–'}</td><td>${esc(ex.set || s.examSet || '')}</td><td>${ex.state === 'submitted' ? fmtDT(ex.submittedAt) : '–'}</td></tr></table>
      <p style="margin-top:30pt">Checked by: <b>${esc(cfg().ciName || C.ci.name || '____________________')}</b>, Clinical Instructor</p>`;
  }

  /* ------------------------------ exam control ------------------------------ */
  function vExam() {
    const open = new Set(C.roster.examOpen || []); const s = S().filter((x) => x.status !== 'archived');
    const cnt = (sec, g) => s.filter((x) => x.section === sec && x.group === g);
    const rows = SECTIONS.map((sec) => { const all = GROUPS.every((g) => open.has(sec + '|' + g)); return `<tr><td><div class="row"><span>${sec}</span><button class="btn sm ghost" data-act="open-row" data-sec="${sec}" data-open="${!all}" style="margin-left:auto">${all ? 'Close all' : 'Open all'}</button></div></td>${GROUPS.map((g) => { const l = cnt(sec, g); const subm = l.filter((x) => x.exam.state === 'submitted').length; return `<td><button class="switch" data-act="toggle-exam" data-sec="${sec}" data-g="${g}" aria-pressed="${open.has(sec + '|' + g)}" aria-label="${sec} ${g} exam open"></button><span class="cnt">${l.length} students${l.length ? ', ' + subm + ' done' : ''}</span></td>`; }).join('')}</tr>`; }).join('');
    const prog = s.filter((x) => x.exam.state === 'inprogress');
    return `${head('Exam control', 'Open the exam for each section and group. Students also need all five quizzes cleared' + (cfg().requireQuizzes ? '.' : ' (this rule is off in Settings).'), `<button class="btn ghost" data-act="open-all" data-open="true">Open all</button><button class="btn ghost" data-act="open-all" data-open="false">Close all</button>`)}
      <div class="tablewrap"><table class="matrix"><thead><tr><th>Section</th>${GROUPS.map((g) => `<th>${g}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      <div class="banner info" style="margin-top:1rem">${ic('info')}<div>Time limit: <b>${cfg().timeLimitMin ? cfg().timeLimitMin + ' minutes' : 'none'}</b>. Each student gets one attempt. Change the limit in Settings. To allow a retake after a crash, open the student and choose Reset exam attempt.</div></div>
      <h3 style="margin:1.4rem 0 .6rem">Taking the exam now</h3>${prog.length ? `<div class="pills">${prog.map((x) => `<button class="chip warn" data-act="open-student" data-id="${x.id}">${esc(listName(x))}, ${esc(x.section)}</button>`).join('')}</div>` : '<p class="muted">Nobody has an exam in progress. Tap Refresh on Overview to update.</p>'}`;
  }

  /* ------------------------------ print ------------------------------ */
  function printCandidates() { return S().filter((s) => s.exam.state === 'submitted' && s.status !== 'archived' && (!C.pf.section || s.section === C.pf.section) && (!C.pf.group || s.group === C.pf.group)); }
  function vPrint() {
    const list = printCandidates(); const n = C.printSel.size;
    return `${head('Print exam results', 'Long bond paper (8.5 x 13 in). Pick students, preview, then download as PDF or Word or print.')}
      <div class="printgrid"><div><div class="card flat"><div class="toolbar" style="margin-bottom:.6rem"><select class="select" data-pf="section" aria-label="Section">${opts(SECTIONS, C.pf.section, 'All sections')}</select><select class="select" data-pf="group" aria-label="Group">${opts(GROUPS, C.pf.group, 'All groups')}</select></div>
        <div class="row" style="justify-content:space-between;margin-bottom:.4rem"><b>${list.length} submitted</b><button class="btn sm ghost" data-act="pick-all">${list.every((s) => C.printSel.has(s.id)) && list.length ? 'Clear all' : 'Select all'}</button></div>
        <div class="picklist" id="picklist">${list.map((s) => `<label><input type="checkbox" data-pick="${s.id}" ${C.printSel.has(s.id) ? 'checked' : ''} /><span class="grow"><b>${esc(listName(s))}</b><br /><span class="small muted">${esc(s.section)}, ${esc(s.group)}, taken ${fmtDT(s.exam.submittedAt)}</span></span><span class="chip ${s.exam.grade <= 3 ? 'good' : 'bad'}">${gradeText(s.exam.grade)}</span></label>`).join('') || '<div class="empty">No submitted exams for this filter.</div>'}</div>
        <div class="field" style="margin-top:1rem"><label for="ciname">Clinical Instructor name (printed on the result)</label><input id="ciname" class="input" value="${esc(C.ciName != null ? C.ciName : cfg().ciName || C.ci.name || '')}" placeholder="Name, credentials" /></div>
        <label class="row" style="gap:.6rem;margin-bottom:1rem"><input type="checkbox" id="rat" style="width:20px;height:20px" ${C.rat ? 'checked' : ''} /><span>Include the rationale for each question</span></label>
        <button class="btn block" data-act="preview" ${n ? '' : 'disabled'}>${ic('eye')} Preview ${n ? n + ' result' + (n === 1 ? '' : 's') : ''}</button></div></div>
        <div id="prev">${C.pdfUrl ? previewHtml() : '<div class="card flat empty">' + ic('printer') + '<p style="margin-top:.6rem">Select students and choose Preview. The preview shows exactly what will print.</p></div>'}</div></div>`;
  }
  function previewHtml() {
    return `<div class="row wrap" style="margin-bottom:.7rem"><button class="btn" data-act="do-print">${ic('printer')} Print</button><button class="btn ghost" data-act="dl-pdf">${ic('download')} Download PDF</button><button class="btn ghost" data-act="dl-docx">${ic('download')} Download Word</button><span class="muted small">${C.docxList.length} result${C.docxList.length === 1 ? '' : 's'}</span></div><iframe class="preview" id="pdfframe" title="Print preview" src="${C.pdfUrl}"></iframe>`;
  }
  function afterPrintRender() {}
  async function makePreview() {
    const ids = Array.from(C.printSel); if (!ids.length) return;
    const btn = $('[data-act="preview"]'); btn.disabled = true; const old = btn.innerHTML;
    try {
      const list = [];
      for (let i = 0; i < ids.length; i++) { btn.textContent = `Loading ${i + 1} of ${ids.length}…`; list.push(await call('ciExamDetail', { id: ids[i] })); }
      const order = S().map((s) => s.id); list.sort((a, b) => order.indexOf(a.profile.id) - order.indexOf(b.profile.id));
      btn.textContent = 'Building preview…';
      C.ciName = ($('#ciname') || {}).value; C.rat = ($('#rat') || {}).checked;
      C.po = { ciName: C.ciName, rationale: !!C.rat, semester: cfg().semester, ay: cfg().ay };
      C.docxList = list;
      C.pdfBlob = await Printer.buildPdf(list, C.po);
      if (C.pdfUrl) URL.revokeObjectURL(C.pdfUrl);
      C.pdfUrl = URL.createObjectURL(C.pdfBlob);
      render();
    } catch (e) { if (e.code !== 'auth') { toast(errMsg(e)); btn.disabled = false; btn.innerHTML = old; } }
  }
  const fileBase = () => { const l = C.docxList; const nm = (s) => String(s).replace(/[^A-Za-z0-9]+/g, '_'); return l.length === 1 ? 'NCM103_Eval_Exam_' + nm(l[0].profile.last) + '_' + l[0].profile.id : 'NCM103_Eval_Exam_results_' + l.length + '_students'; };

  /* ------------------------------ settings ------------------------------ */
  function vSettings() {
    const c = cfg();
    return `${head('Settings')}
      <form id="f-cfg" class="card" autocomplete="off"><h3>Course details</h3><p class="hint">These fill the gradesheet and printed results.</p>
        <div class="grid2" style="margin-top:.8rem"><div class="field"><label>Semester</label><input class="input" name="semester" value="${esc(c.semester)}" /></div><div class="field"><label>Academic year</label><input class="input" name="ay" value="${esc(c.ay)}" /></div></div>
        <div class="field"><label>Clinical Instructor name for printouts</label><input class="input" name="ciName" value="${esc(c.ciName)}" placeholder="Name, credentials" /></div>
        <h3 style="margin-top:1.2rem">Exam rules</h3>
        <div class="grid2" style="margin-top:.8rem"><div class="field"><label>Time limit (minutes, 0 for none)</label><input class="input num" name="timeLimitMin" inputmode="numeric" value="${esc(c.timeLimitMin)}" /></div><div class="field"><label>Quizzes needed before the exam</label><select class="select" name="requireQuizzes"><option value="true" ${c.requireQuizzes ? 'selected' : ''}>All five cleared</option><option value="false" ${!c.requireQuizzes ? 'selected' : ''}>Not required</option></select></div></div>
        <h3 style="margin-top:1.2rem">Student accounts</h3>
        <div class="grid2" style="margin-top:.8rem"><div class="field"><label>Who can create an account</label><select class="select" name="regMode"><option value="open" ${c.regMode === 'open' ? 'selected' : ''}>Anyone with a valid ID</option><option value="roster" ${c.regMode === 'roster' ? 'selected' : ''}>Only students on my roster</option></select></div>
        <div class="grid2"><div class="field"><label>ID digits, min</label><input class="input num" name="idMin" inputmode="numeric" value="${esc(c.idMin)}" /></div><div class="field"><label>max</label><input class="input num" name="idMax" inputmode="numeric" value="${esc(c.idMax)}" /></div></div></div>
        <div class="errtext" id="err"></div><button class="btn" type="submit">Save settings</button></form>
      <div class="card" style="margin-top:1.2rem"><h3>Import roster</h3><p class="hint" style="margin:.3rem 0 .8rem">Paste one student per line: <b>ID, last name, first name, middle initial, section, group</b>. Section and group can be left empty. Students on the roster get their name, section and group filled in when they create their account.</p>
        <textarea class="csvbox" id="csv" placeholder="2026012345, dela Cruz, Ana, B, 1-A, Group 1"></textarea><div class="row" style="margin-top:.7rem"><button class="btn" data-act="import">Import roster</button></div><div id="imp-out" style="margin-top:.8rem"></div></div>
      <div class="card" style="margin-top:1.2rem"><h3>CI accounts</h3><div id="cis"><button class="btn ghost sm" style="margin-top:.6rem" data-act="load-cis">Show accounts</button></div></div>
      <div class="card" style="margin-top:1.2rem"><h3>Activity log</h3><p class="hint">Name and ID edits, PIN resets, exam opens and resets.</p><div id="audit"><button class="btn ghost sm" style="margin-top:.6rem" data-act="load-audit">Show recent activity</button></div></div>`;
  }
  function parseCsv(text) {
    return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[,\t]/).map((x) => x.trim().replace(/^"|"$/g, ''))).filter((r) => /\d/.test(r[0])).map((r) => ({ id: r[0].replace(/\D/g, ''), last: r[1] || '', first: r[2] || '', mi: r[3] || '', section: r[4] || '', group: r[5] ? (/^\d$/.test(r[5]) ? 'Group ' + r[5] : r[5]) : '' }));
  }

  /* ------------------------------ events ------------------------------ */
  async function withBtn(t, fn) { const o = t.innerHTML; t.disabled = true; try { await fn(); } finally { if (t.isConnected) { t.disabled = false; t.innerHTML = o; } } }
  const A = {
    retry() { boot(); },
    'to-forgot'() { authView('forgot'); }, 'to-login'() { authView('login'); },
    logout() { logout(); },
    tab(t) { C.tab = t.dataset.t; closeAll(); render(); window.scrollTo(0, 0); },
    async refresh(t) { await withBtn(t, async () => { await loadRoster(); render(); toast('Updated'); }); },
    view(t) { C.f.view = t.dataset.v; render(); },
    'export-csv'() { exportCsv(); },
    'open-student'(t) { openStudent(t.dataset.id); },
    'close-drawer'() { closeDrawerEl(); C.drawer = null; },
    'edit-on'() { C.drawer.edit = true; drawer(); }, 'edit-off'() { C.drawer.edit = false; drawer(); },
    'add-student'() { modal(`<h2>Add student</h2><form id="f-add" autocomplete="off" style="margin-top:1rem"><div class="field"><label>Student ID</label><input class="input num" name="id" inputmode="numeric" /></div><div class="grid2"><div class="field"><label>Last name</label><input class="input" name="last" /></div><div class="field"><label>First name</label><input class="input" name="first" /></div></div><div class="grid2"><div class="field"><label>Middle initial</label><input class="input" name="mi" maxlength="3" /></div><div class="field"><label>Section</label><select class="select" name="section">${opts(SECTIONS, '', 'Not set')}</select></div></div><div class="field"><label>Group</label><select class="select" name="group">${opts(GROUPS, '', 'Not set')}</select></div><div class="errtext" id="merr"></div><div class="row"><button class="btn grow" type="submit">Add to roster</button><button class="btn ghost" type="button" data-act="close-modal">Cancel</button></div></form>`); },
    'close-modal'() { closeModal(); },
    'reset-pin'() { const s = C.drawer.s; modal(`<h2>Reset PIN</h2><p class="muted" style="margin:.4rem 0 1rem">Set a new 4-digit PIN for ${esc(fullName(s))}. Tell the student their new PIN. It also clears a lockout.</p><form id="f-pin"><div class="field"><label>New PIN</label><input class="input num" name="pin" inputmode="numeric" maxlength="4" /></div><div class="errtext" id="merr"></div><div class="row"><button class="btn grow" type="submit">Save PIN</button><button class="btn ghost" type="button" data-act="close-modal">Cancel</button></div></form>`); },
    'reset-exam'() { const s = C.drawer.s; modal(`<h2>Reset exam attempt</h2><p class="muted" style="margin:.4rem 0 1rem">This clears ${esc(fullName(s))}'s attempt so they can take the exam again. The old attempt is kept in the archive sheet.</p><form id="f-rex"><div class="field"><label>Reason (required)</label><input class="input" name="reason" placeholder="Example: phone crashed during the exam" /></div><div class="errtext" id="merr"></div><div class="row"><button class="btn danger grow" type="submit">Reset attempt</button><button class="btn ghost" type="button" data-act="close-modal">Cancel</button></div></form>`); },
    async archive() { const s = C.drawer.s; const arch = s.status !== 'archived'; if (arch && !confirm('Archive ' + listName(s) + '? They will no longer be able to log in.')) return; try { await call('ciArchive', { id: s.id, archived: arch }); toast(arch ? 'Archived' : 'Restored'); await refreshAfterEdit(s.id); } catch (e) { toast(errMsg(e)); } },
    'print-gradesheet'() { $('#print-area').innerHTML = gradesheetHtml(C.drawer.s); window.print(); },
    'print-exam'() { const id = C.drawer.s.id; C.printSel = new Set([id]); C.pf = { section: '', group: '' }; C.pdfUrl = null; closeAll(); C.tab = 'print'; render(); makePreview(); },
    async 'toggle-exam'(t) { const open = t.getAttribute('aria-pressed') !== 'true'; try { const r = await call('ciExamOpen', { section: t.dataset.sec, group: t.dataset.g, open }); C.roster.examOpen = r.examOpen; render(); } catch (e) { toast(errMsg(e)); } },
    async 'open-row'(t) { try { const r = await call('ciExamOpen', { section: t.dataset.sec, group: 'all', open: t.dataset.open === 'true' }); C.roster.examOpen = r.examOpen; render(); } catch (e) { toast(errMsg(e)); } },
    async 'open-all'(t) { const o = t.dataset.open === 'true'; if (o && !confirm('Open the exam for every section and group?')) return; try { const r = await call('ciExamOpen', { section: 'all', group: 'all', open: o }); C.roster.examOpen = r.examOpen; render(); } catch (e) { toast(errMsg(e)); } },
    'pick-all'() { const l = printCandidates(); const all = l.length && l.every((s) => C.printSel.has(s.id)); l.forEach((s) => (all ? C.printSel.delete(s.id) : C.printSel.add(s.id))); const k = ($('#ciname') || {}).value; if (k != null) C.ciName = k; C.rat = ($('#rat') || {}).checked; render(); },
    preview() { makePreview(); },
    'do-print'() { const f = $('#pdfframe'); try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.open(C.pdfUrl, '_blank'); } },
    'dl-pdf'() { download(C.pdfBlob, fileBase() + '.pdf'); },
    async 'dl-docx'(t) { await withBtn(t, async () => { t.textContent = 'Building Word file…'; const b = await Printer.buildDocx(C.docxList, C.po); download(b, fileBase() + '.docx'); }); },
    async import(t) { const rows = parseCsv($('#csv').value); if (!rows.length) { $('#imp-out').innerHTML = '<div class="banner bad">No valid lines found. Each line needs a numeric student ID first.</div>'; return; } await withBtn(t, async () => { try { const r = await call('ciImport', { rows }); await loadRoster(); $('#imp-out').innerHTML = `<div class="banner good">${ic('check')}<div>${r.added} added, ${r.updated} updated${r.skipped.length ? `, ${r.skipped.length} skipped` : ''}.</div></div>${r.skipped.length ? `<ul class="small">${r.skipped.map((x) => `<li>Line ${x.row} (${esc(x.id)}): ${esc(x.reason)}</li>`).join('')}</ul>` : ''}`; } catch (e) { $('#imp-out').innerHTML = `<div class="banner bad">${esc(errMsg(e))}</div>`; } }); },
    async 'load-cis'(t) { try { const l = await call('ciList'); $('#cis').innerHTML = `<ul style="padding-left:1.2rem">${l.map((x) => `<li>${esc(x.name || '')} <span class="muted">${esc(x.email)}</span></li>`).join('')}</ul><form id="f-addci" class="grid2" style="margin-top:.8rem"><input class="input" name="name" placeholder="Name" /><input class="input" type="email" name="email" placeholder="Email" /><input class="input" type="password" name="pw" placeholder="Temporary password (8+ characters)" /><button class="btn" type="submit">Add CI account</button></form><div class="errtext" id="cerr"></div>`; } catch (e) { toast(errMsg(e)); } },
    async 'load-audit'() { try { const l = await call('ciAudit', { limit: 150 }); $('#audit').innerHTML = `<div class="tablewrap" style="margin-top:.7rem;max-height:420px"><table class="t"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>${l.map((r) => `<tr class="logrow"><td>${fmtDT(r.ts)}</td><td>${esc(r.actor)}</td><td>${esc(r.action)}</td><td>${esc(r.target)}</td><td>${esc(r.detail)}</td></tr>`).join('')}</tbody></table></div>`; } catch (e) { toast(errMsg(e)); } }
  };
  function onClick(e) { const t = e.target.closest('[data-act]'); if (!t) return; const a = t.dataset.act; if (A[a]) { e.preventDefault(); A[a](t, e); } }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.f) { C.f[t.dataset.f] = t.value; render(); }
    if (t.dataset.pf) { C.pf[t.dataset.pf] = t.value; const k = ($('#ciname') || {}).value; if (k != null) C.ciName = k; C.rat = ($('#rat') || {}).checked; render(); }
    if (t.dataset.pick) { t.checked ? C.printSel.add(t.dataset.pick) : C.printSel.delete(t.dataset.pick); const n = C.printSel.size; const b = $('[data-act="preview"]'); if (b) { b.disabled = !n; b.innerHTML = `${ic('eye')} Preview ${n ? n + ' result' + (n === 1 ? '' : 's') : ''}`; } }
  }
  let qT; function onInput(e) { const t = e.target; if (t.dataset.f === 'q') { C.f.q = t.value; clearTimeout(qT); qT = setTimeout(() => { const pos = t.selectionStart; render(); const n = $('[data-f="q"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 200); } }
  async function onSubmit(e) {
    e.preventDefault(); const f = e.target; const id = f.id; const v = (n) => (f.elements[n] ? f.elements[n].value : '');
    const btn = $('button[type=submit]', f); const busy = (fn) => withBtn(btn, fn);
    if (id === 'f-login') return busy(async () => { try { await authDone(await api('ciLogin', { email: v('email'), password: v('pw') }).then((j) => j.data)); } catch (x) { setErr(errMsg(x)); } });
    if (id === 'f-setup') return busy(async () => { try { await authDone(await api('ciSetup', { setupCode: v('code'), email: v('email'), password: v('pw'), name: v('name') }).then((j) => j.data)); } catch (x) { setErr(errMsg(x)); } });
    if (id === 'f-forgot') return busy(async () => { try { await api('ciForgot', { email: v('email') }); C.resetEmail = v('email'); authView('reset', 'If that email has a CI account, a code is on its way.'); } catch (x) { setErr(errMsg(x)); } });
    if (id === 'f-reset') return busy(async () => { try { await authDone(await api('ciReset', { email: v('email'), code: v('code'), password: v('pw') }).then((j) => j.data)); } catch (x) { setErr(errMsg(x)); } });
    if (id === 'f-edit') return busy(async () => {
      const s = C.drawer.s; const fields = { last: v('last'), first: v('first'), mi: v('mi'), section: v('section'), group: v('group') };
      if (!f.elements.examSet.disabled) fields.examSet = v('examSet');
      const nid = v('newId').replace(/\D/g, ''); if (nid && nid !== s.id) { if (!confirm('Change the student ID to ' + nid + '? The student must create the account again with a new PIN.')) return; fields.newId = nid; }
      try { const r = await call('ciSaveStudent', { id: s.id, fields }); toast('Saved'); await refreshAfterEdit(r.id); } catch (x) { setErr(errMsg(x)); }
    });
    if (id === 'f-add') return busy(async () => { try { await call('ciSaveStudent', { fields: { id: v('id'), last: v('last'), first: v('first'), mi: v('mi'), section: v('section'), group: v('group') } }); closeModal(); toast('Student added'); await loadRoster(); render(); } catch (x) { const m = $('#merr'); if (m) m.textContent = errMsg(x); } });
    if (id === 'f-pin') return busy(async () => { try { await call('ciResetPin', { id: C.drawer.s.id, pin: v('pin') }); closeModal(); toast('PIN reset'); await refreshAfterEdit(C.drawer.s.id); } catch (x) { const m = $('#merr'); if (m) m.textContent = errMsg(x); } });
    if (id === 'f-rex') return busy(async () => { try { await call('ciResetExam', { id: C.drawer.s.id, reason: v('reason') }); closeModal(); toast('Exam attempt reset'); await refreshAfterEdit(C.drawer.s.id); } catch (x) { const m = $('#merr'); if (m) m.textContent = errMsg(x); } });
    if (id === 'f-cfg') return busy(async () => { try { const vals = {}; ['semester', 'ay', 'ciName', 'timeLimitMin', 'requireQuizzes', 'regMode', 'idMin', 'idMax'].forEach((k) => (vals[k] = v(k))); C.roster.config = await call('ciConfigSet', { values: vals }); toast('Settings saved'); shell(); } catch (x) { setErr(errMsg(x)); } });
    if (id === 'f-addci') return busy(async () => { try { await call('ciAdd', { name: v('name'), email: v('email'), password: v('pw') }); toast('CI account added'); A['load-cis'](); } catch (x) { const m = $('#cerr'); if (m) m.textContent = errMsg(x); } });
  }

  boot();
})();
