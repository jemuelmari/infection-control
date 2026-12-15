/**
 * NCM 103 Infection Control – backend (Google Apps Script).
 * Bound to a Google Sheet. Deploy as Web app: Execute as "Me", Who has access "Anyone".
 * All requests are JSON sent as text/plain (avoids CORS preflight).
 * Exam questions live in ExamData.gs (server only, never sent with answers).
 */

var SECTIONS = ['1-A', '1-B', '1-C', '1-D', '1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7'];
var GROUPS = ['Group 1', 'Group 2', 'Group 3', 'Group 4'];
var CONCEPTS = ['c1', 'c2', 'c3', 'c4', 'c5'];
var CONCEPT_NAMES = {
  c1: 'Chain of infection, body defenses and HAIs',
  c2: 'Standard and transmission-based precautions; PPE',
  c3: 'Hand hygiene and WHO 5 Moments',
  c4: 'Medical and surgical asepsis; sterile field and gloving',
  c5: 'Health care waste segregation and sharps safety'
};
var STUDENT_TOKEN_MS = 45 * 24 * 3600 * 1000;
var CI_TOKEN_MS = 12 * 3600 * 1000;
var MAX_FAILS = 5;
var LOCK_MS = 15 * 60 * 1000;

var HEADERS = {
  Config: ['key', 'value'],
  Students: ['id', 'pinHash', 'salt', 'last', 'first', 'mi', 'section', 'group', 'examSet', 'status', 'createdAt', 'updatedAt', 'nameTs', 'fails', 'lockUntil'],
  Quizzes: ['opId', 'id', 'concept', 'score', 'total', 'takenAt', 'durationSec', 'receivedAt'],
  Reads: ['id', 'concept', 'ts'],
  Exams: ['id', 'set', 'order', 'startedAt', 'deadline', 'answers', 'submittedAt', 'clientSubmittedAt', 'score', 'total', 'late', 'savedAt'],
  ExamsArchive: ['archivedAt', 'archivedBy', 'reason', 'id', 'set', 'order', 'startedAt', 'deadline', 'answers', 'submittedAt', 'score', 'total'],
  CIs: ['email', 'hash', 'salt', 'name', 'createdAt', 'fails', 'lockUntil'],
  Audit: ['ts', 'actor', 'action', 'target', 'detail']
};
var TEXT_COLS = { Students: ['id'], Quizzes: ['id'], Reads: ['id'], Exams: ['id'], ExamsArchive: ['id'], Audit: ['target'] };

var DEFAULT_CONFIG = {
  semester: '2nd Semester',
  ay: '2026-2027',
  ciName: '',
  regMode: 'open',
  timeLimitMin: '40',
  requireQuizzes: 'true',
  idMin: '6',
  idMax: '12',
  examOpen: '[]'
};

/* ------------------------------------------------------------------ */
/* Entry points                                                        */
/* ------------------------------------------------------------------ */

function doGet(e) {
  return json({ ok: true, app: 'ncm103-infection-control', serverTime: Date.now() });
}

function doPost(e) {
  var ctx = { cache: {} };
  var lock = null;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = String(body.action || '');
    var fn = ROUTES[action];
    if (!fn) throw err('bad_action', 'Unknown action.');
    var readOnly = READONLY[action];
    if (!readOnly) {
      lock = LockService.getScriptLock();
      lock.waitLock(25000);
    }
    ensureSheets(ctx);
    var data = fn(ctx, body);
    return json({ ok: true, data: data, serverTime: Date.now() });
  } catch (ex) {
    if (ex && ex.code) return json({ ok: false, code: ex.code, message: ex.msg, extra: ex.extra || null, serverTime: Date.now() });
    return json({ ok: false, code: 'server_error', message: String(ex && ex.message ? ex.message : ex), serverTime: Date.now() });
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (x) {} }
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function err(code, msg, extra) { return { code: code, msg: msg, extra: extra }; }

/* ------------------------------------------------------------------ */
/* One-time setup helpers (run from the Apps Script editor)            */
/* ------------------------------------------------------------------ */

/** Run once. Creates sheets and prints the one-time CI setup code in the Execution log. */
function startSetup() {
  var ctx = { cache: {} };
  ensureSheets(ctx);
  var code = String(Math.floor(100000 + Math.random() * 900000));
  PropertiesService.getScriptProperties().setProperty('SETUP_CODE', code);
  Logger.log('CI SETUP CODE: ' + code + '  (valid until the first CI account is created)');
  return code;
}

/** Run once to turn on the daily backup copy of the spreadsheet. */
function installDailyBackup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'dailyBackup') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(2).create();
  Logger.log('Daily backup installed (around 2 AM).');
}

function dailyBackup() {
  var ss = getSS();
  var name = 'NCM103 backup ' + Utilities.formatDate(new Date(), 'Asia/Manila', 'yyyy-MM-dd');
  var folders = DriveApp.getFoldersByName('NCM103 Backups');
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('NCM103 Backups');
  DriveApp.getFileById(ss.getId()).makeCopy(name, folder);
  var files = [];
  var it = folder.getFiles();
  while (it.hasNext()) files.push(it.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  for (var i = 14; i < files.length; i++) files[i].setTrashed(true);
}

/* ------------------------------------------------------------------ */
/* Sheet access                                                        */
/* ------------------------------------------------------------------ */

function getSS() {
  var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  if (id) return SpreadsheetApp.openById(id);
  return SpreadsheetApp.getActiveSpreadsheet();
}

function ensureSheets(ctx) {
  if (ctx.ready) return;
  var ss = getSS();
  Object.keys(HEADERS).forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]);
      sh.setFrozenRows(1);
      (TEXT_COLS[name] || []).forEach(function (col) {
        var idx = HEADERS[name].indexOf(col) + 1;
        sh.getRange(1, idx, sh.getMaxRows(), 1).setNumberFormat('@');
      });
    }
  });
  var s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 1 && s1.getLastRow() === 0) { try { ss.deleteSheet(s1); } catch (x) {} }
  ctx.ready = true;
}

