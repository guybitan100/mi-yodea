'use strict';
{
const app = document.getElementById('app'), { FRUITS, TRAITS, validateQuiz } = Engine, { fruit, mark } = Sprites;
const DEMO = !!window.DEMO_QUIZZES, APP = !!window.APP; // APP: רץ בתוך האפליקציה לטלפון
if (APP) document.documentElement.classList.add('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('mi:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('mi:' + k) : localStorage.setItem('mi:' + k, JSON.stringify(v)); } catch { } } };
const clone = v => JSON.parse(JSON.stringify(v)), rnd = n => Math.floor(Math.random() * n);
let toastT; const toast = m => { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); };

/* ---------- צליל קצר למסך המארח ---------- */
let ac, sound = store.get('sound', true);
const beep = notes => { if (!sound) return; try { ac ??= new AudioContext(); notes.forEach(([f, at, len]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); }); } catch { } };
const TUNE = { ready: [[440, 0, .15], [554, .12, .2]], reveal: [[523, 0, .15], [659, .12, .15], [784, .24, .35]], second: [[392, 0, .2], [523, .18, .3]], ended: [[523, 0, .2], [659, .16, .2], [784, .32, .2], [1047, .48, .6]] };

/* ---------- חיבור: שרת אמיתי או הדגמה בתוך הדף ---------- */
/* באתר השרת הוא אותה כתובת. באפליקציה המשתמש כותב את הכתובת פעם אחת */
let server = APP && !DEMO ? store.get('server', window.APP_SERVER || '') : '';
const pic = u => u.startsWith('/api/') ? server + u : u;
const call = async (path, data) => {
  let r; try { r = await fetch(server + '/api/' + path, data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) }); } catch { throw new Error('אין חיבור לשרת'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'משהו השתבש'), { status: r.status }); return j;
};
let leaving = false; addEventListener('pagehide', () => { leaving = true; }); addEventListener('pageshow', () => { leaving = false; });
function remote(pin, token, onView, onGone) {
  let es, over = false;
  const open = () => {
    if (over) return;
    es = new EventSource(`${server}/api/rooms/${pin}/events?t=${token}`);
    es.onmessage = e => onView(JSON.parse(e.data));
    es.addEventListener('gone', () => { over = true; es.close(); onGone(); });
    es.onerror = async () => { // ניתוק זמני לא מוציא מהמשחק. יוצאים רק כשהשרת אומר שהחדר לא קיים
      if (over || leaving) return;
      toast('החיבור נקטע. מתחברים מחדש');
      if (es.readyState !== 2) return;
      try { await call('rooms/' + pin); } catch (e) { if (e.status === 404 && !over && !leaving) { over = true; return onGone(); } }
      setTimeout(open, 1500);
    };
  };
  open();
  return { act: (action, data) => call(`rooms/${pin}/act`, { token, action, data }).catch(e => toast(e.message)), close: () => { over = true; es.close(); } };
}
/* בהדגמה רצים על אותו מנוע מארח, משתתף אחד אמיתי ושישה משתתפים ממוחשבים */
function local(quiz, settings) {
  const bots = []; let me = null, seen = ''; const subs = { host: null, player: null };
  const room = new Engine.Room({ quiz, pin: '482910', ...settings, onChange: () => { bot(); push(); } });
  const push = () => { subs.host?.(room.view('host')); if (me) subs.player?.(room.view('player', me)); };
  const bot = () => { const s = room.phase + room.index; if (room.phase !== 'active' || s === seen) return; seen = s; for (const b of bots) setTimeout(() => { if (room.phase + room.index !== s) return; const q = room.q, ok = Math.random() < (room.isSecond ? .85 : b.skill), n = q.options.length; let v = q.type === 'poll' ? rnd(n) : q.type === 'order' ? q.options.map((_, i) => room.shown.indexOf(i)) : room.shown.indexOf(q.correct); if (!ok) v = q.type === 'order' ? [...v].reverse() : rnd(n); try { room.answer(b.id, v); } catch { } }, 1500 + Math.random() * 6500); };
  const addBot = i => { if (room.phase !== 'lobby') return; try { const p = room.join({ fruit: [1, 3, 5, 2, 7, 4][i], trait: (i * 3 + 1) % TRAITS.length, name: ['נועה', 'איתי', 'תמר', 'יונתן', 'שירה', 'דניאל'][i] }); bots.push({ id: p.id, skill: .35 + i * .08 }); } catch { } };
  for (let i = 0; i < 6; i++) setTimeout(() => addBot(i), 500 + i * 700);
  return { pin: '482910', join: 'https://mi-yodea.example', settings: room.settings, sub(role, fn) { subs[role] = fn; push(); }, joinMe(d) { const p = room.join(d); p.status = 'in'; me = p.id; room.changed(); }, get joined() { return !!me; },
    act(role, action, data) { try { if (role === 'host') room.host(action, data); else if (action === 'answer') room.answer(me, data); else if (action === 'leave') { room.leave(me); me = null; } } catch (e) { toast(e.message); } }, stop: () => room.stop() };
}

/* ---------- מצב הדף ---------- */
let crowd = [0, 0], conn = null, hub = null, view = null, skew = 0, step = '', side = 'host', order = [], meta = null, password = '';
let quizzes = DEMO ? window.DEMO_QUIZZES : [], chosen = 0, draft = null, screen = 'home', joinPin = '', nick = { fruit: rnd(8), trait: rnd(TRAITS.length), name: '' }, opts = store.get('opts', { pace: 'calm', approve: true, names: 'list', board: false, second: true });
let bank = DEMO ? { questions: window.DEMO_BANK, pending: [], ai: false } : null, pickq = store.get('pick', { grade: 1, subjects: ['parasha'], topic: '', count: 10 }), pollT;
const SUBJ = { parasha: 'פרשת שבוע', math: 'חשבון', english: 'אנגלית', israel: 'ארץ ישראל', history: 'היסטוריה' }, GR = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];
const fits = q => q.grade === pickq.grade && pickq.subjects.includes(q.subject) && (!pickq.topic || q.subject !== 'parasha' || q.topic === pickq.topic);
const ask = async (op, d = {}) => { bank = await call('bank', { password, op, ...d }); clearTimeout(pollT); if (bank.busy) pollT = setTimeout(() => run(async () => { await ask('list'); if (screen === 'bank') draw(); }), 3000); };
let library = DEMO ? store.get('quizzes', []) : [], cur = 0;
const stash = () => store.set('draft', draft && { ...draft, questions: draft.questions.map(({ image, ...q }) => q) });
const keepLocal = l => { try { localStorage.setItem('mi:quizzes', JSON.stringify(l)); } catch { throw new Error('אין מקום בדפדפן. נסו פחות תמונות'); } library = l; };
/* בשרת החידונים נשמרים לכל המנהלים, ובהדגמה רק בדפדפן */
const saveQuiz = async q => { if (!DEMO) { const r = await call('quizzes', { password, op: 'save', quiz: q }); library = library.some(x => x.id === r.id) ? library.map(x => x.id === r.id ? r : x) : [r, ...library]; return r.id; } const id = q.id || 'l' + Date.now(), item = { ...q, id }; keepLocal(library.some(x => x.id === id) ? library.map(x => x.id === id ? item : x) : [item, ...library]); return id; };
const dropQuiz = async id => { if (DEMO) return keepLocal(library.filter(q => q.id !== id)); await call('quizzes', { password, op: 'drop', id }); library = library.filter(q => q.id !== id); };
const mine = () => library, all = () => [...mine().map(q => ({ ...q, own: true })), ...quizzes];