function table(ctx, name) {
  if (ctx.cache[name]) return ctx.cache[name];
  var sh = getSS().getSheetByName(name);
  var head = HEADERS[name];
  var vals = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, head.length).getValues() : [];
  var rows = vals.map(function (r) {
    var o = {};
    head.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
  var t = {
    name: name, sh: sh, head: head, rows: rows,
    append: function (o) {
      var arr = head.map(function (h) { return o[h] === undefined ? '' : o[h]; });
      sh.appendRow(arr);
      rows.push(copy(o, head));
    },
    save: function (row) {
      var i = rows.indexOf(row);
      if (i < 0) return;
      var arr = head.map(function (h) { return row[h] === undefined ? '' : row[h]; });
      sh.getRange(i + 2, 1, 1, head.length).setValues([arr]);
    },
    remove: function (row) {
      var i = rows.indexOf(row);
      if (i < 0) return;
      sh.deleteRow(i + 2);
      rows.splice(i, 1);
    }
  };
  ctx.cache[name] = t;
  return t;
}
function copy(o, head) { var c = {}; head.forEach(function (h) { c[h] = o[h] === undefined ? '' : o[h]; }); return c; }

function getConfig(ctx) {
  if (ctx.config) return ctx.config;
  var t = table(ctx, 'Config');
  var cfg = {};
  Object.keys(DEFAULT_CONFIG).forEach(function (k) { cfg[k] = DEFAULT_CONFIG[k]; });
  t.rows.forEach(function (r) { cfg[String(r.key)] = String(r.value); });
  ctx.config = cfg;
  return cfg;
}
function setConfig(ctx, key, value) {
  var t = table(ctx, 'Config');
  var row = t.rows.filter(function (r) { return r.key === key; })[0];
  if (row) { row.value = String(value); t.save(row); }
  else t.append({ key: key, value: String(value) });
  getConfig(ctx)[key] = String(value);
}
function publicConfig(ctx) {
  var c = getConfig(ctx);
  return {
    semester: c.semester, ay: c.ay, ciName: c.ciName, regMode: c.regMode,
    timeLimitMin: Number(c.timeLimitMin) || 0,
    requireQuizzes: c.requireQuizzes === 'true',
    idMin: Number(c.idMin), idMax: Number(c.idMax),
    sections: SECTIONS, groups: GROUPS
  };
}

function audit(ctx, actor, action, target, detail) {
  table(ctx, 'Audit').append({ ts: Date.now(), actor: actor, action: action, target: String(target || ''), detail: typeof detail === 'string' ? detail : JSON.stringify(detail || '') });
}

/* ------------------------------------------------------------------ */
/* Crypto helpers                                                      */
/* ------------------------------------------------------------------ */

function hex(bytes) {
  return bytes.map(function (b) { b = b < 0 ? b + 256 : b; return ('0' + b.toString(16)).slice(-2); }).join('');
}
function sha256(s) { return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function randomSalt() { return sha256(String(Math.random()) + String(Date.now()) + Utilities.getUuid()).slice(0, 24); }
function pinHash(salt, id, pin) { return sha256(salt + ':' + id + ':' + pin); }
function pwHash(salt, pw) {
  var h = salt + ':' + pw;
  for (var i = 0; i < 400; i++) h = sha256(h + salt);
  return h;
}
function secret() {
  var p = PropertiesService.getScriptProperties();
  var s = p.getProperty('SECRET');
  if (!s) { s = sha256(Utilities.getUuid() + Math.random() + Date.now()); p.setProperty('SECRET', s); }
  return s;
}
function b64(s) { return Utilities.base64EncodeWebSafe(s, Utilities.Charset.UTF_8).replace(/=+$/, ''); }
function sign(payload) {
  var body = b64(JSON.stringify(payload));
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, secret())).replace(/=+$/, '');
  return body + '.' + sig;
}
function verify(token) {
  if (!token || typeof token !== 'string' || token.indexOf('.') < 0) throw err('auth', 'Please log in again.');
  var parts = token.split('.');
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], secret())).replace(/=+$/, '');
  if (sig !== parts[1]) throw err('auth', 'Please log in again.');
  var payload;
  try {
    payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0] + '==')).getDataAsString());
  } catch (x) { throw err('auth', 'Please log in again.'); }
  if (!payload.exp || payload.exp < Date.now()) throw err('auth', 'Session expired. Please log in again.');
  return payload;
}
function authStudent(ctx, body) {
  var p = verify(body.token);
  if (p.role !== 'student') throw err('auth', 'Please log in again.');
  var s = findStudent(ctx, p.sub);
  if (!s || s.status === 'archived') throw err('auth', 'Account not found.');
  return s;
}
function authCI(ctx, body) {
  var p = verify(body.token);
  if (p.role !== 'ci') throw err('auth', 'Please log in again.');
  return p;
}

/* ------------------------------------------------------------------ */
/* Grading                                                             */
/* ------------------------------------------------------------------ */

var TRANS = {
  5: [[5, 1], [4, 2], [3, 2.5], [2, 3.5], [1, 4.5], [0, 5]],
  10: [[10, 1], [9, 1.5], [7, 2], [6, 2.5], [5, 3], [4, 3.5], [2, 4], [1, 4.5], [0, 5]],
  30: [[30, 1], [28, 1.25], [26, 1.5], [24, 1.75], [22, 2], [20, 2.25], [18, 2.5], [16, 2.75], [15, 3], [13, 3.25], [11, 3.5], [9, 3.75], [7, 4], [5, 4.25], [3, 4.5], [1, 4.75], [0, 5]]
};
function transmute(raw, total) {
  var tbl = TRANS[total];
  if (!tbl) { raw = Math.round((raw / total) * 30); tbl = TRANS[30]; }
  for (var i = 0; i < tbl.length; i++) if (raw >= tbl[i][0]) return tbl[i][1];
  return 5;
}
function isPass(raw, total) { return transmute(raw, total) <= 3.0; }

/* ------------------------------------------------------------------ */
/* Students                                                            */
/* ------------------------------------------------------------------ */

function findStudent(ctx, id) {
  id = String(id);
  var rows = table(ctx, 'Students').rows;
  for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === id) return rows[i];
  return null;
}
function cleanName(s) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60); }
function profileOf(s) {
  return { id: String(s.id), last: s.last, first: s.first, mi: s.mi, section: s.section, group: s.group };
}
function validateId(ctx, id) {
  id = String(id || '');
  var c = getConfig(ctx);
  if (!/^\d+$/.test(id)) throw err('bad_id', 'Student ID must have numbers only. No dashes or spaces.');
  if (id.length < Number(c.idMin) || id.length > Number(c.idMax)) throw err('bad_id', 'Student ID must be ' + c.idMin + ' to ' + c.idMax + ' digits.');
  return id;
}
function autoSet(id) {
  var n = 0;
  for (var i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 9973;
  return 'ABCD'.charAt(n % 4);
}
function validSection(v) { return SECTIONS.indexOf(v) >= 0; }
function validGroup(v) { return GROUPS.indexOf(v) >= 0; }

function actRegister(ctx, b) {
  var id = validateId(ctx, b.id);
  var pin = String(b.pin || '');
  if (!/^\d{4}$/.test(pin)) throw err('bad_pin', 'PIN must be exactly 4 digits.');
  var last = cleanName(b.last), first = cleanName(b.first), mi = cleanName(b.mi).slice(0, 3);
  if (!last || !first) throw err('bad_name', 'Enter your last name and first name.');
  if (!validSection(b.section)) throw err('bad_section', 'Choose your section.');
  if (!validGroup(b.group)) throw err('bad_group', 'Choose your group.');
  var cfg = getConfig(ctx);
  var existing = findStudent(ctx, id);
  var t = table(ctx, 'Students');
  var now = Date.now();
  var salt = randomSalt();
  if (existing && existing.pinHash) throw err('exists', 'This student ID already has an account. Log in instead, or ask your CI to reset your PIN.');
  if (!existing && cfg.regMode === 'roster') throw err('not_in_roster', 'Your ID is not on the class roster yet. Ask your CI to add you.');
  var s;
  if (existing) {
    s = existing;
    s.pinHash = pinHash(salt, id, pin); s.salt = salt;
    s.last = s.last || last; s.first = s.first || first; s.mi = s.mi || mi;
    s.section = s.section || b.section; s.group = s.group || b.group;
    s.status = 'active'; s.updatedAt = now; s.nameTs = now;
    t.save(s);
  } else {
    s = {
      id: id, pinHash: pinHash(salt, id, pin), salt: salt, last: last, first: first, mi: mi,
      section: b.section, group: b.group, examSet: autoSet(id), status: 'active',
      createdAt: now, updatedAt: now, nameTs: now, fails: 0, lockUntil: 0
    };
    t.append(s);
  }
  audit(ctx, 'student:' + id, 'register', id, '');
  return loginPayload(ctx, s);
}

function actLogin(ctx, b) {
  var id = String(b.id || '');
  var s = findStudent(ctx, id);
  var t = table(ctx, 'Students');
  if (!s || !s.pinHash || s.status === 'archived') throw err('bad_login', 'Student ID or PIN is not correct.');
  var now = Date.now();
  if (Number(s.lockUntil) > now) {
    throw err('locked', 'Too many wrong PIN tries. Try again in ' + Math.ceil((Number(s.lockUntil) - now) / 60000) + ' minutes, or ask your CI to reset your PIN.');
  }
  if (pinHash(s.salt, id, String(b.pin || '')) !== s.pinHash) {
    s.fails = Number(s.fails || 0) + 1;
    if (s.fails >= MAX_FAILS) { s.lockUntil = now + LOCK_MS; s.fails = 0; }
    t.save(s);
    throw err('bad_login', 'Student ID or PIN is not correct.');
  }
  if (Number(s.fails) || Number(s.lockUntil)) { s.fails = 0; s.lockUntil = 0; t.save(s); }
  return loginPayload(ctx, s);
}

function loginPayload(ctx, s) {
  var token = sign({ sub: String(s.id), role: 'student', exp: Date.now() + STUDENT_TOKEN_MS });
  var out = bootstrap(ctx, s);
  out.token = token;
  return out;
}

function quizzesOf(ctx, id) {
  return table(ctx, 'Quizzes').rows.filter(function (q) { return String(q.id) === String(id); });
}
function readsOf(ctx, id) {
  return table(ctx, 'Reads').rows.filter(function (q) { return String(q.id) === String(id); });
}
function examOf(ctx, id) {
  var rows = table(ctx, 'Exams').rows;
  for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === String(id)) return rows[i];
  return null;
}
function allQuizzesPassed(quizzes) {
  return CONCEPTS.every(function (c) {
    return quizzes.some(function (q) { return q.concept === c && isPass(Number(q.score), Number(q.total)); });
  });
}
function examOpenFor(ctx, s) {
  var list;
  try { list = JSON.parse(getConfig(ctx).examOpen || '[]'); } catch (x) { list = []; }
  return list.indexOf(s.section + '|' + s.group) >= 0 || list.indexOf('all') >= 0;
}
function examStatus(ctx, s, quizzes) {
  var ex = examOf(ctx, s.id);
  var cfg = getConfig(ctx);
  var gate = cfg.requireQuizzes !== 'true' || allQuizzesPassed(quizzes);
  var st = { state: 'closed', quizzesDone: gate, set: null };
  if (ex && ex.submittedAt) {
    st.state = 'submitted'; st.score = Number(ex.score); st.total = Number(ex.total);
    st.grade = transmute(st.score, st.total); st.submittedAt = Number(ex.submittedAt); st.startedAt = Number(ex.startedAt);
  } else if (ex) {
    st.state = 'inprogress'; st.startedAt = Number(ex.startedAt); st.deadline = Number(ex.deadline) || 0;
  } else if (!gate) {
    st.state = 'locked';
  } else if (examOpenFor(ctx, s)) {
    st.state = 'open';
  }
  return st;
}