const onView = v => {
  view = v; skew = v.now ? v.now - Date.now() : 0;
  if (v.phase === 'out') { conn?.close(); conn = null; store.set('seat', null); screen = 'out'; view = null; return draw(); }
  const s = v.role + (v.step || ''), fresh = s !== step; step = s; if (fresh) { order = []; if (v.role === 'host') beep(TUNE[v.phase] || []); if (v.role === 'player' && window.speechSynthesis) speechSynthesis.cancel(); }
  if (v.role === 'host') { const n = v.players.length, a = v.players.filter(p => p.answered).length; if (!fresh && (v.phase === 'lobby' ? n > crowd[0] : v.phase === 'active' && a > crowd[1])) beep([[v.phase === 'lobby' ? 620 : 700 + 25 * a, 0, .07]]); crowd = [n, a]; }
  screen = 'game'; draw(fresh); if (fresh) moment(v);
};
const gone = () => { conn = null; view = null; store.set('seat', null); screen = 'gone'; draw(); };
const act = (a, d) => hub ? hub.act(side, a, d) : conn?.act(a, d);

/* ---------- חלקי מסך ---------- */
const clock = v => v.settings.pace === 'open' && v.phase === 'active' ? '<p class="muted" style="text-align:center">בלי שעון. חושבים בנחת</p>' : '<div class="time"><div class="clock"><i data-clock></i></div><b data-secs></b></div>';
const head = q => (q.points === 2 ? '<p class="dbl">ניקוד כפול</p>' : '') + (q.image ? `<img class="pic" src="${esc(pic(q.image))}" alt="">` : '') + (q.emoji ? `<div class="emo">${esc(q.emoji)}</div>` : '') + `<p class="ask" dir="auto">${esc(q.text)}</p>`;
const goalBar = (g, label = 'תשובות נכונות של כולנו יחד') => g.now === null ? '' : `<div class="goal"><span>${label}: ${g.now}%</span><div><i style="width:${g.now}%"></i></div></div>`;
const about = q => q.explain ? `<div class="note">${esc(q.explain)}${q.source ? `<small>${esc(q.source)}</small>` : ''}</div>` : '';
const count = v => (v.second ? 'סיבוב שני, ' : '') + `שאלה ${v.number} מתוך ${v.total}`;
const TYPE = { choice: 'בחירה', tf: 'נכון או לא נכון', order: 'סידור לפי סדר', poll: 'סקר או דיון' };