function bootstrap(ctx, s) {
  var quizzes = quizzesOf(ctx, s.id);
  return {
    profile: profileOf(s),
    quizzes: quizzes.map(function (q) { return { opId: q.opId, concept: q.concept, score: Number(q.score), total: Number(q.total), takenAt: Number(q.takenAt), durationSec: Number(q.durationSec) || 0 }; }),
    reads: readsOf(ctx, s.id).map(function (r) { return { concept: r.concept, ts: Number(r.ts) }; }),
    exam: examStatus(ctx, s, quizzes),
    config: publicConfig(ctx)
  };
}

function actSync(ctx, b) {
  var s = authStudent(ctx, b);
  var ops = Array.isArray(b.ops) ? b.ops.slice(0, 300) : [];
  var applied = [];
  var qt = table(ctx, 'Quizzes');
  var known = {};
  qt.rows.forEach(function (q) { if (String(q.id) === String(s.id)) known[q.opId] = true; });
  var st = table(ctx, 'Students');
  var rt = table(ctx, 'Reads');
  var now = Date.now();
  ops.forEach(function (op) {
    if (!op || !op.opId) return;
    if (op.type === 'quiz') {
      if (CONCEPTS.indexOf(op.concept) < 0) { applied.push(op.opId); return; }
      var total = Math.max(1, Math.min(50, Number(op.total) || 0));
      var score = Math.max(0, Math.min(total, Number(op.score) || 0));
      if (!known[op.opId]) {
        qt.append({ opId: op.opId, id: String(s.id), concept: op.concept, score: score, total: total, takenAt: Number(op.takenAt) || now, durationSec: Number(op.durationSec) || 0, receivedAt: now });
        known[op.opId] = true;
      }
      applied.push(op.opId);
    } else if (op.type === 'read') {
      if (CONCEPTS.indexOf(op.concept) >= 0) {
        var have = rt.rows.some(function (r) { return String(r.id) === String(s.id) && r.concept === op.concept; });
        if (!have) rt.append({ id: String(s.id), concept: op.concept, ts: Number(op.ts) || now });
      }
      applied.push(op.opId);
    } else if (op.type === 'profile') {
      var ts = Number(op.ts) || now;
      if (ts > Number(s.nameTs || 0)) {
        var last = cleanName(op.last), first = cleanName(op.first), mi = cleanName(op.mi).slice(0, 3);
        if (last && first) {
          var before = s.last + ', ' + s.first + ' ' + s.mi;
          s.last = last; s.first = first; s.mi = mi; s.nameTs = ts; s.updatedAt = now;
          st.save(s);
          audit(ctx, 'student:' + s.id, 'name_edit', s.id, before + ' -> ' + last + ', ' + first + ' ' + mi);
        }
      }
      applied.push(op.opId);
    } else {
      applied.push(op.opId);
    }
  });
  var out = bootstrap(ctx, s);
  out.applied = applied;
  return out;
}

function actChangePin(ctx, b) {
  var s = authStudent(ctx, b);
  if (pinHash(s.salt, s.id, String(b.oldPin || '')) !== s.pinHash) throw err('bad_login', 'Current PIN is not correct.');
  if (!/^\d{4}$/.test(String(b.newPin || ''))) throw err('bad_pin', 'New PIN must be exactly 4 digits.');
  s.salt = randomSalt(); s.pinHash = pinHash(s.salt, s.id, String(b.newPin)); s.updatedAt = Date.now();
  table(ctx, 'Students').save(s);
  audit(ctx, 'student:' + s.id, 'pin_change', s.id, '');
  return { changed: true };
}

/* ------------------------------------------------------------------ */
/* Exam (server-side)                                                  */
/* ------------------------------------------------------------------ */

function shuffle(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function setShift(set) { return 'ABCD'.indexOf(set); }
function itemById(id) {
  for (var i = 0; i < EXAM.items.length; i++) if (EXAM.items[i].id === Number(id)) return EXAM.items[i];
  return null;
}
/** Display position p shows original option (p + shift) % 4. */
function displayOptions(item, set) {
  var sh = setShift(set), out = [];
  for (var p = 0; p < 4; p++) out.push(item.o[(p + sh) % 4]);
  return out;
}
function buildBlocks(order, set) {
  var blocks = [], cur = null;
  order.forEach(function (id) {
    var it = itemById(id);
    if (!cur || cur.sit !== it.sit) {
      cur = { sit: it.sit, text: EXAM.situations[it.sit - 1].text, items: [] };
      blocks.push(cur);
    }
    cur.items.push({ id: it.id, q: it.q, o: displayOptions(it, set) });
  });
  return blocks;
}
function makeOrder() {
  var sitIds = shuffle([1, 2, 3, 4, 5]);
  var order = [];
  sitIds.forEach(function (sid) {
    var ids = EXAM.items.filter(function (i) { return i.sit === sid; }).map(function (i) { return i.id; });
    order = order.concat(shuffle(ids));
  });
  return order;
}
function toOriginal(answers, set) {
  var sh = setShift(set), out = {};
  Object.keys(answers || {}).forEach(function (k) {
    var d = Number(answers[k]);
    if (d >= 0 && d <= 3 && itemById(k)) out[k] = (d + sh) % 4;
  });
  return out;
}
function toDisplayed(orig, set) {
  var sh = setShift(set), out = {};
  Object.keys(orig || {}).forEach(function (k) { out[k] = (Number(orig[k]) - sh + 4) % 4; });
  return out;
}
function parseJSON(s, dflt) { try { return JSON.parse(s); } catch (x) { return dflt; } }

function examPayload(ctx, ex, s) {
  var order = parseJSON(ex.order, []);
  var ans = toDisplayed(parseJSON(ex.answers, {}), ex.set);
  return {
    set: ex.set, startedAt: Number(ex.startedAt), deadline: Number(ex.deadline) || 0,
    blocks: buildBlocks(order, ex.set), answers: ans, total: order.length
  };
}

function actExamStart(ctx, b) {
  var s = authStudent(ctx, b);
  var quizzes = quizzesOf(ctx, s.id);
  var ex = examOf(ctx, s.id);
  if (ex && ex.submittedAt) throw err('exam_done', 'You have already taken the evaluation exam.');
  if (!ex) {
    var cfg = getConfig(ctx);
    if (cfg.requireQuizzes === 'true' && !allQuizzesPassed(quizzes)) throw err('exam_locked', 'Pass all five concept quizzes first.');
    if (!examOpenFor(ctx, s)) throw err('exam_closed', 'The exam is not open for your section and group yet. Ask your CI.');
    var set = s.examSet || autoSet(String(s.id));
    var now = Date.now();
    var limit = Number(cfg.timeLimitMin) || 0;
    ex = { id: String(s.id), set: set, order: JSON.stringify(makeOrder()), startedAt: now, deadline: limit ? now + limit * 60000 : 0, answers: '{}', submittedAt: '', clientSubmittedAt: '', score: '', total: EXAM.items.length, late: '', savedAt: now };
    table(ctx, 'Exams').append(ex);
    ex = examOf(ctx, s.id);
    audit(ctx, 'student:' + s.id, 'exam_start', s.id, 'Set ' + set);
  }
  return examPayload(ctx, ex, s);
}

function actExamSave(ctx, b) {
  var s = authStudent(ctx, b);
  var ex = examOf(ctx, s.id);
  if (!ex) throw err('no_exam', 'Exam has not started.');
  if (ex.submittedAt) return { submitted: true };
  var cur = parseJSON(ex.answers, {});
  var inc = toOriginal(b.answers, ex.set);
  Object.keys(inc).forEach(function (k) { cur[k] = inc[k]; });
  ex.answers = JSON.stringify(cur); ex.savedAt = Date.now();
  table(ctx, 'Exams').save(ex);
  return { saved: Object.keys(cur).length };
}

function scoreExam(ex) {
  var ans = parseJSON(ex.answers, {});
  var score = 0, by = {};
  EXAM.items.forEach(function (it) {
    var c = by[it.c] || (by[it.c] = { score: 0, total: 0 });
    c.total++;
    if (ans[it.id] !== undefined && Number(ans[it.id]) === it.a) { score++; c.score++; }
  });
  return { score: score, by: by };
}

function actExamSubmit(ctx, b) {
  var s = authStudent(ctx, b);
  var ex = examOf(ctx, s.id);
  if (!ex) throw err('no_exam', 'Exam has not started.');
  if (!ex.submittedAt) {
    var cur = parseJSON(ex.answers, {});
    var inc = toOriginal(b.answers, ex.set);
    Object.keys(inc).forEach(function (k) { cur[k] = inc[k]; });
    ex.answers = JSON.stringify(cur);
    var sc = scoreExam(ex);
    var now = Date.now();
    var cts = Number(b.clientTs) || now;
    ex.score = sc.score; ex.total = EXAM.items.length; ex.submittedAt = now; ex.clientSubmittedAt = cts;
    ex.late = (Number(ex.deadline) && cts > Number(ex.deadline) + 120000) ? 'yes' : '';
    ex.savedAt = now;
    table(ctx, 'Exams').save(ex);
    audit(ctx, 'student:' + s.id, 'exam_submit', s.id, ex.score + '/' + ex.total + (ex.late ? ' LATE' : ''));
  }
  return examResultOf(ex);
}
function examResultOf(ex) {
  var sc = scoreExam(ex);
  return { score: Number(ex.score), total: Number(ex.total), grade: transmute(Number(ex.score), Number(ex.total)), pass: isPass(Number(ex.score), Number(ex.total)), submittedAt: Number(ex.submittedAt), startedAt: Number(ex.startedAt), by: sc.by };
}
function actExamResult(ctx, b) {
  var s = authStudent(ctx, b);
  var ex = examOf(ctx, s.id);
  if (!ex || !ex.submittedAt) throw err('no_result', 'No submitted exam yet.');
  return examResultOf(ex);
}

/* ------------------------------------------------------------------ */
/* CI accounts                                                         */
/* ------------------------------------------------------------------ */

function emailOk(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || '')); }
function findCI(ctx, email) {
  email = String(email || '').toLowerCase().trim();
  var rows = table(ctx, 'CIs').rows;
  for (var i = 0; i < rows.length; i++) if (String(rows[i].email).toLowerCase() === email) return rows[i];
  return null;
}
function ciToken(c) { return sign({ sub: c.email, role: 'ci', name: c.name, exp: Date.now() + CI_TOKEN_MS }); }