const qlist = q => `<p dir="auto">${q.options.map((o, i) => i === q.correct ? `<b>✓ <bdi>${esc(o)}</bdi></b>` : `<bdi>${esc(o)}</bdi>`).join(' · ')}</p>${q.explain || q.source ? `<small>${esc([q.explain, q.source].filter(Boolean).join(' '))}</small>` : ''}`;
const S = {
  home: () => DEMO ? `<div class="home rays"><div class="in"><h1>מי יודע?</h1><p>חידון חי לכיתה ולמשפחה. בהדגמה משחקים איתכם שישה משתתפים ממוחשבים.</p>
      <button class="go" data-do="setup">פתיחת משחק</button><button data-do="create">בניית חידון משלכם</button>${APP ? '<a class="alt" href="index.html">יש לי קוד למשחק</a>' : ''}</div><div class="stall">${[0, 1, 4, 3, 2].map((f, i) => fruit(f, i === 2 ? 'wow' : 'happy')).join('')}</div></div>`
    : `<div class="home rays"><form class="in" data-form="pin"><h1>מי יודע?</h1><label for="pin">הקוד שעל המסך</label><input id="pin" class="pin" inputmode="numeric" autocomplete="off" maxlength="6" value="${esc(joinPin)}" required><button class="go">הצטרפות</button><button type="button" class="link" data-do="setup">אני המארח</button>${APP ? `<a class="alt" href="solo.html">משחק מול המחשב</a><button type="button" class="link" data-do="address">שרת: <bdi>${esc(server.replace(/^https?:\/\//, ''))}</bdi></button>` : ''}</form><div class="stall">${[0, 1, 4, 3, 2].map((f, i) => fruit(f, i === 2 ? 'wow' : 'happy')).join('')}</div></div>`,
  address: () => `<div class="home rays"><form class="in" data-form="address"><h1 style="font-size:72px">לאיזה משחק מתחברים?</h1><label for="sv">הכתובת שמופיעה על המסך של המארח</label><input id="sv" dir="ltr" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="192.168.1.20:3000" value="${esc(server)}" required><button class="go">המשך</button><a class="alt" href="solo.html">משחק מול המחשב</a></form><div class="stall">${[5, 0, 7].map(f => fruit(f)).join('')}</div></div>`,
  nick: () => `<form class="phone" data-form="join"><h1 style="font-size:52px;text-align:center">מי אתם היום?</h1>
      <div class="pick">${FRUITS.map((f, i) => `<button type="button" data-do="fruit" data-i="${i}" aria-pressed="${nick.fruit === i}" aria-label="${f}">${fruit(i)}</button>`).join('')}</div>
      ${meta.names === 'free' ? `<label for="nm">השם שלכם</label><input id="nm" maxlength="14" autocomplete="off" value="${esc(nick.name)}" required>` : `<div class="chips">${TRAITS.map((t, i) => `<button type="button" data-do="trait" data-i="${i}" aria-pressed="${nick.trait === i}" ${meta.taken?.includes(FRUITS[nick.fruit] + ' ' + t) ? 'disabled' : ''}>${t}</button>`).join('')}</div><p class="big" style="font-size:46px;text-align:center">${FRUITS[nick.fruit]} ${TRAITS[nick.trait]}</p>`}
      <button class="go">זה אני, נכנסים</button></form>`,
  login: () => `<div class="home"><form class="in" data-form="login"><h1>כניסת מארח</h1><label for="pw">סיסמת המארח</label><input id="pw" type="password" autocomplete="current-password" required><p class="muted">הסיסמה מופיעה בחלון שבו הופעל השרת.</p><button class="go">כניסה</button><button type="button" class="link" data-do="home">חזרה</button></form><div class="stall">${[5, 6, 7].map(f => fruit(f)).join('')}</div></div>`,
  setup: () => { const list = all(); return `<div class="setup"><div class="row"><h1 class="grow">פתיחת משחק</h1><button class="link" data-do="home">חזרה</button></div>
      ${store.get('draft') ? '<div class="note row"><span class="grow">יש חידון שלא נשמר. הטקסט שמור, ואת התמונות צריך להעלות שוב.</span><button class="go" data-do="resume">המשך עריכה</button><button data-do="forget">מחיקת הטיוטה</button></div>' : ''}
      <section class="quizzes"><h2>איזה חידון?</h2>${list.map((q, i) => `<div class="quiz ${i === chosen ? 'on' : ''}"><button data-do="choose" data-i="${i}" aria-pressed="${i === chosen}">${fruit([...q.title].reduce((n, c) => n + c.charCodeAt(0), 0) % 8)}<span>${esc(q.title)}<small>${q.questions.length} שאלות</small></span></button><button class="small" data-do="edit" data-i="${i}">${q.own ? 'עריכה' : 'עריכת עותק'}</button>${q.own ? `<button class="small" data-do="drop" data-i="${i}">מחיקה</button>` : ''}</div>`).join('')}<div class="row"><button class="go" data-do="create">בניית חידון</button><button data-do="bank">בחירה מהמאגר</button><button data-do="paste">ייבוא חידון</button></div></section>
      <section class="opt"><h2>איך משחקים?</h2><div class="seg">${[['calm', 'רגוע', 'כל תשובה נכונה שווה אותו ניקוד'], ['fast', 'מהיר', 'גם המהירות נחשבת'], ['open', 'בלי שעון', 'אתם מחליטים מתי לסגור']].map(([k, a, b]) => `<button data-do="pace" data-v="${k}" aria-pressed="${opts.pace === k}">${a}<small>${b}</small></button>`).join('')}</div>
      ${[['second', 'סיבוב שני', 'בסוף חוזרים על עד 3 שאלות שהכיתה פספסה'], ['approve', 'אישור כל משתתף', 'אף אחד לא נכנס בלי שאישרתם'], ['free', 'שמות אמיתיים', 'כבוי: בוחרים כינוי מרשימה, כמו "תמר סקרן"'], ['board', 'טבלת מובילים אחרי כל שאלה', 'כבוי: המקומות מתגלים רק בסוף']].map(([k, a, b]) => `<label class="sw"><input type="checkbox" id="o-${k}" data-opt="${k}" ${k === 'free' ? opts.names === 'free' ? 'checked' : '' : opts[k] ? 'checked' : ''}><span>${a}<small>${b}</small></span></label>`).join('')}</section>
      <div class="dock"><span class="grow"><b>${esc(list[chosen]?.title)}</b><small>${list[chosen]?.questions.length || 0} שאלות</small></span><button class="go" data-do="open" ${list.length ? '' : 'disabled'}>פתיחת חדר</button></div></div>`; },
  start: () => `<div class="setup"><div class="row"><h1 class="grow">חידון חדש</h1><button class="link" data-do="setup">חזרה</button></div><p>בחרו נקודת התחלה. בתבניות השאלות כבר כתובות, ואתם ממלאים את התשובות של החברה שלכם.</p>
      <div class="quizzes">${Templates.map((t, i) => `<div class="quiz"><button data-do="tpl" data-i="${i}">${t.name}<small>${i ? t.questions.length + ' שאלות' : 'מתחילים מאפס'}</small></button></div>`).join('')}</div></div>`,
  edit: () => {
    const i = cur, q = draft.questions[i], tf = q.type === 'tf', pick = q.type === 'choice' || tf;
    return `<div class="maker"><header class="bar"><input id="qt" class="grow" aria-label="שם החידון" placeholder="שם החידון" data-f="title" maxlength="60" value="${esc(draft.title)}"><button class="small" data-do="copy">העתקה לשיתוף</button><button class="small" data-do="cancel">יציאה</button><button class="go" data-do="save">שמירה</button></header>
      <div class="mk"><nav class="film" aria-label="השאלות">${draft.questions.map((x, j) => `<button data-do="cur" data-i="${j}" aria-pressed="${j === i}"><b>${j + 1}</b><span>${esc(x.text || 'שאלה ריקה')}</span></button>`).join('')}<button data-do="add" class="plus">שאלה חדשה</button></nav>
      <section class="canvas"><textarea id="tx${i}" class="qtext" rows="2" aria-label="השאלה" placeholder="מה השאלה?" maxlength="160" data-q="${i}" data-f="text">${esc(q.text)}</textarea>
        ${q.image ? `<div class="picbox"><img src="${esc(q.image)}" alt="התמונה של השאלה"><button class="small" data-do="unpic">הסרת התמונה</button></div>` : `<label class="picbox add" for="im${i}">הוספת תמונה<input id="im${i}" type="file" accept="image/*" data-img></label>`}
        <p class="muted" style="text-align:center">${q.type === 'order' ? 'כתבו את הפריטים בסדר הנכון. במשחק הם יתערבבו.' : q.type === 'poll' ? 'בסקר אין תשובה נכונה ואין ניקוד.' : 'סמנו בעיגול את התשובה הנכונה.'}</p>
        <div class="tiles">${(tf ? ['נכון', 'לא נכון'] : q.options).map((o, j) => `<div class="tile t${j}">${q.type === 'order' ? `<b class="num">${j + 1}</b>` : Sprites.mark(j)}<input id="op${i}-${j}" aria-label="תשובה ${j + 1}" placeholder="${j > 1 ? 'תשובה (לא חובה)' : 'תשובה'}" maxlength="70" data-q="${i}" data-o="${j}" value="${esc(o)}" ${tf ? 'readonly' : ''}>${pick ? `<input type="radio" name="c${i}" id="c${i}-${j}" aria-label="תשובה ${j + 1} נכונה" data-q="${i}" data-ok="${j}" ${q.correct === j ? 'checked' : ''}>` : ''}</div>`).join('')}</div></section>
      <aside class="side"><div><label for="ty${i}">סוג השאלה</label><select id="ty${i}" data-q="${i}" data-f="type">${Object.entries(TYPE).map(([k, n]) => `<option value="${k}" ${q.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div><label for="se${i}">זמן לתשובה</label><select id="se${i}" data-q="${i}" data-f="seconds">${[...new Set([5, 10, 20, 30, 45, 60, 90, 120, +q.seconds || 20])].sort((x, y) => x - y).map(n => `<option value="${n}" ${n === (+q.seconds || 20) ? 'selected' : ''}>${n} שניות</option>`).join('')}</select></div>
        ${q.type === 'poll' ? '' : `<div><label for="po${i}">ניקוד</label><select id="po${i}" data-q="${i}" data-f="points"><option value="1">רגיל</option><option value="2" ${q.points === 2 ? 'selected' : ''}>כפול</option></select></div>`}
        <div><label for="ex${i}">הסבר אחרי השאלה</label><textarea id="ex${i}" rows="3" maxlength="240" data-q="${i}" data-f="explain">${esc(q.explain)}</textarea></div>
        <div><label for="so${i}">מקור</label><input id="so${i}" maxlength="60" data-q="${i}" data-f="source" value="${esc(q.source)}"></div>
        <div><label for="em${i}">אימוג'ים גדולים</label><input id="em${i}" maxlength="40" data-q="${i}" data-f="emoji" value="${esc(q.emoji)}"></div>
        <div class="row"><button class="small" data-do="dup">שכפול</button><button class="small" data-do="up" ${i ? '' : 'disabled'}>הזזה אחורה</button><button class="small" data-do="down" ${i < draft.questions.length - 1 ? '' : 'disabled'}>הזזה קדימה</button><button class="small" data-do="del" ${draft.questions.length > 1 ? '' : 'disabled'}>מחיקה</button></div>
        <button data-do="bank">הוספה מהמאגר</button></aside></div></div>`; },
  bank: () => { const found = bank.questions.filter(fits), topics = [...new Set(bank.questions.filter(q => q.subject === 'parasha' && q.grade === pickq.grade).map(q => q.topic))], one = pickq.subjects.length === 1, wait = bank.pending;
    return `<div class="setup"><div class="row"><h1 class="grow">מאגר השאלות</h1><button class="link" data-do="${draft ? 'back' : 'setup'}">חזרה</button></div>
      <section class="opt"><h2>כיתה</h2><div class="chips" style="justify-content:start">${GR.map((g, i) => `<button data-do="grade" data-i="${i + 1}" aria-pressed="${pickq.grade === i + 1}">${g}'</button>`).join('')}</div></section>
      <section class="opt"><h2>נושאים</h2><div class="chips" style="justify-content:start">${Object.entries(SUBJ).map(([k, n]) => `<button data-do="subj" data-v="${k}" aria-pressed="${pickq.subjects.includes(k)}">${n}</button>`).join('')}</div>
      ${pickq.subjects.includes('parasha') ? `<label for="tp">פרשה</label><select id="tp" data-pick="topic"><option value="">כל הפרשות</option>${topics.map(t => `<option ${t === pickq.topic ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
      <label for="ct">כמה שאלות?</label><select id="ct" data-pick="count">${[5, 10, 15, 20].map(n => `<option ${n === pickq.count ? 'selected' : ''}>${n}</option>`).join('')}</select></section>
      <button class="go" data-do="compose" ${found.length ? '' : 'disabled'}>${found.length ? `${draft ? 'הוספה לחידון' : 'הרכבת חידון'} (${Math.min(pickq.count, found.length)} מתוך ${found.length})` : 'אין שאלות לבחירה הזאת'}</button>
      <section class="note opt"><h2>שאלות חדשות עם AI</h2>${DEMO ? '<p>בגרסת השרת Claude כותב שאלות חדשות לכיתה ולנושא שבחרתם, ואתם מאשרים אותן לפני שהן נכנסות למאגר.</p>' : !bank.ai ? '<p>כדי להפעיל, הגדירו בשרת את <span dir="ltr">ANTHROPIC_API_KEY</span>.</p>'
        : `<p>${bank.busy ? 'כותב ובודק שאלות. זה יכול לקחת דקה או שתיים.' : one ? `נכתוב 5 שאלות ב${SUBJ[pickq.subjects[0]]} לכיתה ${GR[pickq.grade - 1]}'${pickq.topic ? `, פרשת ${esc(pickq.topic)}` : ''}.` : 'בחרו נושא אחד כדי לכתוב שאלות חדשות.'}</p><div class="row"><button class="go" data-do="write" ${one && !bank.busy && bank.left >= 5 ? '' : 'disabled'}>כתיבת 5 שאלות</button><small>נשארו להיום ${bank.left}</small></div>${bank.last ? `<p>${esc(bank.last)}</p>` : ''}`}</section>
      ${wait.length ? `<section class="opt"><div class="row"><h2 class="grow">מחכות לאישור (${wait.length})</h2></div><p>ה-AI יכול לטעות. קראו כל שאלה לפני שאתם מאשרים.</p>${wait.map(q => `<div class="qcard"><small>כיתה ${GR[q.grade - 1]}', ${SUBJ[q.subject]}${q.topic ? ', ' + esc(q.topic) : ''}</small><b dir="auto">${esc(q.text)}</b>${qlist(q)}<div class="row"><button class="go" data-do="yes" data-id="${q.id}">אישור</button><button data-do="no" data-id="${q.id}">דחייה</button></div></div>`).join('')}</section>` : ''}
      <details><summary>השאלות בבחירה הזאת (${found.length})</summary>${found.map(q => `<div class="qrow"><b dir="auto">${esc(q.text)}</b>${qlist(q)}<div class="row"><small class="grow">${[q.topic && 'פרשת ' + esc(q.topic), q.rate != null && `${q.rate}% ענו נכון`, q.ai && 'נכתבה עם AI'].filter(Boolean).join(', ')}</small>${DEMO ? '' : `<button class="small link" data-do="hide" data-id="${q.id}">הסרה מהמאגר</button>`}</div></div>`).join('')}</details></div>`; },
  paste: () => `<form class="setup" data-form="paste"><h1>ייבוא חידון</h1><label for="js">הדביקו כאן חידון שהועתק מ"העתקה לשיתוף"</label><textarea id="js" rows="10" dir="ltr" required></textarea><div class="row"><button class="go">ייבוא</button><button type="button" class="link" data-do="setup">ביטול</button></div></form>`,
  out: () => `<div class="phone"><div class="mid">${fruit(6, 'think')}<h1>יצאתם מהמשחק</h1><button data-do="home">למסך הראשי</button></div></div>`,
  gone: () => `<div class="phone"><div class="mid">${fruit(0)}<h1>החדר נסגר</h1><p>המשחק נמחק מהשרת.</p><button data-do="home">למסך הראשי</button></div></div>`,
  game: () => view.role === 'host' ? host(view) : player(view)
};

function host(v) {
  const q = v.q, inn = v.players.filter(p => p.status === 'in'), wait = v.players.filter(p => p.status === 'wait'), NEXT = { lobby: 'מתחילים', ready: 'לתשובות', active: 'סגירת השאלה', reveal: 'הבא', board: 'הבא', second: 'לסיבוב השני' };
  const bar = `<header class="bar"><span class="pinlet">${v.pin}</span><span class="grow">${v.phase === 'lobby' ? esc(v.title) : v.phase === 'ended' ? 'סיום' : v.phase === 'second' ? 'סיבוב שני' : count(v)}</span>
    ${wait.length && v.phase !== 'lobby' && v.phase !== 'ended' ? `<button class="small" data-do="approveAll">לאשר ${wait.length} ממתינים</button>` : ''}
    ${document.fullscreenEnabled ? '<button class="small" data-do="full">מסך מלא</button>' : ''}<button class="small" data-do="sound" aria-pressed="${sound}">${sound ? 'צליל פועל' : 'צליל כבוי'}</button>${v.phase !== 'ended' ? `<button class="small" data-do="lock" aria-pressed="${v.locked}">${v.locked ? 'פתיחת החדר' : 'נעילת החדר'}</button>` : ''}
    ${v.phase === 'ended' ? '<button class="small" data-do="close">סגירה ומחיקה</button>' : `<button class="small" data-do="end">סיום</button><button class="go" data-do="next" ${v.phase === 'lobby' && !inn.length ? 'disabled' : ''}>${NEXT[v.phase]}</button>`}</header>`;
  let body = '';
  if (v.phase === 'lobby') {
    const url = meta.join.replace(/^https?:\/\//, '');
    body = `<div class="lobby"><section class="gate">${DEMO ? `${fruit(4, 'wow')}<p>בגרסה המלאה יש כאן קוד QR לסריקה. בהדגמה מצטרפים דרך "הטלפון שלי".</p>` : `<p>סורקים, או נכנסים ל:</p><p class="url">${esc(url)}</p>${qr.svg(meta.join + '/#' + v.pin)}<p>והקוד הוא</p>`}<p class="big">${v.pin}</p></section>
      <section class="crowd"><div class="row"><h1 class="grow">${v.players.length ? inn.length + ' במשחק' : 'מחכים למשתתפים'}</h1>${wait.length > 1 ? `<button data-do="approveAll">לאשר את כולם (${wait.length})</button>` : ''}</div>
      <div class="kids">${[...wait, ...inn].map(p => `<div class="kid ${p.status} ${p.connected ? '' : 'off'}" data-key="${p.id}">${fruit(p.fruit, p.status === 'wait' ? 'think' : 'happy')}<span>${esc(p.name)}</span><div class="row" style="justify-content:center;gap:4px">${p.status === 'wait' ? `<button class="small" data-do="approve" data-id="${p.id}">אישור</button>` : ''}<button class="small link" data-do="kick" data-id="${p.id}" aria-label="הסרת ${esc(p.name)}">הסרה</button></div></div>`).join('')}</div></section></div>`;
  } else if (v.phase === 'ready') body = `<div class="show get">${head(q)}<div class="three"><b data-secs></b></div></div>`;
  else if (v.phase === 'active' || v.phase === 'reveal') {
    const done = v.phase === 'reveal', n = inn.filter(p => p.answered).length;
    body = `<div class="show">${done ? '' : clock(v)}${head(q)}` + (q.type === 'order' ? `<div class="slots">${(done ? q.solution : q.options).map((o, i) => `<button class="t${i}" disabled style="opacity:1">${done ? `<b>${i + 1}</b>` : ''}${esc(o)}</button>`).join('')}</div>`
      : `<div class="tiles">${q.options.map((o, i) => `<div class="tile t${i} ${done && q.type !== 'poll' ? i === q.correct ? 'on' : 'dim' : ''}">${mark(i)}<span dir="auto">${esc(o)}</span>${done ? `<span class="n">${q.counts[i]}</span><i class="fill" style="--w:${q.answered ? 100 * q.counts[i] / q.answered : 0}%"></i>` : ''}</div>`).join('')}</div>`)
      + (done ? about(q) + (q.type === 'poll' ? '' : `<div class="row"><p class="ask" style="font-size:24px">${q.right} מתוך ${inn.length} ידעו</p><div class="grow">${goalBar(v.goal)}</div></div>`) : `<div class="in-row"><p class="ask">${n} מתוך ${inn.length} ענו</p><div class="answered">${inn.filter(p => p.answered).slice(0, 40).map(p => `<span data-key="${p.id}">${fruit(p.fruit)}</span>`).join('')}</div></div>`) + '</div>';
  } else if (v.phase === 'board') body = `<div class="show"><h1 style="font-size:64px;text-align:center">המובילים</h1><div class="rank">${v.board.map(b => `<div>${fruit(b.fruit)}<span>${esc(b.name)}</span><span>${b.score}</span></div>`).join('')}</div></div>`;
  else if (v.phase === 'second') body = `<div class="show rays" style="text-align:center"><h1 class="huge">הזדמנות שנייה</h1><p class="ask">אלה השאלות שהכי התקשינו בהן. עכשיו כולנו יודעים יותר.</p><div class="rank">${v.again.map(t => `<div>${esc(t)}</div>`).join('')}</div></div>`;
  else {
    const top3 = [v.board[1], v.board[0], v.board[2]], g = v.goal;
    body = v.survey ? `<div class="show"><h1 style="font-size:64px;text-align:center">תודה ששיתפתם</h1>${v.report.map(r => `<div class="note"><b>${esc(r.text)}</b>${r.options.map((o, i) => `<div class="goal"><span><bdi>${esc(o)}</bdi>: ${r.counts[i]}</span><div><i style="width:${r.answered ? 100 * r.counts[i] / r.answered : 0}%"></i></div></div>`).join('')}</div>`).join('')}</div>` : `<div class="show rays fin"><div class="podium">${top3.map((b, i) => `<div class="p${[2, 1, 3][i]}">${b ? `<div class="who">${fruit(b.fruit, i === 1 ? 'wow' : 'happy')}<b>${esc(b.name)}</b>${b.score}</div><span>${b.place}</span>` : ''}</div>`).join('')}</div>${goalBar(g)}
      ${g.after !== null ? `<p class="ask">בסיבוב השני ${g.after > g.before ? `עלינו מ-${g.before}% ל-${g.after}%` : `ענינו נכון על ${g.after}%`}</p>` : ''}
      <details><summary>דוח למארח</summary><table><tr><th>שאלה</th><th>ענו נכון</th></tr>${v.report.map(r => `<tr><td>${esc(r.text)}${r.second ? ' (סיבוב שני)' : ''}</td><td>${r.type === 'poll' ? 'לדיון' : `${r.right} מתוך ${r.of}`}</td></tr>`).join('')}</table><table><tr><th>משתתף</th><th>נכונות</th><th>ניקוד</th></tr>${v.results.map(r => `<tr><td>${esc(r.name)}</td><td>${r.right}</td><td>${r.score}</td></tr>`).join('')}</table><button data-do="csv">העתקה לגיליון</button></details></div>`;
  }
  return `<div class="stage">${bar}${body}</div>`;
}

function player(v) {
  const q = v.q, m = v.me, me = `<header class="top">${fruit(m.fruit)}<span class="grow">${esc(m.name)}</span>${m.score != null && !v.survey ? `<span class="score" data-n="${m.score}">${m.score}</span>` : v.number && v.phase !== 'lobby' ? `<span>${v.number}/${v.total}</span>` : ''}</header>`;
  let b = '';
  if (m.status === 'wait') b = `<div class="mid">${fruit(m.fruit, 'think')}<h1>מחכים לאישור</h1><p>המארח יכניס אתכם מיד.</p></div>`;
  else if (v.phase === 'lobby') b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>אתם בפנים!</h1><p>המשחק מתחיל כשהמארח לוחץ.</p><button class="link" data-do="leave">יציאה</button></div>`;
  else if (v.phase === 'second') b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>הזדמנות שנייה</h1><p>חוזרים על השאלות הקשות, ואפשר להרוויח עוד נקודות.</p></div>`;
  else if (v.phase === 'ready') b = `<div class="mid">${head(q)}<div class="three"><b data-secs></b></div></div>`;
  else if (v.phase === 'active') {
    const speak = window.speechSynthesis ? '<button class="small link" data-do="speak">הקראת השאלה</button>' : '';
    b = clock(v) + head(q);
    if (q.type === 'order') { const cur = order.length ? order : m.answer || [], left = q.options.map((_, i) => i).filter(i => !cur.includes(i)); b += `<p class="muted" style="text-align:center">נגעו לפי הסדר. נגיעה נוספת מחזירה.</p><div class="slots">${cur.map((x, i) => `<button class="t${x}" data-do="unput" data-i="${x}"><b>${i + 1}</b>${esc(q.options[x])}</button>`).join('')}${left.map(x => `<button class="t${x}" data-do="put" data-i="${x}"><b></b>${esc(q.options[x])}</button>`).join('')}</div>`; }
    else b += `<div class="tiles">${q.options.map((o, i) => `<button class="tile t${i} ${m.answer === i ? 'on' : ''}" data-do="answer" data-i="${i}" aria-pressed="${m.answer === i}">${mark(i)}<span dir="auto">${esc(o)}</span></button>`).join('')}</div>`;
    b += `<div class="row" style="justify-content:center">${m.answered ? '<span style="text-align:center">התשובה נשמרה. אפשר לשנות עד שהשאלה נסגרת.</span>' : q.type === 'poll' ? '<span>התשובות מוצגות בלי שמות.</span>' : ''}${speak}</div>`;
  } else if (v.phase === 'reveal') {
    const l = m.last || {}, right = q.type === 'order' ? q.solution.join(', ') : q.type === 'poll' ? '' : q.options[q.correct];
    b = `<div class="mid">${fruit(m.fruit, l.ok === false ? 'think' : 'wow')}<h1>${q.type === 'poll' ? 'תודה על הדעה' : l.ok ? 'נכון!' : l.answered ? 'כמעט' : 'לא הספקתם'}</h1>${l.gain ? `<p class="ask gain"><span data-n="${l.gain}">${l.gain}</span> נקודות</p>` : ''}${right && !l.ok ? `<p>התשובה: <b>${esc(right)}</b></p>` : ''}</div>${about(q)}`;
  } else if (v.phase === 'board') b = `<div class="mid">${fruit(m.fruit)}<h1>${m.score} נקודות</h1><p>${m.gap ? `עוד ${m.gap} והגעתם לשלב הבא בטבלה` : 'אתם בראש!'}</p></div>`;
  else if (v.survey) b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>תודה ששיתפתם</h1></div>`;
  else b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>${m.place <= 3 ? `מקום ${m.place}!` : 'כל הכבוד!'}</h1><p class="ask">${m.score} נקודות, ${m.right} תשובות נכונות</p>${m.fixed ? `<p>בסיבוב השני תיקנתם ${m.fixed === 1 ? 'שאלה אחת' : m.fixed + ' שאלות'} שפספסתם קודם.</p>` : ''}</div>`;
  return `<div class="phone">${me}${b}</div>`;
}

const strip = () => hub && !draft && ['game', 'nick', 'out'].includes(screen) ? `<div class="demo"><button data-do="side" data-v="host" aria-pressed="${side === 'host'}">מסך המארח</button><button data-do="side" data-v="player" aria-pressed="${side === 'player'}">הטלפון שלי</button>${side === 'player' && hub.joined && view && view.phase !== 'ended' && !['ready', 'active'].includes(view.phase) ? '<button class="go" data-do="demoNext">המארח ממשיך</button>' : ''}</div>` : '';
/* מעדכן את המסך במקום בלי לבנות אותו מחדש, כדי שאנימציות, פוקוס וגלילה לא יקפצו כשמישהו מצטרף או עונה */
const same = (a, b) => a.nodeName === b.nodeName && (a.id || '') === (b.id || '') && (a.dataset?.key || '') === (b.dataset?.key || '');
function morph(a, b) {
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'open' && !(name === 'style' && 'clock' in a.dataset)) a.removeAttribute(name);
  const keyed = new Map([...a.children].filter(c => c.dataset?.key).map(c => [c.dataset.key, c])); let x = a.firstChild;
  for (const y of [...b.childNodes]) {
    const k = y.dataset?.key && keyed.get(y.dataset.key);
    if (k && k !== x) { a.insertBefore(k, x); morph(k, y); }
    else if (x && !(x.dataset?.key && !k) && same(x, y)) { const next = x.nextSibling; morph(x, y); x = next; }
    else a.insertBefore(y, x);
  }
  while (x) { const next = x.nextSibling; x.remove(); x = next; }
  if (a !== document.activeElement) {
    if (a.nodeName === 'INPUT' && a.type !== 'file') { if (/checkbox|radio/.test(a.type)) a.checked = b.hasAttribute('checked'); else a.value = b.getAttribute('value') || ''; }
    else if (a.nodeName === 'TEXTAREA') a.value = a.defaultValue; else if (a.nodeName === 'SELECT') { const o = [...a.options].find(o => o.hasAttribute('selected')) || a.options[0]; if (o) o.selected = true; }
  }
}
function draw(fresh) {
  const f = document.activeElement?.id, sel = f && document.activeElement.selectionStart, html = strip() + S[screen]();
  if (fresh) { app.className = ''; app.innerHTML = html; void app.offsetWidth; app.className = 'enter'; countUp(); }
  else { const t = document.createElement('template'); t.innerHTML = html; const next = document.createElement('main'); next.append(t.content); for (const { name, value } of app.attributes) next.setAttribute(name, value); morph(app, next); }
  if (f && document.activeElement?.id !== f) { const e = document.getElementById(f); e?.focus(); try { if (sel != null) e.setSelectionRange(sel, sel); } catch { } }
  { const f = app.querySelector('.film [aria-pressed=true]'); if (f) { const p = f.parentElement; p.scrollLeft = f.offsetLeft - p.offsetLeft - p.clientWidth / 2 + f.offsetWidth / 2; p.scrollTop = f.offsetTop - p.offsetTop - p.clientHeight / 2; } }
  if (fresh && screen === 'game') scrollTo(0, 0);
  tick();
}
const go = s => { screen = s; draw(true); scrollTo(0, 0); };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
/* מספרים שרצים עד הערך הסופי */
function countUp() {
  if (calm.matches) return; const list = [...app.querySelectorAll('[data-n]')].filter(e => +e.dataset.n > 0), t0 = performance.now(); if (!list.length) return;
  const step = t => { const k = Math.min(1, (t - t0) / 700), v = 1 - (1 - k) ** 3; for (const e of list) e.textContent = Math.round(e.dataset.n * v); if (k < 1 && list[0].isConnected) requestAnimationFrame(step); };
  step(t0); requestAnimationFrame(step);
}
/* חגיגה: עלים, גרגירים ומשושים בצבעי הפירות */
let party = 0;
function burst(n = 90, y = .35) {
  if (calm.matches) return; const c = document.getElementById('party'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, me = ++party, C = ['#c21f45', '#50701b', '#5b379f', '#94501a', '#fffaf0', '#ef4b3a'];
  const bits = Array.from({ length: n }, (_, i) => ({ x: W * (.5 + (Math.random() - .5) * .3), y: H * y, vx: (Math.random() - .5) * W * .022, vy: -Math.random() * H * .024 - 4, r: 5 + Math.random() * 8, a: Math.random() * 6, s: (Math.random() - .5) * .3, c: C[i % C.length], k: i % 3 }));
  let last = performance.now(); const end = last + 3200;
  const f = t => { if (me !== party) return; const d = Math.min(3, (t - last) / 16.7); last = t; x.clearRect(0, 0, W, H); if (t > end) return; x.globalAlpha = Math.min(1, (end - t) / 600);
    for (const b of bits) { b.vy += .32 * d; b.vx *= .985 ** d; b.x += b.vx * d; b.y += b.vy * d; b.a += b.s * d; x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.fillStyle = b.c; x.beginPath(); if (b.k === 0) x.arc(0, 0, b.r * .6, 0, 7); else if (b.k === 1) { x.moveTo(-b.r, 0); x.quadraticCurveTo(0, -b.r, b.r, 0); x.quadraticCurveTo(0, b.r, -b.r, 0); } else for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * 1.047) * b.r * .7, Math.sin(i * 1.047) * b.r * .7); x.fill(); x.restore(); } requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
const buzz = p => { try { navigator.vibrate?.(p); } catch { } };
/* המסך לא נכבה באמצע משחק. עובד רק ב-HTTPS */
let lock = null; const awake = async on => { try { if (on && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!on && lock) { await lock.release(); lock = null; } } catch { } };
document.addEventListener('visibilitychange', () => { if (view && view.phase !== 'ended') awake(true); });
/* מה שקורה פעם אחת כשנכנסים לשלב חדש */
function moment(v) {
  const q = v.q, say = { ready: q && `${count(v)}. ${q.text}`, reveal: q && (v.me?.last?.ok ? 'נכון!' : q.correct != null ? 'התשובה הנכונה: ' + q.options[q.correct] : ''), second: 'סיבוב שני', ended: 'המשחק הסתיים' }[v.phase]; if (say) document.getElementById('say').textContent = say;
  awake(v.phase !== 'ended');
  if (v.role === 'player') { if (v.phase === 'reveal' && v.me.last?.ok) { burst(70, .4); buzz([30, 40, 60]); } if (v.phase === 'active') buzz(25); if (v.phase === 'ended' && v.me.place <= 3 && !v.survey) burst(140, .4); }
  else if (v.phase === 'ended' && !v.survey) { const s = step; setTimeout(() => { if (step === s) { burst(180, .3); beep([[784, 0, .15], [1047, .13, .5]]); } }, calm.matches ? 0 : 2100); }
}
let beeped = 0;
function tick() {
  if (!view?.endsAt || !['ready', 'active'].includes(view.phase)) return;
  const left = Math.max(0, view.endsAt - Date.now() - skew), full = view.phase === 'ready' ? 3500 : view.q.seconds * 1000;
  app.querySelectorAll('[data-clock]').forEach(e => { e.style.width = 100 * Math.min(1, left / full) + '%'; });
  const s = Math.ceil(left / 1000), hot = view.phase === 'active' && s <= 5;
  app.querySelectorAll('[data-secs]').forEach(e => { const t = view.phase === 'ready' ? Math.max(1, Math.min(3, s)) : s; if (e.textContent !== String(t)) { e.textContent = t; if (view.phase === 'ready' || hot) e.animate?.(calm.matches ? [] : [{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1.2)' }); } e.parentElement.classList.toggle('hot', hot); }); if (view.role === 'host' && view.phase === 'active' && s <= 3 && s > 0 && s !== beeped) { beeped = s; beep([[330, 0, .08]]); }
}
setInterval(tick, 100);

/* ---------- פעולות ---------- */
const calmDown = () => { party++; const c = document.getElementById('party'); c.width = c.width; };
function showSide(s) { calmDown(); side = s; step = ''; hub.sub(s === 'host' ? 'player' : 'host', null); if (s === 'player' && !hub.joined) { view = null; meta.names = hub.settings.names; return go('nick'); } hub.sub(s, onView); }
async function openRoom() {
  const quiz = clone(all()[chosen]); delete quiz.own; delete quiz.id;
  if (DEMO) { hub?.stop(); hub = local(quiz, opts); meta = { join: hub.join, names: opts.names }; return showSide('host'); }
  const r = await call('rooms', { password, quiz, settings: opts }); meta = r; store.set('seat', { ...r, host: true }); conn = remote(r.pin, r.token, onView, gone);
}
const leaveAll = () => { awake(false); calmDown(); conn?.close(); hub?.stop(); conn = hub = view = null; store.set('seat', null); if (location.hash) history.replaceState(null, '', location.pathname); };
const swap = (q, type) => { q.type = type; if (type === 'tf') { q.keep = q.options; q.options = ['נכון', 'לא נכון']; q.correct = Math.min(q.correct ?? 0, 1); } else { if (q.keep) { q.options = q.keep; delete q.keep; } while (q.options.length < 4) q.options.push(''); q.correct ??= 0; } };
const cleanDraft = () => validateQuiz({ title: draft.title, questions: draft.questions.map(q => { const keep = q.options.map((o, i) => i).filter(i => q.options[i].trim()); return { ...q, options: keep.map(i => q.options[i]), correct: q.type === 'tf' ? q.correct : keep.indexOf(q.correct) }; }) });
/* ברשת ביתית בלי HTTPS אין navigator.clipboard, ולכן יש גם דרך ישנה */
const copy = async (t, ok) => {
  try { await navigator.clipboard.writeText(t); return toast(ok); } catch { }
  const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(e); e.select();
  let done = false; try { done = document.execCommand('copy'); } catch { } e.remove(); toast(done ? ok : 'ההעתקה נחסמה בדפדפן');
};
const blank = () => ({ type: 'choice', text: '', emoji: '', options: ['', '', '', ''], correct: 0, seconds: 20, explain: '', source: '' });

const keepPick = () => { store.set('pick', pickq); draw(); }, shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = rnd(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const move = n => { const l = draft.questions, j = cur + n; [l[cur], l[j]] = [l[j], l[cur]]; cur = j; stash(); draw(); };
/* מקטינים את התמונה בדפדפן, כדי שתיטען מהר גם בטלפונים */
const shrink = async file => { let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('לא הצלחנו לפתוח את התמונה'); } for (let size = 960, k = .82; size > 200; size *= .8, k -= .06) { const f = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); const u = c.toDataURL('image/jpeg', Math.max(.5, k)); if (u.length < 150000) return u; } throw new Error('התמונה גדולה מדי'); };
const DO = {
  home() { leaveAll(); go('home'); }, address() { go('address'); },
  async setup() { draft = null; if (!DEMO && !password) return go('login'); leaveAll(); go('setup'); },
  choose(d) { chosen = +d.i; draw(); }, pace(d) { opts.pace = d.v; store.set('opts', opts); draw(); },
  back() { go('edit'); }, async bank() { if (!DEMO) await ask('list'); go('bank'); },
  grade(d) { pickq.grade = +d.i; pickq.topic = ''; keepPick(); }, subj(d) { const s = pickq.subjects, i = s.indexOf(d.v); if (i < 0) s.push(d.v); else if (s.length > 1) s.splice(i, 1); if (!s.includes('parasha')) pickq.topic = ''; keepPick(); },
  async compose() {
    /* מחלקים שווה בין הנושאים, ובוחרים אקראית בתוך כל נושא */
    const piles = pickq.subjects.map(s => shuffle(bank.questions.filter(q => q.subject === s && fits(q)))), out = []; while (out.length < pickq.count && piles.some(p => p.length)) for (const p of piles) if (p.length && out.length < pickq.count) out.push(p.pop());
    const names = pickq.subjects.map(s => s === 'parasha' && pickq.topic ? 'פרשת ' + pickq.topic : SUBJ[s]).join(', '), quiz = validateQuiz({ title: `כיתה ${GR[pickq.grade - 1]}': ${names}`.slice(0, 60), questions: out });
    if (draft) { draft.questions = [...draft.questions.filter(q => q.text.trim() || q.image), ...quiz.questions.map(q => ({ ...blank(), ...q }))].slice(0, 50); cur = draft.questions.length - 1; stash(); go('edit'); return toast('השאלות נוספו לחידון'); }
    await saveQuiz(quiz); chosen = 0; go('setup'); toast('החידון מוכן. אפשר לערוך אותו או לפתוח חדר');
  },
  async write() { await ask('generate', { grade: pickq.grade, subject: pickq.subjects[0], topic: pickq.topic, count: 5 }); draw(); },
  async yes(d) { await ask('approve', { ids: [d.id] }); draw(); }, async no(d) { await ask('reject', { ids: [d.id] }); draw(); }, async hide(d) { await ask('hide', { ids: [d.id] }); draw(); },
  open: openRoom, paste() { go('paste'); },
  create() { if (!DEMO && !password) return go('login'); draft = null; go('start'); },
  tpl(d) { const t = Templates[d.i]; draft = { title: t.title, questions: t.questions.map(q => ({ ...blank(), ...clone(q) })) }; cur = 0; stash(); go('edit'); },
  edit(d) { const q = all()[d.i]; draft = clone(q); if (!q.own) { delete draft.id; draft.title = (draft.title + ' (עותק)').slice(0, 60); } delete draft.own; draft.questions = draft.questions.map(x => ({ ...blank(), ...x })); draft.questions.forEach(x => { if (x.type !== 'tf') while (x.options.length < 4) x.options.push(''); }); cur = 0; go('edit'); },
  resume() { draft = store.get('draft'); cur = 0; draft ? go('edit') : go('setup'); }, forget() { store.set('draft', null); draw(); },
  cancel() { stash(); draft = null; go('setup'); },
  async drop(d) { const q = all()[d.i]; await dropQuiz(q.id); chosen = 0; draw(); toast(`"${q.title}" נמחק`); },
  cur(d) { cur = +d.i; draw(); }, dup() { draft.questions.splice(cur + 1, 0, clone(draft.questions[cur])); cur++; stash(); draw(); }, unpic() { delete draft.questions[cur].image; draw(); },
  add() { if (draft.questions.length >= 50) throw new Error('עד 50 שאלות בחידון'); draft.questions.push(blank()); cur = draft.questions.length - 1; stash(); draw(); document.getElementById('tx' + cur).focus(); },
  del() { draft.questions.splice(cur, 1); cur = Math.min(cur, draft.questions.length - 1); stash(); draw(); },
  up() { move(-1); }, down() { move(1); },
  async save() { let q; try { q = cleanDraft(); } catch (e) { const n = /שאלה (\d+)/.exec(e.message); if (n) { cur = n[1] - 1; draw(); } throw e; } if (draft.id) q.id = draft.id; const id = await saveQuiz(q); store.set('draft', null); draft = null; chosen = Math.max(0, all().findIndex(x => x.id === id)); go('setup'); toast(DEMO ? 'החידון נשמר בדפדפן הזה' : 'החידון נשמר בשרת'); },
  copy() { copy(JSON.stringify(cleanDraft(), null, 1), 'החידון הועתק'); },
  fruit(d) { nick.fruit = +d.i; draw(); }, trait(d) { nick.trait = +d.i; draw(); },
  side(d) { showSide(d.v); }, demoNext() { if (view.phase === 'lobby') hub.act('host', 'approveAll'); hub.act('host', 'next', { from: view.step }); },
  next() { act('next', { from: view.step }); }, end() { act('end'); }, lock() { act('lock', { on: !view.locked }); }, approveAll() { act('approveAll'); }, approve(d) { act('approve', { id: d.id }); }, kick(d) { act('kick', { id: d.id }); },
  async full() { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { toast('הדפדפן חסם מסך מלא'); } },
  sound() { sound = !sound; store.set('sound', sound); draw(); },
  async close() { if (conn) { const c = conn; conn = null; await c.act('close'); c.close(); } leaveAll(); go('setup'); },
  answer(d) { buzz(15); act('answer', +d.i); },
  put(d) { if (!order.length && view.me.answer) order = [...view.me.answer]; order.push(+d.i); if (order.length === view.q.options.length) act('answer', order); draw(); },
  unput(d) { order = (order.length ? order : view.me.answer).filter(x => x !== +d.i); if (!order.length) view.me.answer = null; draw(); },
  leave() { act('leave'); if (hub) { showSide('host'); } },
  speak() { const u = new SpeechSynthesisUtterance([view.q.text, ...view.q.options].join('. ')); u.lang = 'he-IL'; speechSynthesis.cancel(); speechSynthesis.speak(u); },
  csv() { copy(['משתתף\tנכונות\tניקוד', ...view.results.map(r => [r.name, r.right, r.score].join('\t')), '', 'שאלה\tענו נכון\tמתוך', ...view.report.map(r => [r.text, r.right, r.of].join('\t'))].join('\n'), 'הדוח הועתק. הדביקו בגיליון'); }
};
const run = async f => { try { await f(); } catch (e) { toast(e.message); if (e.status === 401) { password = ''; } } };
app.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) run(() => DO[b.dataset.do](b.dataset)); });
app.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'nm') nick.name = t.value; if (t.id === 'pin') { joinPin = t.value = t.value.replace(/\D/g, ''); if (joinPin.length === 6) run(FORMS.pin); }
  if (d.pick) { pickq[d.pick] = d.pick === 'count' ? +t.value : t.value; return keepPick(); }
  if (d.opt) { if (d.opt === 'free') opts.names = t.checked ? 'free' : 'list'; else opts[d.opt] = t.checked; store.set('opts', opts); }
  if (draft && d.f === 'title') draft.title = t.value;
  if (draft && d.q != null) { const q = draft.questions[d.q]; if (d.ok != null) q.correct = +d.ok; else if (d.o != null) q.options[d.o] = t.value; else if (d.f === 'type') { swap(q, t.value); draw(); } else q[d.f] = d.f === 'points' || d.f === 'seconds' ? +t.value : t.value; if (d.f === 'text') { const f = app.querySelector('.film [aria-pressed=true] span'); if (f) f.textContent = t.value || 'שאלה ריקה'; } }
  if (draft && 'img' in d && t.files[0]) return void run(async () => { const q = draft.questions[cur]; q.image = await shrink(t.files[0]); draw(); });
  if (draft) stash();
});
const FORMS = {
  async address() {
    let a = document.getElementById('sv').value.trim().replace(/[\s/]+$/, '').replace(/#.*$/, ''); const old = server;
    if (!/^https?:\/\//i.test(a)) a = (/^(localhost|\d+\.\d+\.\d+\.\d+|[^.]+\.local)(:\d+)?$/i.test(a) ? 'http://' : 'https://') + a;
    try { server = new URL(a).origin; const h = await fetch(server + '/healthz').then(r => r.json()); if (!h.ok) throw 0; } catch { server = old; throw new Error('לא מצאנו משחק בכתובת הזאת. בדקו שאתם באותה רשת Wi-Fi'); }
    store.set('server', server); go('home');
  },
  async pin() { const p = joinPin.replace(/\D/g, ''); meta = await call('rooms/' + p); joinPin = p; go('nick'); },
  async join() { const d = { fruit: nick.fruit, trait: nick.trait, name: nick.name }; if (hub) { hub.joinMe(d); return showSide('player'); } const r = await call(`rooms/${joinPin}/join`, d); store.set('seat', { pin: joinPin, token: r.token }); conn = remote(joinPin, r.token, onView, gone); },
  async login() { const p = document.getElementById('pw').value; const h = await call('host', { password: p }); quizzes = h.quizzes; library = h.mine || []; password = p; if (!APP) { for (const q of store.get('quizzes', []).reverse()) await saveQuiz({ title: q.title, questions: q.questions }); store.set('quizzes', null); } go('setup'); },
  async paste() { let j; try { j = JSON.parse(document.getElementById('js').value); } catch { throw new Error('הטקסט הזה הוא לא חידון שהועתק מכאן'); } await saveQuiz(validateQuiz(j)); chosen = 0; go('setup'); }
};
app.addEventListener('submit', e => { e.preventDefault(); run(() => FORMS[e.target.dataset.form]()); });
addEventListener('keydown', e => { if (view?.role === 'host' && (e.key === 'ArrowLeft' || e.key === ' ') && !e.target.closest('button,input,summary,select,textarea')) { e.preventDefault(); if (!e.repeat && view.phase !== 'ended') DO.next(); } });

/* ---------- התחלה: חזרה למשחק פתוח, קוד מה-QR, או מסך הבית ---------- */
const start = () => {
  const h = location.hash.slice(1), seat = DEMO ? null : store.get('seat');
  if (seat && (!/^\d{6}$/.test(h) || h === seat.pin)) { meta = seat; conn = remote(seat.pin, seat.token, onView, gone); draw(true); }
  else if (!DEMO && /^\d{6}$/.test(h)) { joinPin = h; draw(true); run(FORMS.pin); }
  else go(!DEMO && h === 'host' ? 'login' : APP && !DEMO && !server ? 'address' : 'home');
};
start();
}