function actCiStatus(ctx, b) {
  return { needsSetup: table(ctx, 'CIs').rows.length === 0 };
}
function actCiSetup(ctx, b) {
  if (table(ctx, 'CIs').rows.length > 0) throw err('already_setup', 'A CI account already exists. Log in instead.');
  var code = PropertiesService.getScriptProperties().getProperty('SETUP_CODE');
  if (!code || String(b.setupCode || '').trim() !== code) throw err('bad_code', 'Setup code is not correct. Run startSetup in Apps Script to see it.');
  if (!emailOk(b.email)) throw err('bad_email', 'Enter a valid email address.');
  if (String(b.password || '').length < 8) throw err('weak_pw', 'Password must be at least 8 characters.');
  var salt = randomSalt();
  var c = { email: String(b.email).toLowerCase().trim(), hash: pwHash(salt, String(b.password)), salt: salt, name: cleanName(b.name), createdAt: Date.now(), fails: 0, lockUntil: 0 };
  table(ctx, 'CIs').append(c);
  PropertiesService.getScriptProperties().deleteProperty('SETUP_CODE');
  if (c.name && !getConfig(ctx).ciName) setConfig(ctx, 'ciName', c.name);
  audit(ctx, 'ci:' + c.email, 'ci_setup', c.email, '');
  return { token: ciToken(c), ci: { email: c.email, name: c.name } };
}
function actCiLogin(ctx, b) {
  var c = findCI(ctx, b.email);
  var t = table(ctx, 'CIs');
  var now = Date.now();
  if (!c) throw err('bad_login', 'Email or password is not correct.');
  if (Number(c.lockUntil) > now) throw err('locked', 'Too many wrong tries. Try again in ' + Math.ceil((Number(c.lockUntil) - now) / 60000) + ' minutes.');
  if (pwHash(c.salt, String(b.password || '')) !== c.hash) {
    c.fails = Number(c.fails || 0) + 1;
    if (c.fails >= MAX_FAILS) { c.lockUntil = now + LOCK_MS; c.fails = 0; }
    t.save(c);
    throw err('bad_login', 'Email or password is not correct.');
  }
  if (Number(c.fails) || Number(c.lockUntil)) { c.fails = 0; c.lockUntil = 0; t.save(c); }
  return { token: ciToken(c), ci: { email: c.email, name: c.name } };
}
function actCiForgot(ctx, b) {
  var c = findCI(ctx, b.email);
  if (c) {
    var code = String(Math.floor(100000 + Math.random() * 900000));
    PropertiesService.getScriptProperties().setProperty('RESET_' + c.email, JSON.stringify({ h: sha256(code + c.email), exp: Date.now() + 15 * 60000 }));
    try {
      MailApp.sendEmail(c.email, 'NCM 103 Infection Control: password reset code', 'Your reset code is ' + code + '. It expires in 15 minutes. If you did not ask for this, ignore this email.');
    } catch (x) {}
  }
  return { sent: true };
}
function actCiReset(ctx, b) {
  var c = findCI(ctx, b.email);
  if (!c) throw err('bad_code', 'Reset code is not correct or has expired.');
  var p = PropertiesService.getScriptProperties();
  var rec = parseJSON(p.getProperty('RESET_' + c.email), null);
  if (!rec || rec.exp < Date.now() || rec.h !== sha256(String(b.code || '').trim() + c.email)) throw err('bad_code', 'Reset code is not correct or has expired.');
  if (String(b.password || '').length < 8) throw err('weak_pw', 'Password must be at least 8 characters.');
  c.salt = randomSalt(); c.hash = pwHash(c.salt, String(b.password)); c.fails = 0; c.lockUntil = 0;
  table(ctx, 'CIs').save(c);
  p.deleteProperty('RESET_' + c.email);
  audit(ctx, 'ci:' + c.email, 'ci_pw_reset', c.email, '');
  return { token: ciToken(c), ci: { email: c.email, name: c.name } };
}
function actCiAdd(ctx, b) {
  var me = authCI(ctx, b);
  if (!emailOk(b.email)) throw err('bad_email', 'Enter a valid email address.');
  if (findCI(ctx, b.email)) throw err('exists', 'That email already has a CI account.');
  if (String(b.password || '').length < 8) throw err('weak_pw', 'Password must be at least 8 characters.');
  var salt = randomSalt();
  table(ctx, 'CIs').append({ email: String(b.email).toLowerCase().trim(), hash: pwHash(salt, String(b.password)), salt: salt, name: cleanName(b.name), createdAt: Date.now(), fails: 0, lockUntil: 0 });
  audit(ctx, 'ci:' + me.sub, 'ci_add', b.email, '');
  return { added: true };
}
function actCiList(ctx, b) {
  authCI(ctx, b);
  return table(ctx, 'CIs').rows.map(function (c) { return { email: c.email, name: c.name }; });
}

/* ------------------------------------------------------------------ */
/* CI: roster, students, config                                        */
/* ------------------------------------------------------------------ */

function summarize(ctx, s, quizzesAll, readsAll, examsAll) {
  var id = String(s.id);
  var qs = quizzesAll.filter(function (q) { return String(q.id) === id; });
  var best = {};
  CONCEPTS.forEach(function (c) {
    var list = qs.filter(function (q) { return q.concept === c; });
    var top = null;
    list.forEach(function (q) { if (!top || Number(q.score) / Number(q.total) > Number(top.score) / Number(top.total)) top = q; });
    best[c] = list.length ? { score: Number(top.score), total: Number(top.total), grade: transmute(Number(top.score), Number(top.total)), pass: isPass(Number(top.score), Number(top.total)), attempts: list.length, last: Math.max.apply(null, list.map(function (q) { return Number(q.takenAt); })) } : null;
  });
  var ex = null;
  for (var i = 0; i < examsAll.length; i++) if (String(examsAll[i].id) === id) ex = examsAll[i];
  var exam = { state: 'none' };
  if (ex && ex.submittedAt) exam = { state: 'submitted', score: Number(ex.score), total: Number(ex.total), grade: transmute(Number(ex.score), Number(ex.total)), set: ex.set, startedAt: Number(ex.startedAt), submittedAt: Number(ex.submittedAt), late: ex.late === 'yes' };
  else if (ex) exam = { state: 'inprogress', set: ex.set, startedAt: Number(ex.startedAt) };
  return {
    id: id, last: s.last, first: s.first, mi: s.mi, section: s.section, group: s.group, examSet: s.examSet,
    status: s.status, hasAccount: !!s.pinHash, createdAt: Number(s.createdAt), locked: Number(s.lockUntil) > Date.now(),
    reads: readsAll.filter(function (r) { return String(r.id) === id; }).length,
    quizzes: best, quizzesPassed: CONCEPTS.filter(function (c) { return best[c] && best[c].pass; }).length, exam: exam
  };
}

function actCiRoster(ctx, b) {
  authCI(ctx, b);
  var qa = table(ctx, 'Quizzes').rows, ra = table(ctx, 'Reads').rows, ea = table(ctx, 'Exams').rows;
  var list = table(ctx, 'Students').rows.filter(function (s) { return s.status !== 'archived' || b.includeArchived; }).map(function (s) { return summarize(ctx, s, qa, ra, ea); });
  return { students: list, config: publicConfig(ctx), examOpen: parseJSON(getConfig(ctx).examOpen, []), conceptNames: CONCEPT_NAMES };
}

function actCiStudent(ctx, b) {
  authCI(ctx, b);
  var s = findStudent(ctx, b.id);
  if (!s) throw err('not_found', 'Student not found.');
  var sum = summarize(ctx, s, table(ctx, 'Quizzes').rows, table(ctx, 'Reads').rows, table(ctx, 'Exams').rows);
  sum.attempts = quizzesOf(ctx, s.id).map(function (q) { return { concept: q.concept, score: Number(q.score), total: Number(q.total), takenAt: Number(q.takenAt), durationSec: Number(q.durationSec) || 0, grade: transmute(Number(q.score), Number(q.total)) }; }).sort(function (a, b2) { return b2.takenAt - a.takenAt; });
  return sum;
}

function actCiSaveStudent(ctx, b) {
  var me = authCI(ctx, b);
  var t = table(ctx, 'Students');
  var s = b.id ? findStudent(ctx, b.id) : null;
  var now = Date.now();
  var f = b.fields || {};
  if (!s) {
    var id = validateId(ctx, f.id);
    if (findStudent(ctx, id)) throw err('exists', 'That student ID is already in the roster.');
    if (!cleanName(f.last) || !cleanName(f.first)) throw err('bad_name', 'Enter last name and first name.');
    s = { id: id, pinHash: '', salt: '', last: cleanName(f.last), first: cleanName(f.first), mi: cleanName(f.mi).slice(0, 3), section: validSection(f.section) ? f.section : '', group: validGroup(f.group) ? f.group : '', examSet: autoSet(id), status: 'preloaded', createdAt: now, updatedAt: now, nameTs: now, fails: 0, lockUntil: 0 };
    t.append(s);
    audit(ctx, 'ci:' + me.sub, 'student_add', id, '');
    return { id: id };
  }
  var before = JSON.stringify(profileOf(s)) + ' set ' + s.examSet;
  if (f.last !== undefined) s.last = cleanName(f.last);
  if (f.first !== undefined) s.first = cleanName(f.first);
  if (f.mi !== undefined) s.mi = cleanName(f.mi).slice(0, 3);
  if (f.section !== undefined) { if (f.section && !validSection(f.section)) throw err('bad_section', 'Invalid section.'); s.section = f.section; }
  if (f.group !== undefined) { if (f.group && !validGroup(f.group)) throw err('bad_group', 'Invalid group.'); s.group = f.group; }
  if (f.examSet !== undefined) {
    if ('ABCD'.indexOf(f.examSet) < 0 || !f.examSet) throw err('bad_set', 'Set must be A, B, C or D.');
    var ex = examOf(ctx, s.id);
    if (ex) throw err('exam_started', 'The exam already started. Reset the exam attempt first to change the set.');
    s.examSet = f.examSet;
  }
  var newId = f.newId !== undefined && String(f.newId) !== String(s.id) ? validateId(ctx, f.newId) : null;
  if (newId) {
    if (findStudent(ctx, newId)) throw err('exists', 'That student ID is already used.');
    var oldId = String(s.id);
    ['Quizzes', 'Reads', 'Exams', 'ExamsArchive'].forEach(function (name) {
      var tb = table(ctx, name);
      tb.rows.forEach(function (r) { if (String(r.id) === oldId) { r.id = newId; tb.save(r); } });
    });
    s.id = newId;
    if (s.pinHash) { s.salt = randomSalt(); s.pinHash = ''; s.status = 'preloaded'; }
    audit(ctx, 'ci:' + me.sub, 'student_id_change', oldId, oldId + ' -> ' + newId + ' (student must register again with a new PIN)');
  }
  s.updatedAt = now; s.nameTs = now;
  t.save(s);
  audit(ctx, 'ci:' + me.sub, 'student_edit', s.id, before + ' -> ' + JSON.stringify(profileOf(s)) + ' set ' + s.examSet);
  return { id: String(s.id) };
}

function actCiResetPin(ctx, b) {
  var me = authCI(ctx, b);
  var s = findStudent(ctx, b.id);
  if (!s) throw err('not_found', 'Student not found.');
  if (!/^\d{4}$/.test(String(b.pin || ''))) throw err('bad_pin', 'PIN must be exactly 4 digits.');
  s.salt = randomSalt(); s.pinHash = pinHash(s.salt, String(s.id), String(b.pin)); s.fails = 0; s.lockUntil = 0; s.updatedAt = Date.now();
  if (s.status === 'preloaded') s.status = 'active';
  table(ctx, 'Students').save(s);
  audit(ctx, 'ci:' + me.sub, 'pin_reset', s.id, '');
  return { reset: true };
}

function actCiArchive(ctx, b) {
  var me = authCI(ctx, b);
  var s = findStudent(ctx, b.id);
  if (!s) throw err('not_found', 'Student not found.');
  s.status = b.archived ? 'archived' : (s.pinHash ? 'active' : 'preloaded');
  table(ctx, 'Students').save(s);
  audit(ctx, 'ci:' + me.sub, b.archived ? 'student_archive' : 'student_restore', s.id, '');
  return { status: s.status };
}

function actCiImport(ctx, b) {
  var me = authCI(ctx, b);
  var rows = Array.isArray(b.rows) ? b.rows.slice(0, 600) : [];
  var added = 0, updated = 0, skipped = [];
  var t = table(ctx, 'Students');
  var now = Date.now();
  rows.forEach(function (r, i) {
    try {
      var id = validateId(ctx, r.id);
      var last = cleanName(r.last), first = cleanName(r.first);
      if (!last || !first) throw err('bad_name', 'Missing name');
      var sec = validSection(r.section) ? r.section : '';
      var grp = validGroup(r.group) ? r.group : '';
      var s = findStudent(ctx, id);
      if (s) {
        s.last = last; s.first = first; s.mi = cleanName(r.mi).slice(0, 3);
        if (sec) s.section = sec; if (grp) s.group = grp;
        s.updatedAt = now; t.save(s); updated++;
      } else {
        t.append({ id: id, pinHash: '', salt: '', last: last, first: first, mi: cleanName(r.mi).slice(0, 3), section: sec, group: grp, examSet: autoSet(id), status: 'preloaded', createdAt: now, updatedAt: now, nameTs: now, fails: 0, lockUntil: 0 });
        added++;
      }
    } catch (x) {
      skipped.push({ row: i + 1, id: r && r.id, reason: x && x.msg ? x.msg : 'Invalid row' });
    }
  });
  audit(ctx, 'ci:' + me.sub, 'roster_import', '', added + ' added, ' + updated + ' updated, ' + skipped.length + ' skipped');
  return { added: added, updated: updated, skipped: skipped };
}

function actCiConfigSet(ctx, b) {
  var me = authCI(ctx, b);
  var allowed = ['semester', 'ay', 'ciName', 'regMode', 'timeLimitMin', 'requireQuizzes', 'idMin', 'idMax'];
  var f = b.values || {};
  allowed.forEach(function (k) {
    if (f[k] === undefined) return;
    var v = String(f[k]).trim();
    if (k === 'regMode' && ['open', 'roster'].indexOf(v) < 0) return;
    if (k === 'timeLimitMin') v = String(Math.max(0, Math.min(240, Math.floor(Number(v) || 0))));
    if (k === 'requireQuizzes') v = v === 'true' ? 'true' : 'false';
    if (k === 'idMin' || k === 'idMax') v = String(Math.max(1, Math.min(20, Math.floor(Number(v) || 0))));
    setConfig(ctx, k, v.slice(0, 80));
  });
  audit(ctx, 'ci:' + me.sub, 'config_set', '', f);
  return publicConfig(ctx);
}

function actCiExamOpen(ctx, b) {
  var me = authCI(ctx, b);
  var list = parseJSON(getConfig(ctx).examOpen, []);
  var secs = b.section && b.section !== 'all' ? [b.section] : SECTIONS;
  var grps = b.group && b.group !== 'all' ? [b.group] : GROUPS;
  secs.forEach(function (s) {
    grps.forEach(function (g) {
      var k = s + '|' + g, i = list.indexOf(k);
      if (b.open && i < 0) list.push(k);
      if (!b.open && i >= 0) list.splice(i, 1);
    });
  });
  list = list.filter(function (k) { return k !== 'all'; });
  setConfig(ctx, 'examOpen', JSON.stringify(list));
  audit(ctx, 'ci:' + me.sub, b.open ? 'exam_open' : 'exam_close', (b.section || 'all') + '/' + (b.group || 'all'), '');
  return { examOpen: list };
}

function actCiExamDetail(ctx, b) {
  authCI(ctx, b);
  var s = findStudent(ctx, b.id);
  if (!s) throw err('not_found', 'Student not found.');
  var ex = examOf(ctx, s.id);
  if (!ex || !ex.submittedAt) throw err('no_result', 'This student has not submitted the exam.');
  var order = parseJSON(ex.order, []);
  var ans = toDisplayed(parseJSON(ex.answers, {}), ex.set);
  var sh = setShift(ex.set);
  var blocks = [], cur = null, n = 0;
  order.forEach(function (id) {
    var it = itemById(id);
    if (!cur || cur.sit !== it.sit) { cur = { sit: it.sit, text: EXAM.situations[it.sit - 1].text, items: [] }; blocks.push(cur); }
    n++;
    var correctDisp = (it.a - sh + 4) % 4;
    cur.items.push({ no: n, id: it.id, q: it.q, o: displayOptions(it, ex.set), answer: ans[it.id] === undefined ? null : ans[it.id], correct: correctDisp, level: it.lv, rationale: it.r, concept: it.c });
  });
  var res = examResultOf(ex);
  return {
    profile: profileOf(s), set: ex.set, startedAt: Number(ex.startedAt), submittedAt: Number(ex.submittedAt), late: ex.late === 'yes',
    score: res.score, total: res.total, grade: res.grade, pass: res.pass, by: res.by, blocks: blocks, config: publicConfig(ctx)
  };
}

function actCiResetExam(ctx, b) {
  var me = authCI(ctx, b);
  var ex = examOf(ctx, b.id);
  if (!ex) throw err('no_exam', 'This student has no exam attempt.');
  var reason = String(b.reason || '').slice(0, 200);
  if (!reason) throw err('need_reason', 'Write a reason for the reset.');
  table(ctx, 'ExamsArchive').append({ archivedAt: Date.now(), archivedBy: me.sub, reason: reason, id: String(ex.id), set: ex.set, order: ex.order, startedAt: ex.startedAt, deadline: ex.deadline, answers: ex.answers, submittedAt: ex.submittedAt, score: ex.score, total: ex.total });
  table(ctx, 'Exams').remove(ex);
  audit(ctx, 'ci:' + me.sub, 'exam_reset', b.id, reason);
  return { reset: true };
}

function actCiAudit(ctx, b) {
  authCI(ctx, b);
  var rows = table(ctx, 'Audit').rows;
  return rows.slice(-Math.min(Number(b.limit) || 200, 500)).reverse();
}

/* ------------------------------------------------------------------ */

var ROUTES = {
  register: actRegister, login: actLogin, sync: actSync, changePin: actChangePin,
  examStart: actExamStart, examSave: actExamSave, examSubmit: actExamSubmit, examResult: actExamResult,
  ciStatus: actCiStatus, ciSetup: actCiSetup, ciLogin: actCiLogin, ciForgot: actCiForgot, ciReset: actCiReset,
  ciAdd: actCiAdd, ciList: actCiList, ciRoster: actCiRoster, ciStudent: actCiStudent, ciSaveStudent: actCiSaveStudent,
  ciResetPin: actCiResetPin, ciArchive: actCiArchive, ciImport: actCiImport, ciConfigSet: actCiConfigSet,
  ciExamOpen: actCiExamOpen, ciExamDetail: actCiExamDetail, ciResetExam: actCiResetExam, ciAudit: actCiAudit,
  config: function (ctx) { return publicConfig(ctx); }
};
var READONLY = { ciStatus: true, ciRoster: true, ciStudent: true, ciList: true, ciExamDetail: true, ciAudit: true, config: true };
