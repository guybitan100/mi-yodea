'use strict';
if (location.hostname === 'www.quizzo.co.il' && location.protocol === 'http:') location.replace('https:' + location.href.slice(5));
{
const app = document.getElementById('app'), { FRUITS, TRAITS, TEAMS, THEMES, EMOTES, validateQuiz, scores, isLook, MAX_SECS, PARSHIOT, SHOWS, leveled, BOOKS, isBook, bookOf, MAX_QUESTIONS, inPick, nearest, fromBank, perTopic } = Engine, { fruit, mark, colors, extras } = Sprites;
const DEMO = !!window.DEMO_BANK;
/* באתר המשחק רץ בדפדפן של המארח, בלי שרת. בדף הדגמה בודד משחקים רק מול המחשב */
const cloud = DEMO && window.MI_CLOUD?.url ? Cloud({ ...window.MI_CLOUD, seat: { get: () => store.get('cloud', null), set: v => store.set('cloud', v) } }) : null, LOCAL = () => DEMO && !cloud?.me; // LOCAL: החידונים בדפדפן, כי אין חשבון או שלא נכנסו אליו
const P2P = DEMO && !!window.MI_SITE && !!window.RTCPeerConnection, pics = {};
const tabBox = { get() { try { return JSON.parse(sessionStorage.getItem('mi:visit')); } catch { return null; } }, set(v) { try { sessionStorage.setItem('mi:visit', JSON.stringify(v)); } catch { } } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('mi:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('mi:' + k) : localStorage.setItem('mi:' + k, JSON.stringify(v)); } catch { } } };
/* מה הלשונית הזאת עושה: מארחת או משחקת. כך אפשר לארח ולשחק מאותו דפדפן, וכל לשונית חוזרת לתפקיד שלה אחרי רענון */
const role = { get is() { try { return sessionStorage.getItem('mi:tab') || ''; } catch { return ''; } }, set is(v) { try { v ? sessionStorage.setItem('mi:tab', v) : sessionStorage.removeItem('mi:tab'); } catch { } } };
const clone = v => JSON.parse(JSON.stringify(v)), rnd = n => Math.floor(Math.random() * n);
/* מדידה אנונימית באתר שמחובר למסד. ראו track.js */
const track = cloud && P2P ? Track.start({ post: p => cloud.track(p), store, held: tabBox }) : Track.none;
let toastT; const toast = m => { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(untoast, 3500); }, untoast = () => document.getElementById('toast').classList.remove('on');

/* ---------- צליל קצר למסך המארח ---------- */
let ac, sound = store.get('sound', true);
const beep = notes => { if (!sound) return; try { ac ??= new AudioContext(); notes.forEach(([f, at, len]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); }); } catch { } };
/* הפירות במסך הבית קופצים במעבר עכבר או בנגיעה, ולכל אחד "בוינג" בגובה אחר. הדפדפן מתיר צליל רק אחרי לחיצה ראשונה בדף, ועד אז הקפיצה שקטה */
const boing = i => {
  if (!sound || !(navigator.userActivation ? navigator.userActivation.hasBeenActive : ac)) return;
  try {
    ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime, f = [150, 215, 330, 260, 180][i % 5], o = ac.createOscillator(), g = ac.createGain(), w = ac.createOscillator(), d = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.7, t + .13); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + .5);
    w.frequency.value = 17; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(f * .28, t + .16); g.gain.setValueAtTime(.13, t); g.gain.exponentialRampToValueAtTime(.001, t + .55);
    w.connect(d).connect(o.frequency); o.connect(g).connect(ac.destination); for (const x of [o, w]) { x.start(t); x.stop(t + .56); }
  } catch { }
};
const TUNE = { ready: [[440, 0, .15], [554, .12, .2]], reveal: [[523, 0, .15], [659, .12, .15], [784, .24, .35]], second: [[392, 0, .2], [523, .18, .3]], ended: [[523, 0, .2], [659, .16, .2], [784, .32, .2], [1047, .48, .6]] };

/* מנגינת רקע מקורית שנוצרת בדפדפן. כבויה עד שהמארח מפעיל אותה */
let music = store.get('music', false), beat = 0;
const LINE = [0, 3, 7, 3, 5, 7, 8, 7, 0, 3, 7, 10, 8, 7, 5, 3], BASS = [0, 0, 5, 7];
setInterval(() => {
  if (!music || document.hidden || view?.role !== 'host' || view.remote || !['lobby', 'write', 'active'].includes(view.phase)) return;
  try {
    ac ??= new AudioContext(); const t = ac.currentTime + .03, hz = n => 220 * 2 ** (n / 12), note = (f, len, vol, type) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
    const i = beat++ % 64, root = BASS[i >> 4]; if (i % 4 === 0) note(hz(root) / 2, .5, .09, 'triangle'); if (i % 2 === 0 || i % 16 > 12) note(hz(LINE[i % 16] + root) * 2, .26, .035, 'square');
  } catch { }
}, 210);

/* ---------- חיבור: שרת אמיתי או הדגמה בתוך הדף ---------- */
/* בשרת ביתי ה-API והתמונות באותה כתובת של האתר. */
const pic = u => u.startsWith('img:') ? pics[u.slice(4)] || '' : u;
const call = async (path, data) => {
  let r; try { r = await fetch('/api/' + path, data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) }); } catch { throw new Error('אין חיבור לשרת'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'משהו השתבש'), { status: r.status }); return j;
};
let leaving = false; addEventListener('pagehide', () => { leaving = true; }); addEventListener('pageshow', () => { leaving = false; });
function remote(pin, token, onView, onGone, pad) {
  let es, over = false;
  const open = () => {
    if (over) return;
    es = new EventSource(`/api/rooms/${pin}/events?t=${token}${pad ? '&remote=1' : ''}`);
    es.addEventListener('emote', e => fly(JSON.parse(e.data)));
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
/* החדר הפתוח נשמר ב-IndexedDB, כי חידון עם תמונות גדול מדי ל-localStorage. החידון נכתב פעם אחת, והמצב אחרי כל שינוי */
const disk = {
  db: null, open() { return this.db ??= new Promise((ok, no) => { const r = indexedDB.open('mi-yodea', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
  async run(mode, f) { const db = await this.open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); },
  get(k) { return this.run('readonly', s => s.get(k)); }, set(k, v) { return this.run('readwrite', s => s.put(v, k)); }, clear() { store.set('room', null); return this.run('readwrite', s => { s.delete('room'); return s.delete('quiz'); }).catch(() => {}); }
};
/* רק לשונית אחת בדפדפן מארחת. אחרת אותו חדר היה רץ פעמיים והשחקנים היו מתפצלים */
const hostLock = () => new Promise(ok => { if (!navigator.locks) return ok(() => {}); const c = new AbortController(), t = setTimeout(() => c.abort(), 2500); navigator.locks.request('mi-host', { signal: c.signal }, () => new Promise(free => { clearTimeout(t); ok(free); })).catch(() => ok(null)); });
/* החיבור לשירות ההיכרות לוקח שנייה או שתיים. לכן הוא מתחיל כבר בבחירת נושא מוכן, או כשיש חידון מוכן במסך ההגדרות, והחדר נפתח מיד בלחיצה.
   עד הלחיצה זה רק קוד שמור: אף אחד לא יכול להיכנס. יציאה מהמסך, או עשר דקות בלי לפתוח, משחררות אותו */
const newPin = () => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
let warm = null; const cool = () => { const w = warm; warm = null; if (w) { clearTimeout(w.t); w.hook.stop?.(); w.net.then(n => n.close(), () => {}); } };
const heat = () => {
  if (screen === 'link') return; if (!P2P || opts.where !== 'room' || screen !== 'bank' && !(screen === 'setup' && picked())) return cool(); if (warm || Date.now() < heat.rest) return;
  const w = warm = { pin: newPin(), id: Net.code(16), on: {}, t: setTimeout(() => { heat.rest = Infinity; cool(); }, 600e3) };
  w.hook = { peer: l => w.on.peer ? w.on.peer(l) : l.close(), lost: () => w.on.lost ? w.on.lost() : warm === w && cool() }; w.net = Net.host(w.pin, w.id, w.hook); w.net.catch(() => { if (warm === w) { cool(); heat.rest = Date.now() + 5000; } });
}; heat.rest = 0;
/* המארח באתר: החדר חי בדף הזה, וכל טלפון הוא קישור ישיר אליו */
async function hostHere(quiz, settings, snap) {
  const free = await hostLock(); if (!free) throw new Error('כבר פתוח משחק בלשונית אחרת. המשיכו שם, או סגרו אותו קודם');
  try { return await hostRoom(quiz, settings, snap, free); } catch (e) { free(); throw e; }
}
async function hostRoom(quiz, settings, snap, free) {
  const w = snap ? null : warm; if (w) { warm = null; clearTimeout(w.t); } let id = snap?.id || w?.id || Net.code(16);
  const tokens = new Map(snap?.tokens), links = new Set(); let pin = snap?.room.pin, room, net, key = null, over = false, saving, warned = false, kept = null;
  const write = () => { saving = 0; if (over) return; const { quiz: now, ...state } = room.dump(); store.set('room', { at: Date.now() }); const first = kept === now ? Promise.resolve() : disk.set('quiz', now).then(() => { kept = now; }); return first.then(() => disk.set('room', { id, tokens: [...tokens], room: state })).catch(() => { if (!warned) toast('הדפדפן לא מאפשר לשמור את המשחק. אל תרעננו את הדף'); warned = true; }); };
  const save = () => { if (!saving) saving = setTimeout(write, 250); }, flush = () => { if (saving) { clearTimeout(saving); write(); } }; addEventListener('pagehide', flush);
  const tell = (l, only) => {
    if (!l.pad && (!l.pid || only && l.pid !== only)) return; const v = room.view(l.pad ? 'remote' : 'player', l.pid), i = v.q?.image?.slice(4);
    if (i && !l.seen.has(i)) { l.seen.add(i); l.send({ img: i, data: room.image(+i) }); } l.send({ view: v });
  };
  const push = only => { if (over) return; const v = room.view('host'), i = v.q?.image?.slice(4); if (i) pics[i] = room.image(+i); onView(v); for (const l of links) tell(l, only); save(); };
  const hooks = { onChange: (_, only) => room && push(only), onEmote: fly, imageUrl: i => 'img:' + i, max: 40 };
  const op = {
    ping: () => ({}),
    info: () => ({ label: room.label, names: room.settings.names, taken: room.settings.names === 'list' ? [...room.players.values()].filter(p => p.status !== 'out').map(p => p.name) : [] }),
    join(l, m) { if (l.pid || l.pad) throw new Error('כבר נכנסתם'); if (m.ver !== 3) throw new Error('הדף בטלפון ישן. רעננו אותו והיכנסו שוב'); const p = room.join(m.d || {}), t = Net.code(24); tokens.set(t, p.id); l.pid = p.id; clearTimeout(saving); write(); return { token: t }; }, // נשמר מיד, כדי שרענון של המארח ברגע ההצטרפות לא יאבד אף אחד
    resume(l, m) { const who = tokens.get(m.token); if (!who) return { gone: true }; if (who === 'pad') l.pad = true; else { l.pid = who; room.setConnected(who, true); } return {}; },
    /* קישור השלט חד פעמי: מי שסרק ראשון מקבל אותו, והוא מתבטל */
    pad(l, m) { if (!key || m.key !== key) throw new Error('הקישור לשלט כבר לא בתוקף. פתחו אותו שוב במסך הגדול'); key = null; l.pad = true; padUrl = ''; const t = Net.code(24); tokens.set(t, 'pad'); save(); draw(); return { token: t }; },
    act(l, m) {
      if (l.pad && m.action !== 'close') room.host(m.action, m.data || {});
      else if (l.pid && Object.hasOwn(PLAY, m.action)) PLAY[m.action](room, l.pid, m.data); else throw new Error('רק המארח יכול לעשות את זה'); return {};
    }
  };
  const peer = l => {
    links.add(l); l.seen = new Set(); let n = 0, since = Date.now();
    l.onMsg = m => { // מכשיר ששולח יותר מ-40 הודעות בשנייה נותק
      if (Date.now() - since > 1000) { since = Date.now(); n = 0; } if (++n > 40) return l.close();
      let r; try { if (!Object.hasOwn(op, m.op)) return; r = op[m.op](l, m); } catch (e) { r = { err: e.code || e instanceof Engine.GameError || /[א-ת]/.test(e.message) ? e.message : 'משהו השתבש' }; }
      l.send({ re: m.n, ...r }); if (['join', 'resume', 'pad'].includes(m.op)) tell(l);
    };
    l.onClose = () => { links.delete(l); if (!over && l.pid && ![...links].some(x => x.pid === l.pid)) room.setConnected(l.pid, false); };
  };
  const lost = () => toast('קוד החדר נתפס. מי שכבר בפנים ממשיך, ואי אפשר לצרף חדשים');
  /* החיבור שהוכן מראש. אם הוא נפל בינתיים, או שהקוד תפוס, פותחים חדש */
  if (w) { const n = await w.net.catch(e => { if (!e.taken) throw e; return null; }); if (n?.up()) { Object.assign(w.on, { peer, lost }); net = n; pin = w.pin; } else { n?.close(); id = Net.code(16); } }
  for (let i = 0; !net; i++) {
    if (!snap) pin = newPin();
    try { net = await Net.host(pin, id, { peer, lost }); } catch (e) { if (!e.taken || i > (snap ? 2 : 5)) throw e.taken ? new Error('החדר פתוח בחלון אחר') : e; if (snap) await new Promise(r => setTimeout(r, 1500)); }
  }
  room = snap ? Engine.Room.load(snap.room, hooks) : new Engine.Room({ quiz, pin, ...settings, ...hooks });
  role.is = 'host'; await write(); // רענון מיד אחרי הפתיחה לא מאבד את החדר
  const close = () => { if (over) return; over = true; clearTimeout(saving); removeEventListener('pagehide', flush); disk.clear(); free(); room.stop(); for (const l of links) l.send({ gone: true }); setTimeout(() => net.close(), 400); padUrl = ''; };
  return { pin, start: push, close, pad() { key = Net.code(10); return `${SITE}/#${pin}-${key}`; }, act(a, d) { if (a === 'close') return close(); try { room.host(a, d); if (a === 'swap') { clearTimeout(saving); write(); } } catch (e) { toast(e.message); } } };
}
/* הכתובת שב-QR ובקישורים: יעד האתר שהוגדר בזמן הבנייה, גם כשהמשחק נפתח מכתובת חלופית. */
const SITE = (window.MI_SITE || (/^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/[^/]*$/, '') : '')).replace(/\/+$/, '');
const PLAY = { lie: (r, p, d) => r.write(p, d), answer: (r, p, d) => r.answer(p, d), leave: (r, p) => r.leave(p), emote: (r, p, d) => r.emote(p, d), sure: (r, p, d) => r.setSure(p, d), chest: (r, p, d) => r.pickChest(p, d), help: (r, p, d) => r.help(p, d) };
/* כל מה שמגיע ממארח אחר עובר ניקוי: טקסט רק בשדות של טקסט, ובכל שאר השדות רק מספרים ומילות מפתח */
const TEXT = new Set(['title', 'label', 'text', 'emoji', 'explain', 'source', 'options', 'solution', 'name', 'team', 'to', 'key', 'answer', 'again', 'by']), WORD = new Set(['role', 'pin', 'phase', 'step', 'type', 'pace', 'names', 'theme', 'mode', 'kind', 'status', 'id']);
const clean = (v, k) => {
  if (Array.isArray(v)) return v.slice(0, 200).map(x => clean(x, k));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([n]) => n !== '__proto__').map(([n, x]) => [n, clean(x, n)]));
  if (typeof v !== 'string') return typeof v === 'number' && !Number.isFinite(v) ? 0 : v;
  if (k === 'image') return /^img:\d+$/.test(v) ? v : ''; return TEXT.has(k) ? v.slice(0, 400) : WORD.has(k) && /^[\w-]{1,24}$/.test(v) ? v : '';
};
const trusted = v => { const c = clean(v); if (c.settings && !Object.hasOwn(MODE, c.settings.mode)) c.settings.mode = 'classic'; return c; };
/* הטלפון: קישור אחד למארח, שמתחבר מחדש לבד */
async function guest(pin, token) {
  let link, over = false, busy = false, n = 0; const waits = new Map(), sleep = ms => new Promise(r => setTimeout(r, ms));
  const req = (m, ms = 8000) => new Promise((ok, no) => { const id = ++n; waits.set(id, [ok, no]); link?.send({ ...m, n: id }); setTimeout(() => waits.delete(id) && no(new Error('המארח לא ענה. נסו שוב')), ms); });
  const drop = () => { if (link) { link.onClose = null; link.close(); } for (const [, no] of waits.values()) no(new Error('החיבור נקטע. נסו שוב')); waits.clear(); };
  const finish = () => { if (over) return; me.close(); gone(); };
  const connect = async () => {
    const l = await Net.join(pin); if (over) return l.close(); link = l; me.down = false;
    l.onMsg = m => {
      if (over || link !== l) return; if (m.gone) return finish();
      if (m.img != null && /^\d+$/.test(m.img) && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(m.data)) pics[m.img] = m.data;
      if (m.view && typeof m.view === 'object') onView(trusted(m.view)); const w = waits.get(m.re); if (w) { waits.delete(m.re); m.err ? w[1](new Error(String(m.err))) : w[0](m); }
    };
    l.onClose = () => { if (link !== l || over || leaving) return; me.down = true; drop(); if (me.token) { toast('החיבור נקטע. מתחברים מחדש'); again(); } };
  };
  /* לולאה אחת בלבד, גם אם כמה סימנים לניתוק מגיעים יחד */
  const again = async () => {
    if (busy) return; busy = true;
    for (let tries = 0; !over; tries++) { try { drop(); await connect(); if (over) break; await req({ op: 'resume', token: me.token }); break; } catch { if (tries > 25) { finish(); break; } await sleep(2000); } }
    busy = false;
  };
  /* אחרי נעילת מסך או מעבר רשת הקישור יכול להיראות פתוח אבל להיות מת */
  const check = () => { if (over || busy || !me.token || document.visibilityState !== 'visible') return; req({ op: 'ping' }, 3000).catch(() => { if (!over) again(); }); };
  const me = { token, down: false, req, act: (action, data) => req({ op: 'act', action, data }).catch(e => over || toast(e.message)), close() { over = true; document.removeEventListener('visibilitychange', check); removeEventListener('online', check); drop(); } };
  document.addEventListener('visibilitychange', check); addEventListener('online', check);
  if (token) again(); else try { await connect(); } catch (e) { me.close(); throw e; }
  return me;
}
/* בהדגמה רצים על אותו מנוע מארח, משתתף אחד אמיתי ושישה משתתפים ממוחשבים */
function local(quiz, settings) {
  const bots = []; let me = null, seen = ''; const subs = { host: null, player: null };
  const room = new Engine.Room({ quiz, pin: '482910', ...settings, onChange: () => { bot(); push(); }, onEmote: e => subs.host && fly(e) });
  const push = () => { subs.host?.(room.view('host')); if (me) subs.player?.(room.view('player', me)); };
  const later = (f, ms) => setTimeout(() => room.paused !== null ? later(f, 1000) : f(), ms); // כשהשעון עצור גם המחשב מחכה
  const LIES = ['אף אחד לא יודע', 'בערך שבעים', 'סבא יוסף', 'בצפון הרחוק', 'רק בימי שלישי', 'זה סוד משפחתי'];
  const bot = () => { const at = () => room.phase + room.index + ':' + room.queue[room.index], s = at(); if (!['write', 'active'].includes(room.phase) || s === seen) return; seen = s;
    if (room.phase === 'write' || room.picks) return bots.forEach((b, i) => later(() => { if (at() !== s) return; try { if (room.phase === 'write') room.write(b.id, LIES[(i + room.index) % 6]); else { const can = room.picks.map((x, j) => j).filter(j => !room.picks[j].off && !room.picks[j].by.includes(b.id)), t = can.find(j => room.picks[j].truth); room.answer(b.id, t != null && Math.random() < b.skill ? t : can[rnd(can.length)]); } } catch { } }, 1500 + Math.random() * 6500));
    for (const b of bots) later(() => { if (at() !== s) return; const q = room.q, ok = Math.random() < (room.isSecond ? .85 : b.skill), n = q.options.length; let v = q.type === 'typed' ? (ok ? q.options[0] : 'לא יודע') : q.type === 'pin' ? { x: ok ? q.correct.x : Math.random(), y: ok ? q.correct.y : Math.random() } : q.type === 'number' ? (ok ? q.correct : Math.round(q.correct * (.6 + Math.random() * .7)) + 1) : q.type === 'multi' ? q.correct.map(i => room.shown.indexOf(i)).slice(ok ? 0 : 1) : q.type === 'poll' ? rnd(n) : q.type === 'order' ? q.options.map((_, i) => room.shown.indexOf(i)) : room.shown.indexOf(q.correct); if (q.type === 'multi' && !v.length) v = [room.shown.findIndex(i => !q.correct.includes(i))]; if (!ok && !['typed', 'number', 'multi', 'pin'].includes(q.type)) v = q.type === 'order' ? [...v].reverse() : rnd(n); try { if (Math.random() < .6) room.setSure(b.id, rnd(3)); room.answer(b.id, v); } catch { } }, 1500 + Math.random() * 6500); };
  const addBot = i => { if (room.phase !== 'lobby') return; try { const p = room.join({ fruit: [20008, 11, 30613, 50014, 80010, 70215][i], trait: (i * 3 + 1) % TRAITS.length, name: ['נועה', 'איתי', 'תמר', 'יונתן', 'שירה', 'דניאל'][i] }); bots.push({ id: p.id, skill: .35 + i * .08 }); } catch { } };
  for (let i = 0; i < 6; i++) setTimeout(() => addBot(i), 150 + i * 250);
  return { pin: '482910', join: 'https://quizzo.example', settings: room.settings, sub(role, fn) { subs[role] = fn; push(); }, joinMe(d) { const p = room.join(d); p.status = 'in'; me = p.id; room.changed(); }, get joined() { return !!me; },
    act(role, action, data) { try { if (role === 'host') room.host(action, data); else if (action === 'leave') { room.leave(me); me = null; } else PLAY[action]?.(room, me, data); } catch (e) { toast(e.message); } }, stop: () => room.stop() };
}

/* ---------- מצב הדף ---------- */
let dare = null, couch = null, kept2 = null, padUrl = '', door = null, typed = null, live = [], played = null, drill = null, crowd = [0, 0], conn = null, hub = null, view = null, skew = 0, step = '', side = 'host', order = [], meta = null, password = '';
let chosen = '', draft = null, screen = 'home', joinPin = '', look = { f: rnd(FRUITS.length), c: 0, a: 0, ...store.get('look', {}) }, lookTab = 'f', showTimes = false, nick = { trait: rnd(TRAITS.length), name: '' }, opts = { pace: 'fast', time: 0, auto: true, approve: true, names: 'list', board: false, second: true, teams: 0, shuffle: false, emotes: true, theme: 'sun', mode: 'classic', where: 'room', helps: false, aloud: false, couchN: 2, couch: [...TEAMS], cats: ['parasha', 'math', 'english', 'science', 'media'], rows: 4, hard: 'mix', ...store.get('opts', {}) };
let bank = DEMO ? { questions: window.DEMO_BANK, pending: [], ai: false } : null, pickq = { grade: 1, subjects: ['parasha'], topic: '', show: '', count: 10, style: 'choice', ...store.get('pick', {}) }, pollT, swapOpen = false;
const COUNTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]; if (!COUNTS.includes(pickq.count)) pickq.count = COUNTS.find(n => n >= pickq.count) || 10;
const WHO = { kids: 'עד גיל 8', tweens: 'גיל 9 עד 12', teens: 'גיל 13 עד 17', adults: 'מבוגרים', family: 'כל הגילים יחד' };
const SUBJ = { parasha: 'תורה', math: 'חשבון', geometry: 'הנדסה', english: 'אנגלית', science: 'מדעים', geography: 'גאוגרפיה', media: 'מדיה', odd: 'מה שונה?' }, GR = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];
pickq.subjects = pickq.subjects.filter(x => SUBJ[x]); if (!pickq.subjects.length) pickq.subjects = ['parasha']; if (!SHOWS.includes(pickq.show)) pickq.show = '';
/* הדמות כמספר אחד, כמו שהמנוע שומר אותה */
const avatar = (l = look) => l.f + 100 * l.c + 10000 * l.a;
for (const [k, n] of [['f', FRUITS.length], ['c', 8], ['a', extras.length]]) if (!Number.isInteger(look[k]) || look[k] < 0 || look[k] >= n) look[k] = 0; // ערך פגום באחסון
/* מגרסה 3.1 ברירת המחדל היא משחק על זמן. הגדרת קצב ישנה מתאפסת פעם אחת */
if (opts.v !== 31) { Object.assign(opts, { v: 31, pace: 'fast', time: 0 }); delete opts.speed; store.set('opts', opts); }
const STYLE = [['choice', 'בחירה מ-4'], ['tf', 'נכון או לא נכון'], ['typed', 'כתיבת תשובה'], ['mix', 'מעורב']];
/* שאלה מהמאגר בסגנון שהמנהל בחר. שאלה שלא מתאימה לסגנון נשארת שאלת בחירה */
const styled = (q, style, i, yes = rnd(2) === 0) => {
  if (q.subject === 'odd' || q.topic === 'מה שונה מספרית') return q; // היוצא מן הכלל חייב להישאר מוצג לצד שלוש האפשרויות האחרות
  if (style === 'mix') style = ['choice', 'tf', 'typed'][i % 3];
  if (style === 'typed' && q.subject === 'media') style = 'choice'; // במדיה לא כותבים תשובות: שמות של דמויות קשה לאיית
  const answer = q.options[q.correct], bare = answer.replace(/[\u2066-\u2069]/g, '').trim();
  if (style === 'tf' && (q.tf || !/השלימו|___/.test(q.text))) { const wrong = q.options.filter((_, j) => j !== q.correct), said = yes ? answer : wrong[rnd(wrong.length)], text = q.tf ? q.tf.replaceAll('{}', said) : `${q.text}\nהתשובה: ${said}`, explain = yes ? q.explain : `התשובה הנכונה: ${answer}. ${q.explain || ''}`.trim(); if (text.length <= 160 && explain.length <= 240) return { ...q, type: 'tf', text, options: ['נכון', 'לא נכון'], correct: yes ? 0 : 1, explain }; }
  if (style === 'typed' && /^\d+$/.test(bare)) return { ...q, type: 'number', options: [], correct: +bare, margin: 0, closest: false, seconds: Math.max(30, q.seconds) };
  /* רק שאלות שהוגדרו להן נוסחים מקובלים ב-bank/typed.txt */
  if (style === 'typed' && q.typed) return { ...q, type: 'typed', text: /^[A-Za-z]/.test(q.typed[0]) ? q.text + ' (כתבו באנגלית)' : q.text, options: [...q.typed], correct: undefined, seconds: Math.max(40, q.seconds) };
  return q;
};
/* בחירת הפרשה, לפי סדר התורה. בלי מאגר (תרגול בשרת) מוצגות כל הפרשות. פרשה שלא ברשימה נוספת בסוף */
/* כשנבחרה רק מדיה אין מה לבחור רמה. עם עוד נושאים הרמה נשארת, ומשפיעה רק עליהם */
const hasLevel = () => pickq.subjects.some(leveled);
const levelNote = () => pickq.subjects.every(leveled) ? '' : '<small>הרמה לא משפיעה על שאלות המדיה.</small>';
const levelPick = () => hasLevel() ? `<section class="opt"><h2>רמה</h2><div class="chips levels" style="justify-content:start">${GR.map((g, i) => `<button data-do="grade" data-i="${i + 1}" aria-pressed="${pickq.grade === i + 1}">${g}'</button>`).join('')}</div>${levelNote()}</section>` : '';
/* כתיבת תשובה מוצעת רק כשיש נושא נוסף חוץ ממדיה */
const canWrite = () => pickq.subjects.some(s => s !== 'media' && s !== 'odd');
const picker = (id, label, pick, items, selected) => {
  const current = items.find(([value]) => String(value) === String(selected))?.[1] || items[0][1];
  return `<div class="choice-control"><label for="${id}">${label}</label><details class="choice-picker"><summary aria-label="${label}: ${esc(current)}"><span>${esc(current)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="choice-options">${items.length > 12 ? `<input class="choice-search" type="search" aria-label="חיפוש ${label}" placeholder="חיפוש ${label}..." autocomplete="off"><p class="choice-none" role="status" hidden>לא נמצאו תוצאות</p>` : ''}<div class="choice-list" role="listbox" aria-label="${label}">${items.map(([value, text]) => `<button type="button" role="option" data-do="pickChoice" data-for="${id}" data-v="${esc(value)}" data-label="${esc(text)}" aria-selected="${String(value) === String(selected)}">${esc(text)}</button>`).join('')}</div></div></details><select id="${id}" class="choice-native" data-pick="${pick}" aria-hidden="true" tabindex="-1">${items.map(([value, text]) => `<option value="${esc(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></div>`;
};
const showPick = () => pickq.subjects.includes('media') ? picker('sh', 'סדרה או יוצר', 'show', [['', 'כל המדיה'], ...SHOWS.map(t => [t, t])], pickq.show) : '';
const topicPick = () => {
  if (!pickq.subjects.includes('parasha')) return showPick();
  const have = bank && new Set(bank.questions.filter(q => q.subject === 'parasha' && q.topic).map(q => q.topic)), list = have ? [...PARSHIOT.filter(t => have.has(t)), ...[...have].filter(t => !PARSHIOT.includes(t))] : PARSHIOT;
  const book = bookOf(pickq.topic), show = book ? list.filter(t => BOOKS[book].includes(t)) : list;
  return picker('bk', 'ספר', 'topic', [['', 'כל התורה'], ...Object.keys(BOOKS).map(b => [b, b])], book) + picker('tp', 'פרשה', 'topic', [[book, book ? 'כל ' + book : 'כל הפרשות'], ...show.map(t => [t, t])], pickq.topic) + (pickq.topic ? '<small class="near">מתחילים מהרמה הקרובה ביותר לרמה שבחרתם</small>' : '') + showPick();
};
const topicName = t => isBook(t) ? t : 'פרשת ' + t;
/* שם הנושא, או הפרשה, הספר או הסדרה שנבחרו בתוכו */
const pickName = s => s === 'parasha' && pickq.topic ? topicName(pickq.topic) : s === 'media' && pickq.show ? pickq.show : SUBJ[s];
/* כמה שאלות מכל נושא, ומה באמת יש במאגר */
const countPick = got => {
  const far = pickq.topic ? 0 : got.filter(q => q.grade !== pickq.grade && leveled(q.subject)).length, short = pickq.subjects.map(s => [s, got.filter(q => q.subject === s).length]).filter(([, n]) => n < pickq.count);
  const one = pickq.topic && !isBook(pickq.topic), own = one ? got.filter(q => q.topic === pickq.topic).length : 0, more = one ? got.filter(q => q.subject === 'parasha').length - own : 0;
  const counts = COUNTS;
  return picker('ct', pickq.subjects.length > 1 ? 'כמה שאלות מכל נושא?' : 'כמה שאלות?', 'count', counts.map(n => [n, String(n)]), pickq.count) + `${far ? `<small>ברמה ${GR[pickq.grade - 1]}' אין מספיק שאלות, ולכן ${far === 1 ? 'שאלה אחת תגיע' : far + ' שאלות יגיעו'} מהרמות הקרובות.</small>` : ''}${more ? `<small>בפרשת ${esc(pickq.topic)} יש ${nq(own)}, ולכן ${more === 1 ? 'עוד שאלה אחת תגיע' : `עוד ${more} יגיעו`} מפרשות קרובות ב${bookOf(pickq.topic)}.</small>` : ''}${short.map(([s, n]) => `<small>${s === 'parasha' && pickq.topic ? esc(bookOf(pickq.topic) || topicName(pickq.topic)) : pickName(s)}: במאגר יש ${nq(n)}.</small>`).join('')}`;
};
/* בנכון או לא נכון חצי מהתשובות נכונות וחצי לא, בסדר אקראי. הגרלה נפרדת לכל שאלה יצאה לפעמים "נכון" בכולן */
/* ב"מעורב" הסגנון מתחלף בתוך כל נושא. לפי המקום בחידון, ב-3 או 6 נושאים כל נושא היה נתקע על סגנון אחד */
const styledAll = list => { const seen = {}, turn = list.map(q => { const s = seen[q.subject] ??= { at: Object.keys(seen).length, n: 0 }; return s.at + s.n++; }), at = list.map((_, i) => i).filter(i => styled(list[i], pickq.style, turn[i], false).type === 'tf'), odd = rnd(2), yes = new Set(shuffle(at).slice(0, (at.length + odd) >> 1)); return list.map((q, i) => styled(q, pickq.style, turn[i], yes.has(i))); };
/* שם החידון, עד 60 תווים: שמות שלמים, אחר כך "ועוד", והרמה תמיד נשארת */
const pickTitle = () => {
  const all = pickq.subjects.map(pickName), tail = hasLevel() ? `, רמה ${GR[pickq.grade - 1]}'` : '', room = 60 - tail.length;
  let n = all.length, t = all.join(', ');
  while (t.length > room && n > 1) { const more = all.length - --n; t = `${all.slice(0, n).join(', ')} ועוד ${more === 1 ? 'נושא' : more + ' נושאים'}`; }
  return (t.length > room ? t.slice(0, room - 1).replace(/[\s,:]+\S*$/, '') + '…' : t) + tail;
};
/* חידון מהמאגר לפי הבחירה */
const fromPick = () => { const out = perTopic(bank.questions, pickq, pickq.count); return validateQuiz({ title: pickTitle(), questions: styledAll(out) }); };
/* מעבר לנושא אחר באמצע משחק */
const swapBox = v => { const got = perTopic(bank.questions, pickq, pickq.count), mid = !['lobby', 'ended'].includes(v.phase); return `<div class="padqr" role="dialog" aria-modal="true" aria-label="מעבר לנושא אחר"><div class="swapbox"><h2>עוברים לנושא אחר</h2><p>${mid ? 'אותם משתתפים, והניקוד נשמר.' : 'אותם משתתפים, חידון חדש.'}${['ready', 'write', 'active'].includes(v.phase) ? ' השאלה הנוכחית תתבטל.' : ''}</p>
    <div class="chips">${Object.entries(SUBJ).map(([k, n]) => `<button data-do="subj" data-v="${k}" aria-pressed="${pickq.subjects.includes(k)}">${n}</button>`).join('')}</div>
    ${hasLevel() ? `<div class="chips levels" role="group" aria-label="רמה">${GR.map((g, i) => `<button data-do="grade" data-i="${i + 1}" aria-label="רמה ${g}" aria-pressed="${pickq.grade === i + 1}">${g}'</button>`).join('')}</div>` : ''}
    <div class="opt">${hasLevel() ? levelNote() : ''}${topicPick()}${countPick(got)}</div><button class="go" data-do="swapGo" ${got.length ? '' : 'disabled'}>${got.length ? `עוברים (${nq(got.length)})` : 'אין שאלות לבחירה הזאת'}</button><button data-do="swapOff">ביטול</button></div></div>`; };
/* פרשה שנשמרה ואין לה שאלות במאגר שנטען מתאפסת. אחרת הרשימה מציגה "כל הפרשות" והסינון נשאר פעיל */
const checkTopic = () => { if (pickq.topic && !isBook(pickq.topic) && bank && !bank.questions.some(q => q.subject === 'parasha' && q.topic === pickq.topic)) { pickq.topic = ''; store.set('pick', pickq); } };
checkTopic();
const ask = async (op, d = {}) => { bank = await call('bank', { password, op, ...d }); checkTopic(); clearTimeout(pollT); if (bank.busy) pollT = setTimeout(() => run(async () => { await ask('list'); if (screen === 'bank') draw(); }), 3000); };
let library = LOCAL() ? store.get('quizzes', []) : [], cur = 0;
/* of: של איזה חשבון הטיוטה. לא מציעים אותה למי שנכנס לחשבון אחר */
const myDraft = () => { const d = store.get('draft'); return d && (!d.of || d.of === nowIn()) ? d : null; };
const stash = () => store.set('draft', draft && { ...draft, questions: draft.questions.map(({ image, ...q }) => q) });
const keepLocal = l => { try { localStorage.setItem('mi:quizzes', JSON.stringify(l)); } catch { throw new Error('אין מקום בדפדפן. נסו פחות תמונות'); } library = l; navigator.storage?.persist?.().catch(() => {}); };
/* באתר לשונית אחרת יכולה לשנות את הרשימה, ולכן קוראים אותה מחדש לפני כל שינוי. זמנים שעוד לא נשמרו לא הולכים לאיבוד */
const reread = () => { if (LOCAL()) library = store.get('quizzes', library).map(q => waiting.get(q.id)?.q || q); };
let seq = 0; const newId = () => `l${Date.now()}-${++seq}-${rnd(1e6)}`;
/* החידונים מהחשבון. מה שלא תקין לא נכנס למסך. זמנים שעוד לא נשמרו לא הולכים לאיבוד */
let cloudState = ''; // '' עוד לא נטען, busy, ok, או הודעת שגיאה
/* inAs: של מי הרשימה שעל המסך. אם ההתחברות הסתיימה או הוחלפה מתחתיה, מנקים הכול ולא שומרים כלום, כדי שחידון לא יעבור מחשבון לחשבון */
const nowIn = () => cloud?.me?.id || '';
let inAs = nowIn();
const seatMoved = () => { const id = nowIn(); if (id === inAs) return false; inAs = id; signedOut(); if (draft?.of && id && draft.of !== id) draft = null; return true; };
const MOVED = 'החשבון השתנה בזמן הפעולה, ולכן היא נעצרה', still = who => who === inAs && who === nowIn();
/* f פונה לחשבון, ו-done מעדכן את המסך. אם החשבון השתנה בזמן ההמתנה, done לא רץ. quiet: טעינה ברקע לא מעבירה למסך אחר */
const viaCloud = async (f, done, quiet) => {
  const who = inAs, away = () => { seatMoved(); if (!quiet) go(nowIn() ? 'setup' : 'account'); };
  if (!still(who)) { away(); throw new Error(MOVED); }
  let r; try { r = await f(); } catch (e) { if (!still(who)) away(); throw e; }
  if (!still(who)) { seatMoved(); throw new Error(MOVED); } return done(r);
};
const fromCloud = quiet => viaCloud(() => cloud.list(), list => { library = list.flatMap(({ id, ...q }) => { try { return [waiting.get(id)?.q || { ...validateQuiz(q), id }]; } catch { return []; } }); }, quiet);
/* מאגר השאלות מגיע ממסד הנתונים, פעם אחת בכל פתיחה של האתר. בלי רשת או כשהמסד לא זמין משתמשים בעותק שבא עם הדף */
let bankLoad = null;
const loadBank = () => bankLoad ??= cloud && cloud.questions().then(rows => {
  const good = rows.flatMap(({ typed, ...r }) => { const q = { ...r, type: 'choice', ...(typed && { typed }) }; try { if (!SUBJ[q.subject] || !Number.isInteger(q.grade)) return []; validateQuiz({ title: 'x', questions: [q] }); return [q]; } catch { return []; } });
  if (!good.length) return;
  // שאלות "מה שונה", בכל רמה בנפרד, וגם גאוגרפיה והנדסה: המסד קובע אם לפחות חצי מהן כבר שם. אחרת מציגים את אלה שמצורפות לאתר.
  const kind = q => q.subject === 'odd' ? q.grade : q.topic === 'מה שונה מספרית' ? 'math' : ['geography', 'geometry'].includes(q.subject) ? q.subject : 0, count = (list, k) => list.filter(q => kind(q) === k).length, own = window.DEMO_BANK;
  const old = new Set(own.map(kind).filter(k => k && count(good, k) * 2 < count(own, k)));
  // סדרה חדשה שנמצאת בגרסת האתר אבל עוד לא יובאה למסד נשארת זמינה; סדרה שכבר במסד נשלטת רק משם.
  const fromDb = new Set(good.filter(q => q.subject === 'media').map(q => q.topic)), missingShows = new Set(own.filter(q => q.subject === 'media' && q.topic && !fromDb.has(q.topic)).map(q => q.topic));
  bank.questions = [...good.filter(q => !old.has(kind(q))), ...own.filter(q => old.has(kind(q)) || q.subject === 'media' && missingShows.has(q.topic))];
  checkTopic(); if (['bank', 'topics', 'train'].includes(screen)) draw();
}).catch(() => { bankLoad = null; });
const loadCloud = async () => {
  if (!cloud?.me) return; if (cloudState !== 'ok') cloudState = 'busy';
  const who = inAs; try { await fromCloud(true); cloudState = 'ok'; left = locals().length; } catch (e) { if (!still(who) || !cloud.me) { if (screen === 'setup') draw(); return toast(cloud.me ? e.message : 'צריך להיכנס שוב לחשבון'); } cloudState = e.message; }
  if (screen === 'setup') draw();
};
/* חידונים תקינים שעוד נמצאים רק בדפדפן */
let left = 0, moving = false; const locals = () => store.get('quizzes', []).flatMap(q => { try { return [{ id: q.id, ok: validateQuiz(q) }]; } catch { return []; } });
const signedOut = () => { for (const w of waiting.values()) clearTimeout(w.t); waiting.clear(); cloudState = ''; library = LOCAL() ? store.get('quizzes', []) : []; };
/* חידונים שנבנו בדפדפן לפני הכניסה עוברים לחשבון, ונמחקים מהדפדפן רק אחרי שנשמרו */
const moveIn = async () => {
  const who = inAs; await fromCloud(); cloudState = 'ok'; const have = new Set(library.map(sameKey)); let n = 0, bad = '';
  /* חידון אחד שלא נכנס, למשל כי הוא גדול מדי, לא עוצר את האחרים. בלי רשת עוצרים */
  for (const { id, ok } of locals().reverse()) {
    if (!have.has(sameKey(ok))) try { await saveQuiz(ok, who); have.add(sameKey(ok)); n++; } catch (e) { bad = e.message; if (e.http === 400) continue; break; }
    if (!still(who)) { bad = MOVED; break; } store.set('quizzes', store.get('quizzes', []).filter(x => x.id !== id));
  }
  left = cloud.me ? locals().length : 0; return { n, bad };
};
/* בשרת ביתי החידונים נשמרים לכל המנהלים, באתר בחשבון של המנהל, ובלי חשבון רק בדפדפן */
const saveQuiz = async (q, who = inAs) => {
  if (who !== inAs) throw new Error(MOVED);
  if (inAs || nowIn()) return viaCloud(() => cloud.save(q), id => { const item = { ...q, id }; library = library.some(x => x.id === id) ? library.map(x => x.id === id ? item : x) : [item, ...library]; return id; }); if (!DEMO) { const r = await call('quizzes', { password, op: 'save', quiz: q }); library = library.some(x => x.id === r.id) ? library.map(x => x.id === r.id ? r : x) : [r, ...library]; return r.id; } reread(); const id = q.id || newId(), item = { ...q, id }; keepLocal(library.some(x => x.id === id) ? library.map(x => x.id === id ? item : x) : [item, ...library]); return id; };
const dropQuiz = async id => { if (inAs || nowIn()) return viaCloud(() => cloud.drop(id), () => { library = library.filter(q => q.id !== id); }); if (DEMO) { reread(); return keepLocal(library.filter(q => q.id !== id)); } await call('quizzes', { password, op: 'drop', id }); library = library.filter(q => q.id !== id); };
const mine = () => library, all = mine;
/* הבחירה נשמרת לפי מזהה, כי הרשימה יכולה להשתנות מתחתיה: לשונית אחרת, שחזור או מנהל אחר */
const picked = () => all().find(q => q.id === chosen) || all()[0];

/* ---------- גיבוי ושחזור של כל החידונים ---------- */
const MAX_BACKUP = 200 * 1024 * 1024;
/* ייתכן שמנהל אחר או לשונית אחרת שינו את הרשימה, ולכן קוראים אותה מחדש. קודם שומרים זמנים שעוד מחכים */
const freshLibrary = async () => { chosen = picked()?.id || ''; await Promise.all([...waiting.keys()].map(flushTimes)); await sending; if (inAs || nowIn()) await fromCloud(); else if (DEMO) reread(); else library = (await call('host', { password })).mine || library; };
/* שני חידונים זהים אם אחרי הניקוי התוכן שלהם זהה. המזהה לא נחשב */
const sameKey = q => { try { return JSON.stringify(validateQuiz(q)); } catch { return JSON.stringify(q); } };
const backup = async () => {
  await freshLibrary(); draw();
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'mi-yodea', v: 1, quizzes: library.map(({ id, ...q }) => q) })], { type: 'application/json' }));
  a.download = `Quizzo - גיבוי ${new Date().toLocaleDateString('en-CA')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
/* השחזור רק מוסיף. אף חידון קיים לא נמחק ולא נדרס. בזמן השחזור פעולות על הרשימה חסומות */
let restoring = false;
const MAX_SAVED = 300, BUSY = new Set(['edit', 'drop', 'open', 'dareMe', 'bots', 'times', 'jump', 'sameTime', 'backup', 'restore']);
const wait = () => { toast('משחזרים עכשיו. חכו שהשחזור יסתיים'); };
const restore = async file => {
  if (file.size > MAX_BACKUP) throw new Error('הקובץ גדול מ-200MB, ולכן לא נטען');
  toast('משחזרים...'); await new Promise(r => setTimeout(r, 250)); // נותנים להודעה להופיע לפני העבודה הכבדה
  let data; try { data = JSON.parse(await file.text()); } catch { }
  if (data?.app !== 'mi-yodea' || data.v !== 1 || !Array.isArray(data.quizzes)) throw new Error('זה לא קובץ גיבוי תקין של "Quizzo". שום דבר לא השתנה');
  const who = inAs; await freshLibrary(); const have = new Set(library.map(sameKey)), list = []; let added = 0, skipped = 0, bad = 0, over = 0, stop = '';
  for (const raw of data.quizzes) {
    let q; try { q = validateQuiz(raw); } catch { bad++; continue; }
    const key = JSON.stringify(q); if (have.has(key)) skipped++; else { have.add(key); list.push(q); }
  }
  let whole = false;
  if (LOCAL()) { // כותבים את כל הרשימה פעם אחת. אם אין מקום, מוסיפים אחד אחד עד שהוא נגמר
    over = list.splice(Math.max(0, MAX_SAVED - library.length)).length;
    if (list.length) try { keepLocal([...list.map(q => ({ ...q, id: newId() })), ...library]); added = list.length; whole = true; } catch { }
  }
  /* כל חידון שנשמר נכנס לראש הרשימה, ולכן עוברים מהסוף להתחלה והסדר נשמר */
  if (!whole) for (const q of list.reverse()) {
    try { await saveQuiz(q, who); added++; } catch (e) { stop = e.message; if (e.status === 401) password = ''; break; }
  }
  if (screen === 'setup') draw();
  toast(`${stop ? `השחזור נעצר באמצע: ${stop}. ` : ''}שוחזרו: ${added}. דולגו (כבר קיימים): ${skipped}. לא תקינים: ${bad}${over ? `. אפשר לשמור עד ${MAX_SAVED} חידונים, ולכן ${over} לא שוחזרו` : ''}`);
};

/* מה משחקים: הנושא והרמה, או own לחידון שבנו לבד. השאלות עצמן לא נשלחות */
const tagOf = quiz => { const got = quiz.questions.map(q => bank.questions.find(b => b.text === q.text)).filter(Boolean), subs = [...new Set(got.map(q => q.subject))], g = got.map(q => q.grade).sort((a, b) => a - b); return { questions: quiz.questions.length, who: opts.who || '', ...(got.length * 2 <= quiz.questions.length ? { subject: 'own', grade: 0 } : { subject: subs.length > 1 ? 'mixed' : subs[0], grade: leveled(subs[0]) || subs.length > 1 ? g[g.length >> 1] : 0 }) }; };
/* מדידה לא עוצרת משחק: היא כבויה בשרת ביתי ובהדגמה, ותקלה בה נבלעת */
const safely = f => { if (track !== Track.none) try { f(); } catch { } };
const watch = v => {
  if (v.role !== 'host' || v.remote || hub || !conn) return; if (v.phase === 'lobby') return track.drop();
  const now = { played: v.index + 1, players: v.players.filter(p => p.status === 'in').length }; if (v.phase === 'ended') { const l = (v.report || []).filter(r => scores(r) && r.of); return track.end({ ...now, pct: l.length ? 100 * l.reduce((n, r) => n + r.right, 0) / l.reduce((n, r) => n + r.of, 0) : null }); }
  if (!track.live && played) track.begin({ place: 'room', mode: v.settings.mode, ...tagOf(played) }); track.update(now);
};
const onView = v => {
  if (v.phase === 'out' || v.paused != null && view?.paused == null) stopWords();
  view = v; skew = v.now ? v.now - Date.now() : 0;
  if (!v.remote) { track.step(v.role === 'host' ? 'host-' + v.phase : 'player-' + v.phase); safely(() => watch(v)); }
  if (v.phase === 'out') { conn?.close(); conn = null; store.set('seat', null); screen = 'out'; view = null; return draw(); }
  const same = '|' + (v.q?.text || ''), s = v.role + (v.step || '') + same, fresh = s !== step, soft = fresh && ['write', 'active'].includes(v.phase) && step === v.role + 'ready' + v.index + same && screen === 'game'; /* הטקסט: מעבר נושא יכול לפתוח שאלה אחרת באותו מספר */ step = s; if (fresh) { order = []; typed = null; if (v.role === 'host' && !v.remote) beep(TUNE[v.phase] || []); if (!v.remote) { if (!soft) hush(); if (['ready', 'write', 'active'].includes(v.phase) && (v.role === 'player' ? aloud : opts.aloud && !hub)) say(v.q, v.me?.off, soft); else if ((v.role === 'host' || hub) && sound && v.phase === 'active' && voiced(v.q) && !(hub && hub.heard === v.index + same)) { if (hub) hub.heard = v.index + same; playWords(wordsOf(v.q, v.me?.off)); } } } // מול המחשב יש מסך אחד לשני הצדדים, ולכן משמיעים בכל צד, פעם אחת לשאלה
  if (v.role === 'host' && !v.remote) { const n = v.players.length, a = v.players.filter(p => p.answered).length; if (!fresh && (v.phase === 'lobby' ? n > crowd[0] : ['write', 'active'].includes(v.phase) && a > crowd[1])) beep([[v.phase === 'lobby' ? 620 : 700 + 25 * a, 0, .07]]); crowd = [n, a]; }
  const won = !fresh && v.phase === 'reveal' && v.me?.last?.ok && document.getElementById('say').textContent !== 'נכון!'; screen = 'game'; draw(soft ? 'soft' : fresh); if (fresh || won) moment(v);
  if (v.role === 'host' && !v.remote && v.holding && !swapOpen) act('hold', { on: false }); // המסך התרענן כשהבחירה הייתה פתוחה
};
const gone = () => { conn = null; view = null; store.set('seat', null); screen = 'gone'; draw(); };
const MODE = { classic: ['קלאסי', 'צוברים נקודות'], survive: ['הישרדות', '3 לבבות. טעות מורידה לב, ושתי נכונות ברצף מחזירות אותו'], together: ['מסע משותף', 'כולם יחד נגד החידון. אין מנצחים ומפסידים'], treasure: ['תיבות אוצר', 'מי שיודע בוחר תיבה. לפעמים יש בה מתנה למישהו אחר'], sure: ['כמה בטוחים?', 'מי שבטוח מרוויח יותר, אבל גם מסתכן'], bluff: ['ממציאים תשובה', 'כל אחד כותב תשובה מומצאת, ואז מחפשים את האמיתית. מי שמבלבל אחרים מרוויח'] };
const hearts = n => `<em class="hearts" role="img" aria-label="${n} לבבות">${'♥'.repeat(n)}<i>${'♥'.repeat(Math.max(0, 3 - n))}</i></em>`;
const SURE = ['מנחש', 'די בטוח', 'בטוח'], SURE2 = ['חצי ניקוד, בלי סיכון', 'ניקוד רגיל, סיכון קטן', 'פי 1.5, סיכון גדול'];
const prize = c => c.kind === 'double' ? 'כפול' : c.kind === 'gift' ? `מתנה ${c.n}` : `+${c.n}`;
const starRow = v => { const q = v.quest; return q.all > 40 ? `<div class="goal"><span>${q.stars} כוכבים מתוך ${q.all}. היעד: ${q.target}</span><div><i style="width:${100 * q.stars / q.all}%"></i></div></div>` : `<div class="stars" role="img" aria-label="${q.stars} כוכבים, היעד ${q.target}">${Array.from({ length: q.all }, (_, i) => `<b class="${i < q.stars ? 'on' : ''} ${i === q.target - 1 ? 'aim' : ''}">★</b>`).join('')}</div><p class="ask" style="font-size:22px">${q.stars >= q.target ? 'הגענו ליעד!' : `עוד ${q.target - q.stars === 1 ? 'כוכב אחד' : q.target - q.stars + ' כוכבים'} ליעד`}</p>`; };
const act = (a, d) => hub ? hub.act(side, a, d) : conn?.act(a, d);

/* ---------- חלקי מסך ---------- */
/* השעון. במסך הגדול טבעת עם מספר, ובטלפון פס. הצבע מתחלף בשליש האחרון ובחמש השניות האחרונות */
const mmss = n => n < 100 ? String(n) : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`, secsText = n => n < 60 ? n + ' שניות' : n === 60 ? 'דקה' : n === 120 ? 'שתי דקות' : n % 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} דקות` : n / 60 + ' דקות';
const ring = (paused, more = '') => `<div class="time big ${paused ? 'held' : ''}"><button class="small" data-do="pause" aria-pressed="${!!paused}">${paused ? 'ממשיכים' : 'עצירת השעון'}</button><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51" class="rail"/><circle cx="60" cy="60" r="51" class="left" pathLength="100" data-clock="ring"/></svg><b data-secs></b></div>${more || '<button class="small" data-do="plus">עוד 10 שניות</button>'}</div>`;
const noClock = '<p class="muted" style="text-align:center">בלי שעון. חושבים בנחת</p>', held = v => v.paused != null;
/* שורת העצירה תמיד במקום, גם ריקה. הוספה שלה לפני השאלה הייתה בונה את השאלה מחדש, והיא הבהבה */
const clock = v => v.settings.pace === 'open' && ['write', 'active'].includes(v.phase) ? noClock : v.role === 'host' && !v.remote ? ring(held(v)) : `<div class="time ${held(v) ? 'held' : ''}"><div class="clock"><i data-clock="bar"></i></div><b data-secs></b></div><p class="muted halt">${held(v) ? 'המארח עצר את השעון' : ''}</p>`;
/* לפני שהתשובות מופיעות: השעון שומר על המקום שלו בלי להיראות, ומתחת לשאלה מתמלא פס דק */
const unseen = html => html.replace('class="', 'style="visibility:hidden" class="'), intro = '<div class="intro" role="status" aria-label="התשובות תכף מופיעות"><i data-clock="fill"></i></div>';
/* קובעים זמן לשאלה: כפתורי קפיצה, או הקלדה של כל מספר בין 5 ל-600 */
const STOPS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 120, 150, 180, 240, 300, 420, 600], fixSecs = n => Math.min(MAX_SECS, Math.max(5, Math.round(+n) || 20)), jump = (n, by) => by > 0 ? STOPS.find(x => x > n) ?? MAX_SECS : STOPS.filter(x => x < n).pop() ?? 5;
const stepper = (i, n, where) => `<div class="steps"><button type="button" data-do="jump" data-w="${where}" data-i="${i}" data-by="-1" aria-label="פחות זמן לשאלה ${i + 1}" ${n <= 5 ? 'disabled' : ''}>−</button><input id="t${where}${i}" type="number" inputmode="numeric" min="5" max="${MAX_SECS}" aria-label="שניות לשאלה ${i + 1}" data-secsof="${where}" data-i="${i}" value="${n}"><button type="button" data-do="jump" data-w="${where}" data-i="${i}" data-by="1" aria-label="עוד זמן לשאלה ${i + 1}" ${n >= MAX_SECS ? 'disabled' : ''}>+</button></div>`;
const secsOf = w => w === 'ed' ? draft.questions : picked().questions;
/* הזמנים נשמרים אחרי רגע. לכל חידון שמירה משלו, ומחיקה או יציאה לא משאירות שמירה תלויה */
let sending; const waiting = new Map(), flushTimes = id => { const w = waiting.get(id); if (!w) return; clearTimeout(w.t); waiting.delete(id); return sending = saveQuiz(w.q).catch(e => toast(e.message)); };
const keepTimes = () => { const q = picked(); clearTimeout(waiting.get(q.id)?.t); waiting.set(q.id, { q, t: setTimeout(() => flushTimes(q.id), 700) }); };
addEventListener('pagehide', () => { for (const id of [...waiting.keys()]) flushTimes(id); });
/* שינוי בלשונית אחרת מופיע מיד, כדי שלא ילחצו על רשימה ישנה */
addEventListener('storage', e => { if (LOCAL() && e.key === 'mi:quizzes') { reread(); if (screen === 'setup') draw(); } if (cloud && e.key === 'mi:cloud') { const had = !!draft; if (seatMoved()) { if (inAs) loadCloud(); if (had && !draft && screen === 'edit') { go('setup'); toast('החשבון הוחלף בלשונית אחרת, ולכן העריכה נסגרה'); } else if (['setup', 'account'].includes(screen)) draw(); } } }); // כניסה או יציאה בלשונית אחרת
/* ב״מה שונה״ האיורים הם עיקר השאלה: מפרידים אותם מהכיתוב, גם אם זו סדרת צורות. */
const visual = q => q.type === 'choice' && q.options?.length === 4 && q.options.every(o => /^[^\p{L}\p{N}\s]+(?:\s|$)/u.test(o));
const visualAnswer = (q, o) => {
  if (!visual(q)) return esc(o);
  const [glyph, ...rest] = o.split(/\s+/u), label = rest.join(' '), count = Intl.Segmenter ? [...new Intl.Segmenter('he', { granularity: 'grapheme' }).segment(glyph)].length : [...glyph].length;
  return `<span class="odd-art${count > 1 ? ' sequence' : ''}" dir="ltr" aria-hidden="true">${esc(glyph)}</span>${label ? `<span class="odd-label" aria-hidden="true">${esc(label)}</span>` : ''}<span class="sr">${esc(o)}</span>`;
};
/* אנגלית ועברית באותה שאלה: משפט אנגלי שלם נכתב משמאל לימין, עם הקו והפיסוק שלו, והשאלה כולה מימין לשמאל */
const mixed = t => /[א-ת]/.test(t) && /[A-Za-z]/.test(t), ltr = s => `<bdi dir="ltr">${esc(s)}</bdi>`;
const askText = t => !mixed(t) ? esc(t) : t.split('\n').map(line => {
  let m = /^(.*[א-ת][:?!.]\s)([^א-ת]*[A-Za-z][^א-ת]*)$/.exec(line); if (m) return esc(m[1]) + ltr(m[2]);
  m = /^([^א-ת]*[A-Za-z][^א-ת]*[^א-ת\s])(\s+[א-ת].*)?$/.exec(line); return m ? ltr(m[1]) + esc(m[2] || '') : esc(line);
}).join('\n');
const head = q => (q.points === 2 ? '<p class="dbl">ניקוד כפול</p>' : '') + (q.image && !(q.type === 'pin' && view && ['active', 'reveal'].includes(view.phase)) ? `<img class="pic" src="${esc(pic(q.image))}" alt="">` : '') + (q.emoji ? `<div class="emo">${esc(q.emoji)}</div>` : '') + `<p class="ask" dir="${mixed(q.text) ? 'rtl' : 'auto'}">${askText(q.type === 'tf' ? q.text.replace(/ (?=התשובה: )/, '\n') : visual(q) ? q.text.replace(/(?:\s+[^\p{L}\p{N}\s]+){4}$/u, '') : q.text)}</p>`;
const goalBar = (g, label = 'תשובות נכונות של כולנו יחד') => g.now === null ? '' : `<div class="goal"><span>${label}: ${g.now}%</span><div><i style="width:${g.now}%"></i></div></div>`;
/* בנכון או לא נכון התשובה האמיתית כתובה בתחילת ההסבר (ראו styled), והיא מוצגת בשורה גדולה משלה */
const TRUE = /^(התשובה הנכונה:) (.+?)\.(?: ([^]*))?$/;
const about = q => { const [, label, fact, rest] = q.type === 'tf' && TRUE.exec(q.explain) || []; return q.explain ? `<div class="note">${fact ? `<p class="fact">${label} <b><bdi>${esc(fact)}</bdi></b></p>${esc(rest || '')}` : esc(q.explain)}${q.source ? `<small>${esc(q.source)}</small>` : ''}</div>` : ''; };
const count = v => (v.second ? 'סיבוב שני, ' : '') + `שאלה ${v.number} מתוך ${v.total}`;
const TYPE = { choice: 'בחירה', tf: 'נכון או לא נכון', multi: 'כמה תשובות נכונות', order: 'סידור לפי סדר', typed: 'כתיבת תשובה', number: 'ניחוש מספר', poll: 'סקר או דיון', open: 'שאלה פתוחה', pin: 'סימון על תמונה' };
const KIND = { choice: 'עד 4 תשובות, ואחת נכונה', tf: 'משפט אחד, ושתי אפשרויות', multi: 'מסמנים את כל הנכונות', order: 'מסדרים פריטים לפי הסדר', typed: 'כותבים את התשובה בטלפון', number: 'הכי קרוב מקבל נקודות', poll: 'שואלים לדעה, בלי ניקוד', open: 'כולם כותבים תשובה, ואז מצביעים לאהובה', pin: 'נוגעים במקום הנכון בתמונה' };
const free = q => ['poll', 'open', 'vote'].includes(q.type);
/* תמונה שמסמנים עליה. המיקום נשמר כחלק מהרוחב ומהגובה, ולכן הוא זהה בכל גודל מסך */
const pinpic = (q, { tap, at, spot, pins = [] }) => `<${tap ? 'button type="button"' : 'div'} class="pinpic" ${tap ? `data-do="${tap}" aria-label="התמונה. געו במקום, או הזיזו את הסימון עם החצים"` : ''}><img src="${esc(pic(q.image))}" alt="" draggable="false">${spot ? `<i class="spot" style="left:${100 * spot.x}%;top:${100 * spot.y}%;width:${200 * spot.r}%"></i>` : ''}${pins.slice(0, 60).map(p => `<span class="dot" style="left:${100 * p.x}%;top:${100 * p.y}%">${fruit(p.fruit)}</span>`).join('')}${at ? `<i class="aim" style="left:${100 * at.x}%;top:${100 * at.y}%"></i>` : ''}</${tap ? 'button' : 'div'}>`;
const aimAt = (e, b, old) => { if (e.key || e.detail === 0) { const p = old || { x: .5, y: .5 }, d = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.03], ArrowDown: [0, .03] }[e.key] || [0, 0], c = n => Math.min(1, Math.max(0, n)); return { x: c(p.x + d[0]), y: c(p.y + d[1]) }; } const r = b.querySelector('img').getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
const num = n => Number(n).toLocaleString('he-IL', { maximumFractionDigits: 6 }), writes = q => q.type === 'typed' || q.type === 'number', isRight = (q, i) => Array.isArray(q.correct) ? q.correct.includes(i) : q.correct === i;
/* התשובה הנכונה כטקסט, אחרי החשיפה */
const truth = q => free(q) || q.type === 'pin' ? '' : q.type === 'order' ? q.solution.join(', ') : q.type === 'typed' ? q.solution[0] : q.type === 'number' ? num(q.correct) : q.type === 'multi' ? q.correct.map(i => q.options[i]).join(', ') : q.options[q.correct];
const teamRank = v => `<div class="rank teams">${v.teams.map(t => `<div class="t${t.i}"><b class="num">${t.place}</b><span>${esc(t.name)}<small>${t.n === 1 ? 'משתתף אחד' : t.n + ' משתתפים'}</small></span><span>${t.score}</span></div>`).join('')}</div>`;
const emotes = v => v.settings.emotes && v.me.status === 'in' ? `<div class="emotes" role="group" aria-label="תגובה למסך הגדול">${EMOTES.map((e, i) => `<button data-do="emote" data-i="${i}" aria-label="${['כל הכבוד', 'מצחיק', 'וואו', 'אהבתי'][i]}">${e}</button>`).join('')}</div>` : '';

const qlist = q => `<p>${q.options.map((o, i) => i === q.correct ? `<b>✓ <bdi>${esc(o)}</bdi></b>` : `<bdi>${esc(o)}</bdi>`).join(' · ')}</p>${q.explain || q.source ? `<small>${esc([q.explain, q.source].filter(Boolean).join(' '))}</small>` : ''}`;
/* מצב החשבון, מעל רשימת החידונים */
const cloudRow = () => !cloud ? '' : !cloud.me ? '<div class="note row"><span class="grow">כרגע החידונים נשמרים רק בדפדפן הזה. עם חשבון הם מחכים לכם בכל מכשיר.</span><button class="go" data-do="account">כניסה לחשבון</button></div>'
  : `<div class="row acct"><span class="grow">${cloudState === 'busy' || !cloudState ? 'טוענים את החידונים...' : cloudState === 'ok' ? 'נשמרים בחשבון' : esc(cloudState)} <bdi>${esc(cloud.me.email)}</bdi></span>${['ok', 'busy', ''].includes(cloudState) ? '' : '<button class="small" data-do="reload">ניסיון נוסף</button>'}<button class="small link" data-do="account">החשבון שלי</button></div>${cloudState === 'ok' && left ? `<div class="note row"><span class="grow">${left === 1 ? 'חידון אחד נמצא' : left + ' חידונים נמצאים'} עדיין רק בדפדפן הזה.</span><button data-do="moveIn" ${moving ? 'disabled' : ''}>${moving ? 'מעבירים...' : 'העברה לחשבון'}</button></div>` : ''}`;
let joining = false, mail = ''; // פתיחת חשבון או כניסה, והאימייל שהוקלד
/* מסך העזרה: הסרטון המלא לפי שלבים. הזמנים בשניות, לפי docs/quizzo-guide.mp4. הסרטון נטען רק אחרי לחיצה */
const STEPS = [[16, 'מה צריך', 'מסך גדול אחד, מחשב או טלוויזיה שמחוברת אליו, טלפון לכל משתתף וחיבור לאינטרנט. אין מה להתקין.'], [29, 'נכנסים לאתר', 'במסך הגדול לוחצים "פתיחת משחק". המארח לא צריך קוד.'], [43, 'נושא מוכן', 'יש שמונה נושאים, ויותר מ־2,500 שאלות. בוחרים נושא, רמה, כמה שאלות וסגנון, ולוחצים "הכנת החידון".'], [61, 'חידון משלכם', 'כותבים שאלות ותשובות, ומוסיפים תמונה, זמן והסבר. יש תשעה סוגי שאלות.'], [84, 'חשבון, למי שרוצה', 'עם חשבון החידונים שלכם מחכים בכל מכשיר. אפשר לשחק גם בלי.'], [95, 'בוחרים איך משחקים', 'כמה זמן לשאלה, האם המהירות נחשבת, ואם משחקים לבד או בקבוצות.'], [107, 'מצבי משחק', 'קלאסי, הישרדות, מסע משותף, תיבות אוצר, כמה בטוחים וממציאים תשובה.'], [130, 'פותחים חדר', 'על המסך מופיעים קוד לסריקה וקוד בן שש ספרות. אפשר לתת לחדר שם ולשלוח הזמנה ב־WhatsApp. משאירים את המסך פתוח עד הסוף.'], [147, 'מצטרפים מהטלפון', 'סורקים או מקלידים את הקוד, ובוחרים דמות וכינוי.'], [160, 'מאשרים ומתחילים', 'המארח מאשר את מי שנכנס, ולוחץ "מתחילים".'], [170, 'עונים', 'קודם מופיעה השאלה, ואחריה התשובות והשעון. אפשר לשנות תשובה עד שהשאלה נסגרת.'], [189, 'רואים מי ידע', 'התשובה הנכונה, הסבר קצר והניקוד. המארח לוחץ "הבא".'], [203, 'שולטים בקצב', 'עוצרים את השעון, מוסיפים 10 שניות, מחליפים נושא, או הופכים טלפון לשלט.'], [216, 'פודיום ודוח', 'בסוף רואים מי ניצח ומה היה קשה, ואפשר לשחק שוב עם אותם משתתפים.'], [228, 'בלי טלפונים', 'בלוח הנושאים משחקים בקבוצות מול מסך אחד.'], [238, 'אתגר בקישור', 'שולחים למשפחה הרחוקה, וכל אחד משחק מתי שנוח לו.'], [247, 'מספרים לחברים', 'במסך הבית לוחצים "שתפו חברים", ושולחים את המשחק ב־WhatsApp, ב־Telegram או באימייל.']];
const film = () => HOME() + 'guide.mp4', stamp = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, how = () => '<button type="button" class="link how" data-do="guide">סרטון הסבר ומדריך</button>';
const SHARE_URL = 'https://www.quizzo.co.il/';
const SHARE_TEXT = 'בואו לשחק יחד ב־Quizzo! חידון חי בעברית שפותחים בדפדפן, בלי התקנה ובלי הרשמה למשתתפים.';
const shareData = { title: 'Quizzo — חידון חי בעברית', text: SHARE_TEXT, url: SHARE_URL };
let shareOpen = false, shareCopied = false;
const canNativeShare = () => { try { return typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(shareData)); } catch { return false; } };
const shareButton = '<button type="button" class="share-trigger" data-do="shareOn" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m0 0L7 8m5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg><span>שתפו חברים</span></button>';
const shareIcon = kind => {
  const paths = {
    whatsapp: '<path d="M12 3a9 9 0 0 0-7.7 13.7L3 21l4.5-1.2A9 9 0 1 0 12 3Z"/><path d="M9 8.5c.5 2.5 2 4 4.5 5l1.5-1.4 2 1.1c-.4 1.3-1.4 2-2.7 1.8-3.7-.7-5.6-2.6-6.3-6.3-.2-1.3.5-2.3 1.8-2.7l1.1 2-1.4 1.5Z"/>',
    telegram: '<path d="m3 11 17-7-3 16-5-4-3 3-1-5-5-3Z"/><path d="m8 14 12-10-8 12"/>',
    facebook: '<path d="M14 21v-8h3l.5-3H14V8c0-1 .3-1.5 1.6-1.5H18V3h-3c-3.4 0-5 1.7-5 5v2H7v3h3v8"/>',
    x: '<path d="M4 4h4l12 16h-4L4 4Z"/><path d="M20 4 4 20"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>'
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[kind]}</svg>`;
};
const shareTargets = () => {
  const message = encodeURIComponent(SHARE_TEXT + '\n' + SHARE_URL), url = encodeURIComponent(SHARE_URL), text = encodeURIComponent(SHARE_TEXT);
  return [['WhatsApp', 'whatsapp', `https://wa.me/?text=${message}`], ['Telegram', 'telegram', `https://t.me/share/url?url=${url}&text=${text}`], ['Facebook', 'facebook', `https://www.facebook.com/sharer/sharer.php?u=${url}`], ['X', 'x', `https://x.com/intent/tweet?text=${text}&url=${url}`], ['אימייל', 'email', `mailto:?subject=${encodeURIComponent(shareData.title)}&body=${message}`]];
};
// הזמנה לחדר הפתוח: אותו קישור שב-QR. בלי שיתוף מובנה בדפדפן, פותחים WhatsApp
const invite = v => { const url = meta.join + '/#' + v.pin, text = `${v.label ? `מזמינים אתכם לחדר "${v.label}" ב־Quizzo!` : 'בואו לשחק איתי ב־Quizzo!'} נכנסים בקישור, או עם הקוד ${v.pin}`; return { title: 'הזמנה למשחק Quizzo', text, url }; };
/* שם לחדר. לא שלב חובה: החדר כבר פתוח, והשם ניתן בלחיצה אחת. ההצעות: שמות קודמים מהמכשיר הזה, ואז לפי הקהל והיום */
let naming = null, roomDraft = '';
const roomIdeas = () => {
  const d = new Date(), day = d.getDay(), group = { kids: 'חידון לקטנים', tweens: 'החידון של הכיתה', teens: 'החידון של החבר\'ה', adults: 'ערב חידון עם חברים' }[opts.who] || 'החידון המשפחתי';
  return [...new Set([...store.get('roomNames', []).slice(0, 2), group, day === 6 ? d.getHours() >= 17 ? 'חידון מוצאי שבת' : 'חידון שבת' : 'חידון יום ' + ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'][day], 'אלופי הידע'])].slice(0, 3);
};
const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4"/></svg>';
const roomName = v => `<form class="room" data-form="room">${naming ? `<label for="rn">שם החדר</label><div class="room-edit"><input id="rn" maxlength="${Engine.ROOM_NAME}" autocomplete="off" enterkeyhint="done" placeholder="משפחת כהן" value="${esc(roomDraft)}" aria-describedby="rn-hint"><button class="go">שמירה</button><button type="button" class="room-x" data-do="roomOff" aria-label="ביטול"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18"/></svg></button></div><div class="room-ideas" role="group" aria-label="הצעות לשם">${roomIdeas().map(n => `<button type="button" data-do="roomIdea" data-v="${esc(n)}"><bdi>${esc(n)}</bdi></button>`).join('')}</div><small id="rn-hint">המשתתפים יראו את השם בכניסה ובהזמנה.</small>`
  : v.label ? `<h2 class="room-title"><bdi>${esc(v.label)}</bdi></h2><button type="button" class="room-pen" data-do="roomOn" aria-label="עריכת שם החדר" title="עריכת שם החדר">${PEN}</button>`
  : `<button type="button" class="room-add" data-do="roomOn">${PEN}תנו שם לחדר</button>`}</form>`;
/* השם נשאר למעלה לאורך המשחק: שלט קטן שתלוי מהסרגל במסך הגדול, ושורה שנייה ליד הדמות בטלפון */
const roomSign = v => v.label && v.phase !== 'lobby' ? `<p class="room-sign" title="שם החדר"><bdi>${esc(v.label)}</bdi></p>` : '';
const roomLine = v => v.label ? `<small class="room-line"><bdi>${esc(v.label)}</bdi></small>` : '';
const roomTag = n => n ? `<p class="room-tag"><span>החדר</span> <bdi>${esc(n)}</bdi></p>` : '';
function roomSave(name = roomDraft) {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean !== (view.label || '')) { act('name', { name: clean }); if (clean) store.set('roomNames', [clean, ...store.get('roomNames', []).filter(n => n !== clean)].slice(0, 5)); }
  DO.roomOff();
}
const inviteRow = v => `<div class="invite">${canNativeShare() ? '<button type="button" data-do="invite">שליחת הזמנה</button>' : `<a href="https://wa.me/?text=${encodeURIComponent(invite(v).text + '\n' + invite(v).url)}" target="_blank" rel="noopener noreferrer">הזמנה ב-WhatsApp</a>`}<button type="button" class="line" data-do="inviteCopy">העתקת קישור</button></div>`;
const shareBox = () => !shareOpen ? '' : `<div class="share-backdrop"><section class="share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-title" aria-describedby="share-desc"><div class="share-head"><div class="share-preview"><img src="logo.jpeg" alt="" width="64" height="48"><div><h2 id="share-title">שתפו את Quizzo</h2><p id="share-desc">זה הקישור לאתר.<br>לחדר פתוח מזמינים ממסך החדר.</p></div></div><button type="button" class="share-close" data-do="shareOff" aria-label="סגירת חלון השיתוף"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18"/></svg></button></div>${canNativeShare() ? '<button type="button" class="share-native" data-do="shareNative"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m0 0L7 8m5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>שיתוף דרך המכשיר</button>' : ''}<div class="share-targets">${shareTargets().map(([name, kind, href]) => `<a class="share-target" href="${esc(href)}" ${kind === 'email' ? '' : 'target="_blank" rel="noopener noreferrer"'}><span class="share-icon ${kind}" aria-hidden="true">${shareIcon(kind)}</span><span dir="auto">${name}</span></a>`).join('')}</div><div class="share-link"><bdi>${SHARE_URL.replace(/^https:\/\/(www\.)?|\/$/g, '')}</bdi><button type="button" class="share-copy${shareCopied ? ' copied' : ''}" data-do="shareCopy"><svg viewBox="0 0 24 24" aria-hidden="true">${shareCopied ? '<path d="m5 12 5 5L20 7"/>' : '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>'}</svg>${shareCopied ? 'הקישור הועתק' : 'העתקת קישור'}</button></div></section></div>`;
const reel = (t, inside, cls, name) => P2P ? `<button type="button" class="${cls}" data-do="film" data-t="${t}" aria-label="${name}">${inside}</button>` : `<a class="${cls}" href="${esc(film())}#t=${t}" target="_blank" rel="noopener" aria-label="${name}">${inside}</a>`;
const big = o => o.length > 26 || /\S{11}/.test(o) ? ' long' : ''; // תשובה נכונה ארוכה, או מילה ארוכה, נחשפת בגופן קטן יותר, כדי שהמסך לא יגלוש
const foot = () => `<p class="foot" lang="en" dir="ltr"><span>© ${Math.max(2026, new Date().getFullYear())} Guy Bitan. All rights reserved.</span>${cloud && P2P ? ' <button type="button" class="link" data-do="privacy">Privacy</button>' : ''}</p>`;
const brand = '<h1 class="sr">Quizzo</h1><img class="brand-logo" src="logo.jpeg" alt="Quizzo — קוויזו">';
const S = {
  account: () => { const m = cloud.me, back = `<button type="button" class="link" data-do="${draft ? 'back' : 'setup'}">חזרה</button>`; return m ? `<div class="home"><div class="in"><h1 class="sub">החשבון שלי</h1><p><bdi>${esc(m.email)}</bdi></p><p class="muted">בחשבון נשמרים האימייל והחידונים שבניתם. שמות המשתתפים, התשובות והניקוד לא נשמרים בו.</p><button class="go" data-do="signOut">יציאה מהחשבון</button><button data-do="deleteMe">מחיקת החשבון וכל החידונים</button>${back}</div></div>`
    : `<div class="home"><form class="in" data-form="account"><h1 class="sub">${joining ? 'חשבון חדש' : 'כניסה לחשבון'}</h1><p>החשבון למארחים בלבד. המשתתפים נכנסים עם קוד, בלי הרשמה.</p><label for="em">אימייל</label><input id="em" type="email" dir="ltr" autocomplete="username" maxlength="200" value="${esc(mail)}" required><label for="ps">סיסמה${joining ? ', 8 תווים לפחות' : ''}</label><input id="ps" type="password" dir="ltr" autocomplete="${joining ? 'new-password' : 'current-password'}" ${joining ? 'minlength="8"' : ''} maxlength="72" required><button class="go">${joining ? 'פתיחת חשבון' : 'כניסה'}</button><button type="button" data-do="joining">${joining ? 'כבר יש לי חשבון' : 'אין לי חשבון עדיין'}</button>${joining ? '<p class="muted">שמרו את הסיסמה במקום בטוח. בשלב הזה אי אפשר לשחזר אותה לבד.</p>' : ''}${back}</form></div>`; },
  home: () => P2P ? `<div class="home rays"><div class="in entry">${brand}<div class="panel"><div class="host-start"><button type="button" class="go" data-do="setup" aria-describedby="host-hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span><b>פתיחת משחק</b><small>למארחים, ללא צורך בקוד</small></span></button><p id="host-hint">פותחים חדר ומקבלים קוד לשלוח למשתתפים</p></div><p class="or" aria-hidden="true"><span>או</span></p><form class="join-card" data-form="pin" novalidate><label for="pin">קיבלתם קוד? הצטרפו למשחק</label><div class="join-row"><input id="pin" class="pin" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="קוד בן 6 ספרות" value="${esc(joinPin)}" aria-required="true"><button>הצטרפות</button></div></form></div><div class="home-actions">${shareButton}${how()}</div>${foot()}</div><div class="stall">${[0, 1, 4, 3, 2].map((f, i) => fruit(f, i === 2 ? 'wow' : 'happy')).join('')}</div></div>` : DEMO ? `<div class="home rays"><div class="in">${brand}<p>חידון חי לבית ולמשפחה. בהדגמה משחקים איתכם שישה משתתפים ממוחשבים.</p>
      <button class="go" data-do="setup">פתיחת משחק</button><button data-do="create">בניית חידון משלכם</button><div class="home-actions">${shareButton}${how()}</div>${foot()}</div><div class="stall">${[0, 1, 4, 3, 2].map((f, i) => fruit(f, i === 2 ? 'wow' : 'happy')).join('')}</div></div>`
    : `<div class="home rays"><form class="in" data-form="pin">${brand}<label for="pin">הקוד שעל המסך</label><input id="pin" class="pin" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="קוד בן 6 ספרות" value="${esc(joinPin)}" required><button class="go">הצטרפות</button><div class="row" style="justify-content:center"><button type="button" class="link" data-do="setup">אני המארח</button></div><div class="home-actions">${shareButton}${how()}</div>${foot()}</form><div class="stall">${[0, 1, 4, 3, 2].map((f, i) => fruit(f, i === 2 ? 'wow' : 'happy')).join('')}</div></div>`,
  nick: () => `<form class="phone nick" data-form="join">${roomTag(hub ? '' : clean(meta.label ?? '', 'label'))}<h1 class="nick-title">מי אתם היום?</h1>
      <div class="avatar">${fruit(avatar(), 'wow')}<button type="button" class="small" data-do="dice">הפתיעו אותי</button></div>
      <div class="tabs" role="group" aria-label="עיצוב הדמות">${[['f', 'דמות'], ['c', 'צבע'], ['a', 'תוספת']].map(([k, n]) => `<button type="button" data-do="lookTab" data-v="${k}" aria-pressed="${lookTab === k}">${n}</button>`).join('')}</div>
      <div class="pick">${(lookTab === 'f' ? FRUITS : lookTab === 'c' ? ['טבעי', 'אדום', 'כתום', 'צהוב', 'ירוק', 'תכלת', 'סגול', 'ורוד'] : extras).map((n, i) => `<button type="button" data-do="look" data-i="${i}" aria-pressed="${look[lookTab] === i}" aria-label="${n}">${fruit(avatar({ ...look, [lookTab]: i }))}</button>`).join('')}</div>
      ${meta.names === 'free' ? `<label for="nm">השם שלכם</label><input id="nm" maxlength="14" autocomplete="off" value="${esc(nick.name)}" required>` : `<div class="chips">${TRAITS.map((t, i) => `<button type="button" data-do="trait" data-i="${i}" aria-pressed="${nick.trait === i}" ${meta.taken?.includes(FRUITS[look.f] + ' ' + t) ? 'disabled' : ''}>${t}</button>`).join('')}</div><p class="big nick-name">${FRUITS[look.f]} ${TRAITS[nick.trait]}</p>`}
      <div class="nick-action"><button class="go">זה אני, נכנסים</button></div></form>`,
  /* תרגול לבד: אין אליו כפתור, לפי בקשה. המסך נשאר ונבדק, למקרה שנרצה להחזיר */
  train: () => `<div class="setup"><div class="row"><h1 class="grow">תרגול לבד</h1><button class="link" data-do="home">חזרה</button></div>
      <section class="opt"><h2>נושאים</h2><div class="chips" style="justify-content:start">${Object.entries(SUBJ).map(([k, n]) => `<button data-do="subj" data-v="${k}" aria-pressed="${pickq.subjects.includes(k)}">${n}</button>`).join('')}</div>${topicPick()}</section>
      ${levelPick()}
      <button class="go" data-do="drill">מתחילים</button><p class="muted">בלי שעון ובלי ניקוד לאחרים. שאלה שפספסתם חוזרת בסוף, עד שיודעים.</p></div>`,
  drill: () => {
    const d = drill, q = d.list[0]; if (!q) return `<div class="phone"><div class="mid">${fruit(d.first === d.total ? 0 : 5, 'wow')}<h1>${d.first === d.total ? 'מושלם!' : 'סיימתם!'}</h1><p class="ask">${d.first} מתוך ${d.total} בניסיון הראשון</p>${d.first < d.total ? '<p>ואת כל השאר למדתם בדרך.</p>' : ''}<button class="go" data-do="drill">עוד סיבוב</button><button data-do="train">${hasLevel() ? 'רמה או נושא אחר' : 'סדרה או נושא אחר'}</button><button class="link" data-do="home">למסך הראשי</button></div></div>`;
    const done = d.pick != null;
    return `<div class="phone"><header class="top"><span class="grow">${SUBJ[q.subject]}${q.again ? ', ניסיון נוסף' : ''}</span><span>נשארו ${d.list.length}</span><button class="small link" data-do="home">יציאה</button></header><div class="clock"><i style="width:${100 * d.known / d.total}%"></i></div>${head(q)}
      <div class="tiles ${visual(q) ? 'visual-odd' : ''}">${q.options.map((o, i) => `<button class="tile t${i} ${done ? i === q.correct ? 'on' : 'dim' : ''}" data-do="try" data-i="${i}" ${done ? 'disabled style="opacity:1"' : ''}>${mark(i)}<span dir="auto">${visualAnswer(q, o)}</span></button>`).join('')}</div>
      ${done ? `<p class="ask">${d.pick === q.correct ? 'נכון!' : `התשובה היא <bdi>${esc(q.options[q.correct])}</bdi>`}</p>${about(q)}<button class="go" data-do="more">הלאה</button>` : `<div class="row" style="justify-content:center">${hearRow(q)}${speakRow()}</div>`}</div>`; },
  login: () => `<div class="home"><form class="in" data-form="login"><h1 class="sub">כניסת מארח</h1><label for="pw">סיסמת המארח</label><input id="pw" type="password" autocomplete="current-password" required><p class="muted">הסיסמה מופיעה בחלון שבו הופעל השרת.</p><button class="go">כניסה</button><button type="button" class="link" data-do="home">חזרה</button></form><div class="stall">${[5, 6, 7].map(f => fruit(f)).join('')}</div></div>`,
  setup: () => { const list = all(), sel = picked(); return `<div class="setup"><div class="row"><h1 class="grow">פתיחת משחק</h1><button class="link" data-do="home">חזרה</button></div>
      ${myDraft() ? '<div class="note row"><span class="grow">יש חידון שלא נשמר. הטקסט שמור, ואת התמונות צריך להעלות שוב.</span><button class="go" data-do="resume">המשך עריכה</button><button data-do="forget">מחיקת הטיוטה</button></div>' : ''}
      ${kept2 ? `<div class="note row"><span class="grow">המשחק על המסך הזה, "${esc(kept2.quiz.title)}", נעצר באמצע.</span><button class="go" data-do="couchBack">המשך</button><button data-do="couchDrop">מחיקה</button></div>` : ''}
      ${live.length ? `<section class="note opt"><h2>משחקים פתוחים</h2>${live.map(r => `<div class="row live"><span class="grow"><b>${esc(r.label || r.title)}</b><small>קוד <bdi>${r.pin}</bdi>, ${r.phase === 'ended' ? 'הסתיים' : r.players + ' במשחק'}</small></span><button class="go" data-do="rejoin" data-pin="${r.pin}" data-pad="1">שלט בטלפון</button><button data-do="rejoin" data-pin="${r.pin}">מסך גדול</button></div>`).join('')}</section>` : ''}
      <section class="opt"><div class="duo"><button class="go build" data-do="create"><span>בניית חידון משלי<small>אתם כותבים את השאלות ובוחרים את הסגנון</small></span>${fruit(4, 'wow')}</button><button class="go build boardgo" data-do="topics"><span>לוח נושאים לקבוצות<small>מסך אחד, בלי טלפונים. בוחרים נושא וניקוד, ומנצחים את הקבוצה השנייה</small></span>${fruit(3, 'wow')}</button></div><p>או נושא מוכן:</p><div class="seg subs">${[['parasha', 4], ['math', 2], ['geometry', 10], ['english', 5], ['science', 15], ['geography', 13], ['media', 14], ['odd', 9]].map(([k, f]) => `<button data-do="subject" data-v="${k}">${fruit(f)}<b>${SUBJ[k]}</b></button>`).join('')}</div></section>
      <section class="quizzes"><h2>החידונים שלי</h2>${cloudRow()}${list.length || cloud?.me && cloudState !== 'ok' ? '' : '<p>כאן יופיעו החידונים שתבנו.</p>'}${list.map((q, i) => `<div class="quiz ${q === sel ? 'on' : ''}"><button data-do="choose" data-id="${esc(q.id)}" aria-pressed="${q === sel}">${fruit([...q.title].reduce((n, c) => n + c.charCodeAt(0), 0) % 8)}<span>${esc(q.title)}<small>${nq(q.questions.length)}</small></span></button><button class="small" data-do="edit" data-id="${esc(q.id)}">עריכה</button><button class="small" data-do="drop" data-id="${esc(q.id)}">מחיקה</button></div>`).join('')}<div class="row"><button data-do="paste">ייבוא חידון או טבלה</button>${list.length ? '<button data-do="backup">גיבוי כל החידונים לקובץ</button>' : ''}<button data-do="restore">שחזור מגיבוי</button><input type="file" accept=".json,application/json" data-restore hidden></div></section>
      ${list.length ? `<section class="opt"><h2>איפה משחקים?</h2><div class="kinds where">${Object.entries(WHERE).map(([k, [a, b]]) => `<button data-do="where" data-v="${k}" aria-pressed="${opts.where === k}"><b>${a}</b><small>${b}</small></button>`).join('')}</div></section>
      ${track.step && cloud && P2P ? `<section class="opt"><h2>מי משחק?</h2><div class="chips" style="justify-content:start">${Object.entries(WHO).map(([k, n]) => `<button data-do="who" data-v="${k}" aria-pressed="${opts.who === k}">${n}</button>`).join('')}</div><small>לא חובה. עוזר לנו לדעת לאילו גילים להוסיף שאלות. לא משנה את המשחק.</small></section>` : ''}
      <section class="opt">${timeSection(sel)}</section>
      <section class="opt">${opts.where === 'dare' ? '<p>מי שמקבל את הקישור משחק לבד, מתי שנוח לו. בסוף הוא רואה איפה הוא עומד מול מי ששיחק לפניו, ויכול להעביר את האתגר הלאה.</p><p class="note">התוצאות עוברות בתוך הקישור ולא נשמרות בשום שרת. שאלות עם תמונה ושאלות פתוחות לא נכנסות לאתגר.</p>' : opts.where === 'couch' ? `<h3>כמה קבוצות?</h3>${teamPick()}<small>כל קבוצה בתורה בוחרת מספר ועונה. בשאלת בחירה, מי שטועה מעביר את ההזדמנות לקבוצה הבאה, בחצי ניקוד.</small>` : `
      <h2>איך משחקים?</h2>${opts.mode === 'bluff' && !sel?.questions.some(q => ['choice', 'typed'].includes(q.type)) ? '<small>במצב "ממציאים תשובה" צריך שאלות בחירה או כתיבה. בחידון הזה אין כאלה.</small>' : ''}<div class="kinds">${Object.entries(MODE).map(([k, [a, b]]) => `<button data-do="mode" data-v="${k}" aria-pressed="${opts.mode === k}"><b>${a}</b><small>${b}</small></button>`).join('')}</div>
            ${opts.pace !== 'open' && opts.mode === 'together' ? '<small>במסע משותף המהירות לא נחשבת.</small>' : opts.pace === 'open' ? '<small>אתם סוגרים כל שאלה כשכולם מוכנים, ולכן המהירות לא נחשבת.</small>' : `<h3>המהירות נחשבת?</h3><div class="seg two-seg">${[['fast', 'כן', 'מי שעונה מיד מקבל ניקוד מלא, וברגע האחרון חצי'], ['calm', 'לא', 'כל תשובה נכונה שווה אותו ניקוד']].map(([k, a, b]) => `<button data-do="pace" data-v="${k}" aria-pressed="${opts.pace === k}">${a}<small>${b}</small></button>`).join('')}</div>`}
      ${['survive', 'together', 'bluff'].includes(opts.mode) ? '' : `<h3>קבוצות</h3><div class="chips" style="justify-content:start">${[[0, 'כל אחד לעצמו'], [2, 'שתי קבוצות'], [3, '3 קבוצות'], [4, '4 קבוצות']].map(([n, t]) => `<button data-do="teams" data-v="${n}" aria-pressed="${opts.teams === n}">${t}</button>`).join('')}</div>${opts.teams ? '<small>החלוקה אוטומטית ושווה, ואפשר להזיז משתתפים לפני שמתחילים. הניקוד של קבוצה הוא הממוצע שלה.</small>' : ''}`}
      <h3>צבעים</h3><div class="chips themes" style="justify-content:start">${[['sun', 'שמש'], ['sea', 'ים'], ['mint', 'מנטה'], ['rose', 'ורד']].map(([k, n]) => `<button data-do="theme" data-v="${k}" data-theme="${k}" aria-pressed="${opts.theme === k}">${n}</button>`).join('')}</div></section>
      <section class="opt"><h2>עוד הגדרות</h2><div class="sws">${[['second', 'סיבוב שני', 'בסוף חוזרים על עד 3 שאלות שהתקשיתם בהן'], ['auto', 'המשך אוטומטי אחרי דקה', 'אם המארח לא לוחץ "הבא", המשחק ממשיך לבד'], ['helps', 'גלגלי הצלה', opts.mode === 'survive' ? 'לכל משתתף חצי-חצי והגנה על הלב, פעם אחת במשחק' : opts.mode === 'together' ? 'לכל משתתף חצי-חצי, פעם אחת במשחק' : 'לכל משתתף חצי-חצי וניקוד כפול, פעם אחת במשחק'], ['aloud', 'הקראה במסך הגדול', 'המסך מקריא כל שאלה ואת התשובות'], ['approve', 'אישור כל משתתף', 'אף אחד לא נכנס בלי שאישרתם'], ['free', 'שמות אמיתיים', 'כבוי: בוחרים כינוי מרשימה, כמו "רימון סקרן"'], ['board', 'טבלת מובילים אחרי כל שאלה', 'כבוי: המקומות מתגלים רק בסוף'], ['shuffle', 'ערבוב', 'סדר השאלות והתשובות משתנה בכל משחק'], ['emotes', 'תגובות', 'המשתתפים שולחים 👏 😂 🤯 ❤️ למסך, רק בין השאלות']].filter(([k]) => !(k === 'second' && ['survive', 'bluff'].includes(opts.mode) || k === 'board' && opts.mode === 'together' || k === 'helps' && opts.mode === 'bluff' || k === 'aloud' && !SAYS)).map(([k, a, b]) => `<label class="sw"><input type="checkbox" id="o-${k}" data-opt="${k}" ${k === 'free' ? opts.names === 'free' ? 'checked' : '' : opts[k] ? 'checked' : ''}><span>${a}<small>${b}</small></span></label>`).join('')}</div>`}</section>
      <div class="dock"><span class="grow"><b>${esc(sel?.title)}</b><small>${nq(sel?.questions.length || 0)}</small></span>${opts.where === 'dare' ? '<button class="small" data-do="dareMe">לשחק ראשון</button>' : P2P && opts.where === 'room' ? '<button class="small" data-do="bots">ניסיון מול המחשב</button>' : ''}<button class="go" data-do="open">${{ dare: 'שליחת האתגר', couch: 'מתחילים' }[opts.where] || 'פתיחת חדר'}</button></div>` : ''}</div>`; },
  topics: () => { const seg = (name, list, on) => `<div class="chips" style="justify-content:start">${list.map(([v, n]) => `<button data-do="${name}" data-v="${v}" aria-pressed="${on(v)}">${n}</button>`).join('')}</div>`; return `<div class="setup"><div class="row"><h1 class="grow">לוח נושאים</h1><button class="link" data-do="setup">חזרה</button></div>
      <p>כל קבוצה בתורה בוחרת נושא וניקוד. שאלה ששווה יותר קשה יותר, ומי שטועה מעביר את ההזדמנות לקבוצה הבאה, בחצי ניקוד. באחת המשבצות מחכה הפתעה.</p>
      <section class="opt"><h2>נושאים</h2>${seg('cat', Object.entries(SUBJ), v => opts.cats.includes(v))}${opts.cats.length < 2 ? '<small>בחרו לפחות שני נושאים.</small>' : '<small>אפשר לבחור 2 עד 6 נושאים.</small>'}</section>
      <section class="opt"><h2>כמה קשה?</h2>${seg('tough', Object.entries(HARD).map(([k, [n]]) => [k, n]), v => opts.hard === v)}<small>${HARD[opts.hard][1]}</small></section>
      <section class="opt"><h2>שאלות בכל נושא</h2>${seg('rows', [3, 4, 5].map(n => [n, n]), v => opts.rows === v)}</section>
      <section class="opt"><h2>כמה קבוצות?</h2>${teamPick()}</section>
      <section class="opt"><h2>זמן לשאלה</h2>${seg('time', [[20, '20 שניות'], [30, '30 שניות'], [60, 'דקה'], ['open', 'בלי שעון']], v => v === 'open' ? opts.pace === 'open' : opts.pace !== 'open' && (opts.time || 30) === v)}${SAYS ? `<label class="sw"><input type="checkbox" id="o-aloud" data-opt="aloud" ${opts.aloud ? 'checked' : ''}><span>הקראה במסך הגדול<small>המסך מקריא כל שאלה ואת התשובות</small></span></label>` : ''}</section>
      <div class="dock"><span class="grow"><b>${opts.cats.length} נושאים</b><small>${nq(opts.cats.length * opts.rows)}</small></span><button class="go" data-do="topicsGo" ${opts.cats.length < 2 ? 'disabled' : ''}>מתחילים</button></div></div>`; },
  start: () => `<div class="setup"><div class="row"><h1 class="grow">איזה סגנון שאלות?</h1><button class="link" data-do="setup">חזרה</button></div><p>בחרו סגנון לשאלה הראשונה. אפשר לערבב סגנונות באותו חידון.</p>
      <div class="kinds">${Object.entries(TYPE).map(([k, n]) => `<button data-do="kind" data-v="${k}"><b>${n}</b><small>${KIND[k]}</small></button>`).join('')}</div>
      <h2>או מתחילים מתבנית</h2><p>השאלות כבר כתובות, ואתם ממלאים את התשובות שלכם.</p><div class="quizzes">${Templates.map((t, i) => `<div class="quiz"><button data-do="tpl" data-i="${i}">${t.name}<small>${nq(t.questions.length)}</small></button></div>`).join('')}</div></div>`,
  edit: () => {
    const i = cur, q = draft.questions[i], bare = ['number', 'open', 'pin'].includes(q.type), tf = q.type === 'tf', pick = ['choice', 'multi'].includes(q.type) || tf;
    return `<div class="maker"><header class="bar"><input id="qt" class="grow" aria-label="שם החידון" placeholder="שם החידון" data-f="title" maxlength="60" value="${esc(draft.title)}"><button class="small" data-do="copy">העתקה לשיתוף</button><button class="small" data-do="cancel">יציאה</button><button class="go" data-do="save">שמירה</button></header>
      <div class="mk"><nav class="film" aria-label="השאלות">${draft.questions.map((x, j) => `<button data-do="cur" data-i="${j}" aria-pressed="${j === i}"><b>${j + 1}</b><span>${esc(x.text || 'שאלה ריקה')}</span><small>${mmss(fixSecs(x.seconds))}</small></button>`).join('')}<button data-do="add" class="plus">שאלה חדשה</button></nav>
      <section class="canvas"><textarea id="tx${i}" class="qtext" rows="2" aria-label="השאלה" placeholder="מה השאלה?" maxlength="160" data-q="${i}" data-f="text">${esc(q.text)}</textarea>
        ${q.image ? `<div class="picbox">${q.type === 'pin' ? pinpic(q, { tap: 'aim', spot: q.correct && { ...q.correct, r: q.r || .1 } }) : `<img src="${esc(q.image)}" alt="התמונה של השאלה">`}<button class="small" data-do="unpic">הסרת התמונה</button></div>` : `<label class="picbox add" for="im${i}">הוספת תמונה<input id="im${i}" type="file" accept="image/*" data-img></label>`}
        <p class="muted" style="text-align:center">${q.type === 'open' ? 'כל משתתף כותב תשובה, ואז כולם מצביעים. הניקוד הוא לפי הקולות. מהשלט או מהמסך אפשר להסיר תשובה לא מתאימה.' : q.type === 'pin' ? q.image ? 'געו בתמונה כדי לסמן את המקום הנכון. סימון בתוך העיגול מקבל ניקוד מלא, וקרוב אליו חצי.' : 'העלו תמונה, ואז סמנו עליה את המקום הנכון.' : q.type === 'order' ? 'כתבו את הפריטים בסדר הנכון. במשחק הם יתערבבו.' : q.type === 'poll' ? 'בסקר אין תשובה נכונה ואין ניקוד.' : q.type === 'multi' ? 'סמנו את כל התשובות הנכונות. מי שמוצא רק חלק מהן מקבל חלק מהניקוד.' : q.type === 'typed' ? 'כתבו את התשובה, ועוד נוסחים שתרצו לקבל. ניקוד וגרשיים לא נחשבים, ובמילים ארוכות בעברית סולחים על טעות של אות אחת.' : q.type === 'number' ? 'מי שמנחש בדיוק, או בתוך הסטייה המותרת, מקבל ניקוד מלא. אם אף אחד לא דייק, הכי קרוב מקבל חצי.' : 'סמנו בעיגול את התשובה הנכונה.'}</p>
        ${q.type === 'number' ? `<div class="two"><div><label for="nu${i}">המספר הנכון</label><input id="nu${i}" inputmode="decimal" dir="ltr" data-q="${i}" data-f="correct" value="${esc(q.correct)}"></div><div><label for="ma${i}">סטייה מותרת</label><input id="ma${i}" inputmode="decimal" dir="ltr" placeholder="0" data-q="${i}" data-f="margin" value="${esc(q.margin || '')}"></div></div>` : ''}
        ${q.type === 'pin' ? `<div style="max-width:260px;width:100%;margin:auto"><label for="ra${i}">גודל העיגול</label><select id="ra${i}" data-q="${i}" data-f="r">${[[.05, 'קטן, למדייקים'], [.1, 'רגיל'], [.18, 'גדול']].map(([v, n]) => `<option value="${v}" ${(q.r || .1) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>` : ''}
        <div class="tiles" ${bare ? 'hidden' : ''}>${(tf ? ['נכון', 'לא נכון'] : q.options).map((o, j) => `<div class="tile t${j}">${q.type === 'order' ? `<b class="num">${j + 1}</b>` : Sprites.mark(j)}<input id="op${i}-${j}" aria-label="תשובה ${j + 1}" placeholder="${q.type === 'typed' ? j ? 'עוד נוסח (לא חובה)' : 'התשובה' : j > 1 ? 'תשובה (לא חובה)' : 'תשובה'}" maxlength="${q.type === 'typed' ? 40 : 70}" data-q="${i}" data-o="${j}" value="${esc(o)}" ${tf ? 'readonly' : ''}>${pick ? `<input type="${q.type === 'multi' ? 'checkbox' : 'radio'}" name="c${i}" id="c${i}-${j}" aria-label="תשובה ${j + 1} נכונה" data-q="${i}" data-ok="${j}" ${isRight(q, j) ? 'checked' : ''}>` : ''}</div>`).join('')}</div></section>
      <aside class="side"><div><label for="ty${i}">סוג השאלה</label><select id="ty${i}" data-q="${i}" data-f="type">${Object.entries(TYPE).map(([k, n]) => `<option value="${k}" ${q.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="opt tight-opt"><b>זמן לתשובה, בשניות</b>${stepper(i, +q.seconds || 20, 'ed')}<small>${secsText(fixSecs(q.seconds))}${draft.questions.length > 1 ? '' : ', עד 10 דקות'}</small>${draft.questions.length > 1 ? `<button class="small" style="justify-self:start" data-do="sameTime" data-w="ed" data-i="${i}">אותו זמן לכל השאלות</button>` : ''}</div>
        ${free(q) ? '' : `<div><label for="po${i}">ניקוד</label><select id="po${i}" data-q="${i}" data-f="points"><option value="1">רגיל</option><option value="2" ${q.points === 2 ? 'selected' : ''}>כפול</option></select></div>`}
        <div><label for="ex${i}">הסבר אחרי השאלה</label><textarea id="ex${i}" rows="3" maxlength="240" data-q="${i}" data-f="explain">${esc(q.explain)}</textarea></div>
        <div><label for="so${i}">מקור</label><input id="so${i}" maxlength="60" data-q="${i}" data-f="source" value="${esc(q.source)}"></div>
        <div><label for="em${i}">אימוג'ים גדולים</label><input id="em${i}" maxlength="40" data-q="${i}" data-f="emoji" value="${esc(q.emoji)}"></div>
        <div class="row"><button class="small" data-do="dup">שכפול</button><button class="small" data-do="up" ${i ? '' : 'disabled'}>הזזה אחורה</button><button class="small" data-do="down" ${i < draft.questions.length - 1 ? '' : 'disabled'}>הזזה קדימה</button><button class="small" data-do="del" ${draft.questions.length > 1 ? '' : 'disabled'}>מחיקה</button></div>
        <button data-do="bank">הוספה מהמאגר</button></aside></div></div>`; },
  bank: () => { const found = nearest(bank.questions.filter(q => inPick(q, pickq)), pickq.grade), got = perTopic(bank.questions, pickq, pickq.count), wait = bank.pending;
    return `<div class="setup"><div class="row"><h1 class="grow">${pickq.subjects.length === 1 ? SUBJ[pickq.subjects[0]] : 'שאלות מוכנות'}</h1><button class="link" data-do="${draft ? 'back' : 'setup'}">חזרה</button></div>
      <section class="opt"><h2>נושאים</h2><div class="chips" style="justify-content:start">${Object.entries(SUBJ).map(([k, n]) => `<button data-do="subj" data-v="${k}" aria-pressed="${pickq.subjects.includes(k)}">${n}</button>`).join('')}</div>
      ${topicPick()}
      ${countPick(got)}</section>
      ${levelPick()}
      <section class="opt"><h2>סגנון השאלות</h2><div class="chips" style="justify-content:start">${STYLE.filter(([k]) => pickq.subjects.length === 1 && pickq.subjects[0] === 'odd' ? k === 'choice' : k !== 'typed' || canWrite()).map(([k, n]) => `<button data-do="style" data-v="${k}" aria-pressed="${(pickq.subjects.length === 1 && pickq.subjects[0] === 'odd' || pickq.style === 'typed' && !canWrite() ? 'choice' : pickq.style) === k}">${n}</button>`).join('')}</div>${canWrite() && (pickq.style === 'typed' || pickq.style === 'mix') ? '<small>שאלה שאי אפשר לענות עליה בכתיבה תישאר שאלת בחירה.</small>' : ''}</section>
      ${wait.length ? `<section class="opt"><div class="row"><h2 class="grow">מחכות לאישור (${wait.length})</h2></div><p>ה-AI יכול לטעות. קראו כל שאלה לפני שאתם מאשרים.</p>${wait.map(q => `<div class="qcard"><small>${leveled(q.subject) ? `רמה ${GR[q.grade - 1]}', ` : ''}${SUBJ[q.subject]}${q.topic ? ', ' + esc(q.topic) : ''}</small><b dir="auto">${esc(q.text)}</b>${qlist(q)}<div class="row"><button class="go" data-do="yes" data-id="${q.id}">אישור</button><button data-do="no" data-id="${q.id}">דחייה</button></div></div>`).join('')}</section>` : ''}
      <details><summary>השאלות בבחירה הזאת (${found.length})</summary>${found.map(q => `<div class="qrow"><b dir="${mixed(q.text) ? 'rtl' : 'auto'}">${askText(q.text)}</b>${qlist(q)}<div class="row"><small class="grow">${[q.topic && (q.subject === 'parasha' ? 'פרשת ' : '') + esc(q.topic), q.rate != null && `${q.rate}% ענו נכון`, q.ai && 'נכתבה עם AI'].filter(Boolean).join(', ')}</small>${DEMO ? '' : `<button class="small link" data-do="hide" data-id="${q.id}">הסרה מהמאגר</button>`}</div></div>`).join('')}</details>
      <div class="dock pickdock"><span class="grow"><b>${esc(pickTitle())}</b></span><button class="go" data-do="compose" ${got.length ? '' : 'disabled'}>${got.length ? `${draft ? 'הוספה לחידון' : 'הכנת החידון'} (${nq(got.length)})` : 'אין שאלות לבחירה הזאת'}</button></div></div>`; },
  paste: () => `<form class="setup" data-form="paste"><h1>ייבוא חידון</h1><p>שתי אפשרויות: חידון שהועתק מ"העתקה לשיתוף", או טבלה שהועתקה מ-Excel או מ-Google Sheets.</p><p class="note">העמודות בטבלה, לפי הסדר: <b>שאלה, תשובה נכונה, עד 3 תשובות שגויות, הסבר</b>. שורה בלי תשובות שגויות הופכת לשאלת כתיבה.</p><label for="js">הדביקו כאן</label><textarea id="js" rows="10" dir="auto" required></textarea><div class="row"><button class="go">ייבוא</button><button type="button" class="link" data-do="setup">ביטול</button></div></form>`,
  out: () => `<div class="phone"><div class="mid">${fruit(6, 'think')}<h1>אתם כבר לא במשחק</h1><p>רוצים לחזור? בקשו מהמארח.</p><button data-do="home">למסך הראשי</button></div></div>`,
  gone: () => `<div class="phone"><div class="mid">${fruit(0)}<h1>החדר נסגר</h1><p>המשחק הסתיים ונמחק.</p><button data-do="home">למסך הראשי</button></div></div>`,
  guide: () => `<div class="setup"><div class="row"><h1 class="grow">המדריך</h1><button class="link" data-do="home">חזרה</button></div>
      <div class="reel" id="reel">${reel(0, `<span class="tri"></span><b>סרטון הסבר</b><small>4 וחצי דקות, עם קול וכתוביות</small>`, 'poster', 'הפעלת סרטון ההסבר, 4 וחצי דקות')}</div>
      <p class="muted">כתובת המשחק: <a href="https://www.quizzo.co.il/"><bdi>www.quizzo.co.il</bdi></a>.</p>
      <section class="opt"><h2>שלב אחרי שלב</h2><ol class="walk">${STEPS.map(([t, name, text], i) => `<li><i>${i + 1}</i><p><b>${name}</b><span>${text}</span></p>${reel(t, stamp(t), 'jump', `לצפייה בשלב ${name}, דקה ${stamp(t)}`)}</li>`).join('')}</ol></section>
      <button class="go" data-do="setup">פתיחת משחק</button></div>`,
  privacy: () => `<div class="setup"><div class="row"><h1 class="grow">פרטיות</h1><button class="link" data-do="home">חזרה</button></div>
      <section class="opt"><h2>מה אנחנו סופרים</h2><p>כדי לשפר את המשחק נשמרים נתונים אנונימיים: באילו מסכים היו וכמה זמן, סוג המכשיר והדפדפן, השפה, המדינה, מאיזה אתר הגיעו, כמה זמן עבר מהביקור הקודם, האם אירחו או השתתפו, מהירות הטעינה, הודעות תקלה, וסוג המשחק: נושא, מצב, כמה שאלות וכמה משתתפים. אם המארח סימן קבוצת גיל, גם היא.</p>
      <h2>מה לא נשמר</h2><p>שמות וכינויים, תשובות וניקוד של משתתפים, קוד החדר, השאלות שבניתם, כתובת ה-IP, או מזהה של המכשיר. אין פרסומות ואין שיתוף עם חברות פרסום. הנתונים נשמרים במסד נתונים אצל Supabase, ונמחקים אחרי כ-13 חודשים.</p>
      ${track.blocked ? '<p><b>הדפדפן שלכם מבקש לא לעקוב, ולכן המכשיר הזה לא נספר.</b></p>' : `<button class="small" data-do="count" aria-pressed="${!!track.off}">${track.off ? 'המכשיר הזה לא נספר. לחצו כדי לחזור' : 'לא לספור את המכשיר הזה'}</button>`}</section>
      <section class="opt"><h2>חשבון</h2><p>מי שפותח חשבון שומר אצלנו אימייל ואת החידונים שבנה. אפשר למחוק הכול בכל רגע, במסך החשבון.</p></section></div>`,
  link: () => `<div class="phone"><div class="mid">${fruit(1, 'happy')}<h1>מתחברים</h1><p>זה לוקח כמה שניות.</p><button class="link" data-do="home">ביטול</button></div></div>`,
  couch: () => couchView(couch),
  dare: () => `<form class="phone" data-form="dare"><h1 style="font-size:52px;text-align:center">קיבלתם אתגר!</h1><p class="ask">${esc(dare.quiz.title)}</p><p style="text-align:center">${dare.quiz.questions.length === 1 ? 'שאלה אחת' : dare.quiz.questions.length + ' שאלות'}, ${dare.quiz.timed ? 'על זמן' : 'בלי שעון'}</p>${dareRank()}
      <div class="avatar">${fruit(avatar(), 'wow')}<button type="button" class="small" data-do="dice">החלפת דמות</button></div><label for="nm">איך קוראים לכם?</label><input id="nm" maxlength="14" autocomplete="off" value="${esc(nick.name)}" required><button class="go">מתחילים</button></form>`,
  dareEnd: () => { const m = dare.mine, best = dare.scores.filter(x => x.n !== m.n); return `<div class="phone tight"><div class="mid" style="flex:none">${fruit(m.f, 'wow')}<h1>${best.length ? best.every(x => m.s > x.s) ? 'ניצחתם את כולם!' : best.some(x => m.s > x.s) ? 'כל הכבוד!' : 'סיימתם!' : 'סיימתם!'}</h1><p class="ask">${m.s} מתוך ${dare.of} נכונות</p></div>${dareRank()}<button class="go" data-do="dareShare">שליחת האתגר הלאה</button><p class="muted" style="text-align:center">הקישור כולל את התוצאה שלכם, כדי שינסו לנצח.</p><button data-do="dareAgain">לשחק שוב</button><button class="link" data-do="home">למסך הראשי</button></div>`; },
  game: () => dare && view.phase === 'ended' ? S.dareEnd() : view.role === 'host' ? host(view) : player(view)
};

/* סמלי הקו של סרגל המארח. השם כתוב תמיד מתחת לסמל */
const ICO = { full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', sound: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11', mute: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5', music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z', pad: 'M8 3h8a1.5 1.5 0 011.5 1.5v15A1.5 1.5 0 0116 21H8a1.5 1.5 0 01-1.5-1.5v-15A1.5 1.5 0 018 3zM11 17.5h2', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3', unlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 016.8-1.2', swap: 'M4 8h14l-3.5-3.5M20 16H6l3.5 3.5', end: 'M6 21V4h12l-3 4 3 4H6', close: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13' };
const tool = (act, icon, text, on) => `<button class="small tool" data-do="${act}" ${on == null ? '' : `aria-pressed="${on}"`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[icon]}"/></svg><span>${text}</span></button>`;
function host(v) {
  if (v.remote) return pad(v);
  const q = v.q, inn = v.players.filter(p => p.status === 'in'), wait = v.players.filter(p => p.status === 'wait'), NEXT = { lobby: 'מתחילים', ready: 'לתשובות', write: 'סגירת הכתיבה', active: 'סגירת השאלה', reveal: 'הבא', board: 'הבא', second: 'לסיבוב השני' };
  const bar = `<header class="bar host"><span class="pinlet">${v.pin}</span><span class="grow">${v.phase === 'lobby' ? esc(v.title) : v.phase === 'ended' ? 'סיום' : v.phase === 'second' ? 'סיבוב שני' : count(v)}${v.autoAt ? ' <small data-auto></small>' : ''}</span>
    ${wait.length && v.phase !== 'lobby' && v.phase !== 'ended' ? `<button class="small" data-do="approveAll">לאשר ${wait.length} ממתינים</button>` : ''}
    ${document.fullscreenEnabled ? tool('full', 'full', 'מסך מלא') : ''}${tool('sound', sound ? 'sound' : 'mute', sound ? 'צליל פועל' : 'צליל כבוי', sound)}${tool('music', 'music', music ? 'מוזיקה פועלת' : 'מוזיקה כבויה', music)}${conn?.pad ? tool('pad', 'pad', 'שלט בטלפון') : ''}${v.phase !== 'ended' ? tool('lock', v.locked ? 'unlock' : 'lock', v.locked ? 'פתיחת החדר' : 'נעילת החדר', v.locked) : ''}
    ${tool('swapOn', 'swap', 'נושא אחר')}${v.phase === 'ended' ? tool('close', 'close', 'סגירה ומחיקה') + '<button class="go" data-do="again">משחק נוסף, אותם משתתפים</button>' : `${tool('end', 'end', 'סיום')}<button class="go" data-do="next" ${v.phase === 'lobby' && !inn.length && !(hub && v.players.length >= 6) ? 'disabled' : ''}>${NEXT[v.phase]}</button>`}</header>`;
  let body = '';
  if (v.phase === 'lobby') {
    const url = meta.join.replace(/^https?:\/\//, '');
    body = `<div class="lobby">${roomName(v)}<section class="gate">${hub ? `${fruit(4, 'wow')}<p>בגרסה המלאה יש כאן קוד QR לסריקה. בהדגמה מצטרפים דרך "הטלפון שלי".</p>` : `<p>סורקים, או נכנסים ל:</p><p class="url">${esc(url).replaceAll('/', '/<wbr>')}</p>${qr.svg(meta.join + '/#' + v.pin)}<p>והקוד הוא</p>`}<p class="big">${v.pin}</p>${hub ? '' : inviteRow(v)}${v.settings.mode === 'classic' ? '' : `<p class="modeline"><b>${MODE[v.settings.mode][0]}</b><span>${MODE[v.settings.mode][1]}</span></p>`}</section>
      <section class="crowd"><div class="row"><h1 class="grow">${v.players.length ? inn.length + ' במשחק' : 'מחכים למשתתפים'}</h1>${wait.length > 1 ? `<button data-do="approveAll">לאשר את כולם (${wait.length})</button>` : ''}</div>
      ${v.players.length ? '' : `<div class="empty-room" aria-hidden="true">${[1, 4, 3].map(f => fruit(f, 'happy')).join('')}</div>`}<div class="kids">${[...wait, ...inn].map(p => `<div class="kid ${p.status} ${p.connected ? '' : 'off'}" data-key="${p.id}">${fruit(p.fruit, p.status === 'wait' ? 'think' : 'happy')}<span>${esc(p.name)}</span>${p.team != null ? `<button class="small team t${p.team}" data-do="team" data-id="${p.id}" aria-label="${esc(p.name)} בקבוצת ${TEAMS[p.team]}. העברה לקבוצה הבאה">${TEAMS[p.team]}</button>` : ''}<div class="row" style="justify-content:center;gap:4px">${p.status === 'wait' ? `<button class="small" data-do="approve" data-id="${p.id}">אישור</button>` : `<button class="small ${p.easy ? 'go' : 'link'}" data-do="easy" data-id="${p.id}" aria-pressed="${p.easy}" aria-label="עזרה ל${esc(p.name)}: פחות תשובות לבחירה, והמהירות לא נחשבת" title="פחות תשובות לבחירה, והמהירות לא נחשבת">${p.easy ? 'עם עזרה' : 'עזרה'}</button>`}<button class="small link" data-do="kick" data-id="${p.id}" aria-label="הסרת ${esc(p.name)}">הסרה</button></div></div>`).join('')}</div></section></div>`;
  } else if (v.phase === 'ready') body = `<div class="show asking">${unseen(clock(v))}${head(q)}${intro}</div>`;
  else if (v.phase === 'write') { const n = inn.filter(p => p.answered).length; body = `<div class="show asking">${clock(v)}${head(q)}<div class="solved wait"><span>${q.type === 'lie' ? 'ממציאים תשובה שנשמעת אמיתית, וכותבים אותה בטלפון' : 'כותבים תשובה בטלפון. תכף מצביעים'}</span></div><div class="in-row"><p class="ask">${n} מתוך ${inn.length} כתבו</p><div class="answered">${inn.filter(p => p.answered).slice(0, 40).map(p => `<span data-key="${p.id}">${fruit(p.fruit)}</span>`).join('')}</div></div></div>`; }
  else if (v.phase === 'active' || v.phase === 'reveal') {
    const done = v.phase === 'reveal', n = inn.filter(p => p.answered).length;
    body = `<div class="show ${done ? '' : 'asking'}">${done ? '' : clock(v)}${head(q)}` + (q.type === 'pin' ? pinpic(q, done ? { spot: q.spot, pins: q.pins } : {}) : q.type === 'open' ? '<div class="solved wait"><span>הפעם אף אחד לא כתב תשובה</span></div>' : writes(q) ? done ? `<div class="solved"><b dir="auto">${esc(truth(q))}</b>${q.closest && !q.right && q.best != null ? `<span>הניחוש הכי קרוב: ${num(q.best)}</span>` : ''}</div>` : `<div class="solved wait"><span>${q.type === 'number' ? q.closest ? 'מנחשים מספר בטלפון. אם אף אחד לא מדייק, הכי קרוב מקבל חצי מהניקוד.' : 'כותבים את המספר בטלפון' : 'כותבים את התשובה בטלפון'}</span></div>` : q.type === 'order' ? `<div class="slots">${(done ? q.solution : q.options).map((o, i) => `<button class="t${i}" disabled style="opacity:1">${done ? `<b>${i + 1}</b>` : ''}${esc(o)}</button>`).join('')}</div>`
      : `${q.type === 'vote' && !done ? '<p class="ask" style="font-size:24px">מצביעים לתשובה שהכי אהבתם</p>' : q.type === 'pick' && !done ? '<p class="ask" style="font-size:24px">רק תשובה אחת אמיתית. איזו?</p>' : ''}<div class="tiles ${q.options.length > 4 ? 'many' : ''} ${visual(q) ? 'visual-odd' : ''} ${done && q.type === 'tf' ? 'yesno' : ''}">${q.options.map((o, i) => q.off?.includes(i) ? '' : `<div class="tile t${i % 4} ${done && !free(q) ? isRight(q, i) ? 'on' + big(o) : 'dim' : ''}">${mark(i % 4)}<span dir="auto">${visualAnswer(q, o)}${done && q.by?.[i] ? `<small>${q.type === 'pick' ? 'המציאו' : 'כתבו'}: ${esc(q.by[i])}</small>` : ''}</span>${q.type === 'vote' && !done ? `<button class="small drop" data-do="dropPick" data-i="${i}" aria-label="הסרת התשובה ${esc(o)}">הסרה</button>` : ''}${done ? `<span class="n">${q.counts[i]}</span><i class="fill" style="--w:${q.answered ? 100 * q.counts[i] / q.answered : 0}%"></i>` : ''}</div>`).join('')}</div>`)
      + (done ? about(q) + (free(q) ? '' : `<div class="row"><p class="ask" style="font-size:24px">${q.right} מתוך ${inn.length} ידעו</p><div class="grow">${v.settings.mode === 'survive' ? `<p class="ask" style="font-size:24px">${inn.filter(p => p.lives).length} עדיין עם לב</p>` : v.settings.mode === 'treasure' && inn.some(p => p.chest != null) ? `<p class="ask" style="font-size:24px">בחרו תיבה: ${inn.filter(p => p.chest).length} מתוך ${inn.filter(p => p.chest != null).length}</p>` : v.quest ? '' : goalBar(v.goal)}</div></div>${v.quest ? starRow(v) : ''}`) : `<div class="in-row"><p class="ask">${n} מתוך ${inn.length} ענו</p>${v.remote ? '' : hearRow(q, true)}<div class="answered">${inn.filter(p => p.answered).slice(0, 40).map(p => `<span data-key="${p.id}">${fruit(p.fruit)}</span>`).join('')}</div></div>`) + '</div>';
  } else if (v.phase === 'board') body = v.teams ? `<div class="show"><h1 style="font-size:64px;text-align:center">מצב הקבוצות</h1>${teamRank(v)}</div>` : `<div class="show"><h1 style="font-size:64px;text-align:center">המובילים</h1><div class="rank">${v.board.map(b => `<div>${fruit(b.fruit)}<span>${esc(b.name)}</span><span>${b.lives != null ? hearts(b.lives) + ' ' : ''}${b.score}</span></div>`).join('')}</div></div>`;
  else if (v.phase === 'second') body = `<div class="show rays" style="text-align:center"><h1 class="huge">הזדמנות שנייה</h1><p class="ask">אלה השאלות שהכי התקשינו בהן. עכשיו כולנו יודעים יותר.</p><div class="rank">${v.again.map(t => `<div>${esc(t)}</div>`).join('')}</div></div>`;
  else {
    const top3 = [v.board[1], v.board[0], v.board[2]], g = v.goal;
    body = v.survey ? `<div class="show"><h1 style="font-size:64px;text-align:center">תודה ששיתפתם</h1>${v.report.map(r => `<div class="note"><b>${esc(r.text)}</b>${r.options.map((o, i) => `<div class="goal"><span><bdi>${esc(o)}</bdi>: ${r.counts[i]}</span><div><i style="width:${r.answered ? 100 * r.counts[i] / r.answered : 0}%"></i></div></div>`).join('')}</div>`).join('')}</div>` : `<div class="show rays fin">${v.teams?.length ? `<h1 class="huge" style="text-align:center;font-size:clamp(56px,9vw,120px)">${v.teams.filter(t => t.place === 1).length > 1 ? 'תיקו!' : `${v.teams[0].name} ניצחו!`}</h1>${teamRank(v)}` : v.quest ? `<h1 class="huge" style="text-align:center;font-size:clamp(56px,9vw,120px)">${v.quest.stars >= v.quest.target ? 'ניצחנו ביחד!' : 'כמעט הגענו!'}</h1>${starRow(v)}<div class="answered" style="justify-content:center">${inn.slice(0, 40).map(p => fruit(p.fruit, 'wow')).join('')}</div>` : `<div class="podium">${top3.map((b, i) => `<div class="p${b ? Math.min(3, b.place) : [2, 1, 3][i]}">${b ? `<div class="who">${fruit(b.fruit, i === 1 ? 'wow' : 'happy')}<b>${esc(b.name)}</b>${b.lives != null ? hearts(b.lives) : ''}${b.score}</div><span>${b.place}</span>` : ''}</div>`).join('')}</div>`}${goalBar(g)}
      ${g.after !== null ? `<p class="ask">בסיבוב השני ${g.after > g.before ? `עלינו מ-${g.before}% ל-${g.after}%` : `ענינו נכון על ${g.after}%`}</p>` : ''}
      <details><summary>דוח למארח</summary><table><tr><th>שאלה</th><th>ענו נכון</th></tr>${v.report.map(r => `<tr><td>${esc(r.text)}${r.second ? ' (סיבוב שני)' : ''}</td><td>${!scores(r) ? 'לדיון' : `${r.right} מתוך ${r.of}`}</td></tr>`).join('')}</table><table><tr><th>משתתף</th><th>נכונות</th><th>ניקוד</th></tr>${v.results.map(r => `<tr><td>${esc(r.name)}</td><td>${r.right}</td><td>${r.score}</td></tr>`).join('')}</table><div class="row"><button class="go" data-do="file">הורדת דוח מלא</button><button data-do="csv">העתקה לגיליון</button>${played && v.report.some(r => !r.second && scores(r) && r.of && r.right / r.of < .7) ? '<button data-do="hard">חידון חזרה מהשאלות הקשות</button>' : ''}</div></details></div>`;
  }
  const code = padUrl ? `<div class="padqr" role="dialog" aria-modal="true" aria-label="שלט בטלפון"><div><h2>שלט בטלפון</h2><p>המארח סורק עם הטלפון שלו. הקוד מתאים לטלפון אחד, ואז נסגר.</p>${qr.svg(padUrl)}<button data-do="padoff">ביטול</button></div></div>` : '';
  return `<div class="stage">${bar}${roomSign(v)}${body}${code}${swapOpen ? swapBox(v) : ''}</div>`;
}

/* השלט: המארח מחזיק טלפון, רואה את התשובה הנכונה וממשיך מכל מקום בחדר */
function pad(v) {
  const q = v.q, inn = v.players.filter(p => p.status === 'in'), wait = v.players.filter(p => p.status === 'wait'), n = inn.filter(p => p.answered).length;
  const NEXT = { lobby: 'מתחילים', ready: 'לתשובות', write: 'סגירת הכתיבה', active: 'סגירת השאלה', reveal: 'הבא', board: 'הבא', second: 'לסיבוב השני' };
  return `<div class="phone pad"><header class="top"><span class="grow">שלט, חדר <bdi>${v.pin}</bdi>${roomLine(v)}</span><button class="small link" data-do="unpad">יציאה מהשלט</button></header>
    ${wait.length ? `<section class="note opt"><div class="row"><b class="grow">מחכים לאישור (${wait.length})</b>${wait.length > 1 ? '<button class="small" data-do="approveAll">לאשר את כולם</button>' : ''}</div>${wait.slice(0, 12).map(p => `<div class="row"><span class="grow">${esc(p.name)}</span><button class="small go" data-do="approve" data-id="${p.id}">אישור</button><button class="small" data-do="kick" data-id="${p.id}">דחייה</button></div>`).join('')}</section>` : ''}
    <div class="grow opt" style="align-content:center">${v.phase === 'lobby' ? `<h1>${inn.length} במשחק</h1><p>${esc(v.title)}</p>${inn.length ? `<details class="opt"><summary>עזרה למשתתפים</summary><small>למי שמקבל עזרה יש פחות תשובות לבחירה, והמהירות לא נחשבת לו. רק אתם רואים את זה כאן.</small>${inn.map(p => `<div class="row" data-key="${p.id}"><span class="grow">${esc(p.name)}</span><button class="small ${p.easy ? 'go' : ''}" data-do="easy" data-id="${p.id}" aria-pressed="${p.easy}">${p.easy ? 'עם עזרה' : 'עזרה'}</button></div>`).join('')}</details>` : ''}` : v.phase === 'ended' ? '<h1>המשחק נגמר</h1>' : v.phase === 'second' ? '<h1>סיבוב שני</h1>' : `<p>${count(v)}</p><p class="ask">${esc(q.text)}</p>${['write', 'active'].includes(v.phase) ? clock(v) + (v.settings.pace === 'open' ? '' : `<div class="row" style="justify-content:center"><button class="small" data-do="pause" aria-pressed="${held(v)}">${held(v) ? 'ממשיכים' : 'עצירת השעון'}</button><button class="small" data-do="plus">עוד 10 שניות</button></div>`) : ''}${v.key ? `<div class="note"><small>התשובה</small><b dir="auto">${esc(v.key)}</b>${q.explain ? `<small>${esc(q.explain)}</small>` : ''}</div>` : ''}<p>${v.phase === 'write' ? `${n} מתוך ${inn.length} כתבו` : v.phase === 'active' ? `${n} מתוך ${inn.length} ענו` : q.right != null && !free(q) ? `${q.right} מתוך ${inn.length} ידעו` : ''}</p>`}
    ${v.phase === 'active' && q.off ? `<section class="opt"><b>התשובות שנכתבו</b>${q.options.map((o, i) => q.off.includes(i) || i === v.keyAt ? '' : `<div class="row"><span class="grow" dir="auto">${esc(o)}</span><button class="small" data-do="dropPick" data-i="${i}">הסרה</button></div>`).join('')}</section>` : ''}
    ${v.others?.length ? `<section class="opt"><b>תשובות שלא התקבלו</b>${v.others.map(o => `<div class="row"><span class="grow" dir="auto">${esc(o.text)}${o.n > 1 ? ` (${o.n})` : ''}</span><button class="small" data-do="accept" data-text="${esc(o.text)}">לקבל כנכונה</button></div>`).join('')}</section>` : ''}</div>
    ${v.phase === 'ended' ? '<button class="go huge-go" data-do="again">משחק נוסף, אותם משתתפים</button>' : `<button class="go huge-go" data-do="next" ${v.phase === 'lobby' && !inn.length && !(hub && v.players.length >= 6) ? 'disabled' : ''}>${NEXT[v.phase]}</button><div class="row" style="justify-content:center"><button class="small" data-do="lock" aria-pressed="${v.locked}">${v.locked ? 'פתיחת החדר' : 'נעילת החדר'}</button><button class="small" data-do="end">סיום המשחק</button></div>`}</div>`;
}

const teamPick = () => `<div class="chips" style="justify-content:start">${[2, 3, 4].map(n => `<button data-do="couchN" data-v="${n}" aria-pressed="${opts.couchN === n}">${n}</button>`).join('')}</div><div class="two">${opts.couch.slice(0, opts.couchN).map((n, i) => `<div><label for="cn${i}">קבוצה ${i + 1}</label><input id="cn${i}" maxlength="14" data-team="${i}" value="${esc(n)}"></div>`).join('')}</div>`;
/* הזמן חל על כל דרכי המשחק. ברירת המחדל: לפי הזמן שנקבע לכל שאלה */
const timeSection = quiz => { if (!quiz) return ''; const open = opts.pace === 'open', qs = quiz.questions, total = qs.reduce((n, q) => n + (opts.time || fixSecs(q.seconds)), 0);
  return `<h2>זמן לשאלה</h2><div class="chips" style="justify-content:start">${[[0, 'לפי כל שאלה'], [10, '10 שניות'], [20, '20 שניות'], [30, '30 שניות'], [60, 'דקה'], ['open', 'בלי שעון']].map(([v, n]) => `<button data-do="time" data-v="${v}" aria-pressed="${v === 'open' ? open : !open && opts.time === v}">${n}</button>`).join('')}</div>
      ${open ? '' : opts.time ? `<small>הזמן חל על כל השאלות.${opts.time < 30 ? ' לשאלות כתיבה וסידור כדאי לתת לפחות 30 שניות.' : ''}</small>` : `<button class="small" data-do="times" aria-expanded="${showTimes}" style="justify-self:start">${showTimes ? 'סגירת הרשימה' : 'קביעת זמן לכל שאלה'}</button>${showTimes ? `<div class="times">${qs.map((q, i) => `<div class="row"><span class="grow" dir="auto">${i + 1}. ${esc(q.text)}</span>${stepper(i, fixSecs(q.seconds), 'set')}</div>`).join('')}<button class="small" data-do="sameTime" data-w="set" data-i="0">הזמן של שאלה 1 לכל השאלות</button></div>` : `<small>${qs.length > 1 ? `בין ${secsText(Math.min(...qs.map(q => fixSecs(q.seconds))))} ל-${secsText(Math.max(...qs.map(q => fixSecs(q.seconds))))}. סך הכול ${secsText(total)}.` : secsText(total)}</small>`}`}`; };
/* הקראה: בלחיצה, או תמיד בטלפון הזה או במסך הגדול. מיועד למי שעוד לא קורא */
const SAYS = !!window.speechSynthesis; let aloud = SAYS && store.get('aloud', false) === true;
const hush = () => { stopWords(); if (SAYS) speechSynthesis.cancel(); };
/* קריינות מוקלטת לתשובות באנגלית, מרמה ד'. השאלות ב-words.js, והקבצים ב-words/. בלי הקובץ (אין רשת) הדפדפן מקריא */
const voiced = q => q?.type === 'choice' && q.options?.length > 1 && Words.ask.includes(q.text) && q.options.every(o => /^[A-Za-z]|^\d+:\d+$/.test(o));
let reading = null; const clips = new Map(), heard = i => { for (const t of document.querySelectorAll('.tile.heard')) t.classList.remove('heard'); if (i !== undefined) document.querySelector(`.tiles .tile.t${i}`)?.classList.add('heard'); };
function stopWords() { if (!reading) return; try { reading.node?.stop(); } catch { } reading = null; heard(); }
const clip = w => { const f = Words.file(w); if (!clips.has(f)) clips.set(f, fetch(`words/${f}.mp3`).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).catch(() => { clips.delete(f); return null; })); return clips.get(f); };
/* list: [התשובה, המקום שלה על המסך]. ממתינים שהקראת השאלה תסתיים, ועוצרים כשהשאלה מתחלפת */
const playWords = async list => {
  stopWords(); const me = reading = { at: null }, wait = n => new Promise(ok => setTimeout(ok, n)), on = () => reading === me;
  try {
    try { ac ??= new AudioContext(); if (ac.state === 'suspended') await Promise.race([ac.resume(), wait(600)]); } catch { } // בלי AudioContext הדפדפן מקריא
    if (ac) for (const [w] of list) clip(w);
    for (let i = 0; i < 100 && on() && SAYS && (speechSynthesis.speaking || speechSynthesis.pending); i++) await wait(150);
    await 0; // ההשמעה מתחילה לפני הציור, וקודם מחכים שהתשובות יהיו על המסך
    for (const [w, i] of list) {
      const buf = ac && await Promise.race([clip(w), wait(2500)]); if (!on()) return;
      if (!document.querySelector(`.tiles .tile.t${i}`)) continue; // ירדה ב"חצי-חצי" בזמן ההשמעה
      heard(me.at = i);
      if (buf && ac.state === 'running') await new Promise(ok => { const n = me.node = ac.createBufferSource(); n.buffer = buf; n.onended = ok; n.connect(ac.destination); n.start(); });
      else if (SAYS) await Promise.race([wait(3000), new Promise(ok => { const u = new SpeechSynthesisUtterance(w); u.lang = 'en-US'; u.onend = u.onerror = ok; speechSynthesis.speak(u); })]);
      if (!on()) return; me.at = null; heard(); await wait(300); if (!on()) return;
    }
  } finally { if (on()) { reading = null; heard(); } }
};
const wordsOf = (q, off = []) => q.options.map((o, i) => [o, i]).filter(([, i]) => !off.includes(i) && !q.off?.includes(i));
const hearRow = (q, big) => voiced(q) ? `<button type="button" class="small ${big ? 'hear' : 'link'}" data-do="hear">השמעה באנגלית</button>` : '';
/* more: השאלה כבר הוקראה, ומוסיפים רק את התשובות */
const say = (q, off = [], more) => {
  if (!SAYS || !q) return; if (!more) hush();
  const live = voiced(q);
  for (const t of [...(more ? [] : [q.text]), ...(live ? [] : q.options || []).filter((_, i) => !off.includes(i) && !q.off?.includes(i))]) { const u = new SpeechSynthesisUtterance(t.replace(/_{2,}/g, ', ')); u.lang = /[א-ת]/.test(t) || !/[a-z]/i.test(t) ? 'he-IL' : 'en-US'; u.rate = .95; speechSynthesis.speak(u); }
  if (live) playWords(wordsOf(q, off));
};
/* יש מכשירים בלי קול עברי. הרשימה נטענת לפעמים באיחור, ולכן רשימה ריקה לא נחשבת */
const voiceless = () => { const l = speechSynthesis.getVoices(); return l.length > 0 && !l.some(v => /^(he|iw)/i.test(v.lang)); };
const speakRow = () => SAYS ? `<button type="button" class="small link" data-do="speak">הקראת השאלה</button><button type="button" class="small link" data-do="aloud" aria-pressed="${aloud}">${aloud ? 'הפסקת ההקראה' : 'להקריא תמיד'}</button>` : '';
/* גלגלי הצלה. בהישרדות ההכפלה היא הגנה על הלב */
const helpRow = v => { const h = v.me.helps; if (!h) return ''; const guard = v.settings.mode === 'survive', on = h.on ? `<span class="boosted">${guard ? 'הלב מוגן בשאלה הזאת' : 'תשובה נכונה שווה כפול'}</span>` : '';
  return h.half || h.boost || on ? `<div class="row helps" role="group" aria-label="גלגלי הצלה">${h.half ? '<button class="small" data-do="help" data-v="half">חצי-חצי</button>' : ''}${h.boost ? `<button class="small" data-do="help" data-v="boost">${guard ? 'הגנה על הלב' : 'ניקוד כפול'}</button>` : ''}${on}</div>` : ''; };
function player(v) {
  const q = v.q, m = v.me, me = `<header class="top">${fruit(m.fruit)}<span class="grow">${esc(m.name)}${roomLine(v)}</span>${m.lives != null ? hearts(m.lives) : ''}${m.score != null && !v.survey && !v.quest ? `<span class="score" data-n="${m.score}">${m.score}</span>` : v.number && v.phase !== 'lobby' ? `<span>${v.number}/${v.total}</span>` : ''}</header>`;
  let b = '';
  if (m.status === 'wait') b = `<div class="mid">${fruit(m.fruit, 'happy')}<h1>מחכים לאישור</h1><p>המארח יכניס אתכם מיד.</p></div>`;
  else if (v.phase === 'lobby') b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>אתם בפנים!</h1>${m.team ? `<p class="team t${m.teamIndex}">אתם בקבוצת ${esc(m.team)}</p>` : ''}${v.settings.mode === 'classic' ? '' : `<div class="note"><b>${MODE[v.settings.mode][0]}</b><small>${MODE[v.settings.mode][1]}</small></div>`}${v.settings.pace === 'fast' && v.settings.mode !== 'together' && !v.survey ? '<p><b>המהירות נחשבת:</b> מי שעונה מהר מקבל יותר.</p>' : ''}${v.settings.helps ? `<p><b>גלגלי הצלה:</b> חצי-חצי${v.settings.mode === 'together' ? '' : v.settings.mode === 'survive' ? ' והגנה על הלב' : ' וניקוד כפול'}, פעם אחת במשחק.</p>` : ''}<p>המשחק מתחיל כשהמארח לוחץ.</p>${SAYS ? `<button class="small link" data-do="aloud" aria-pressed="${aloud}">${aloud ? 'הפסקת ההקראה' : 'להקריא לי כל שאלה'}</button>` : ''}${emotes(v)}<button class="link" data-do="leave">יציאה</button></div>`;
  else if (v.phase === 'second') b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>הזדמנות שנייה</h1><p>חוזרים על השאלות הקשות, ואפשר להרוויח עוד נקודות.</p></div>`;
  else if (v.phase === 'ready') b = unseen(clock(v)) + head(q) + intro;
  else if (v.phase === 'write') b = clock(v) + head(q) + `<form class="opt" data-form="lie"><label for="ta">${q.type === 'lie' ? 'המציאו תשובה שנשמעת אמיתית' : 'התשובה שלכם'}</label><input id="ta" class="write" dir="auto" maxlength="40" autocomplete="off" value="${esc(typed ?? m.answer ?? '')}"><button class="go">${m.answered ? 'עדכון' : 'שליחה'}</button></form><p style="text-align:center">${m.answered ? 'נשמר. אפשר לשנות עד שהזמן נגמר.' : q.type === 'lie' ? 'כל מי שיאמין לכם ייתן לכם נקודות.' : 'אחר כך כולם מצביעים.'}</p><div class="row" style="justify-content:center">${speakRow()}</div>`;
  else if (v.phase === 'active') {
    const speak = hearRow(q) + speakRow();
    b = clock(v) + head(q) + (m.lives === 0 ? '<p class="muted" style="text-align:center">ממשיכים לשחק! שתי תשובות נכונות ברצף מחזירות לב.</p>' : '') + (m.sure != null && !free(q) ? `<div class="seg sure" role="group" aria-label="כמה אתם בטוחים?">${SURE.map((t, i) => `<button data-do="sure" data-i="${i}" aria-pressed="${m.sure === i}">${t}<small>${SURE2[i]}</small></button>`).join('')}</div>` : '') + helpRow(v);
    if (q.type === 'pin') b += `<p class="muted" style="text-align:center">געו במקום הנכון בתמונה</p>${pinpic(q, { tap: 'pin', at: m.answer })}`;
    else if (q.type === 'order') { const cur = order.length ? order : m.answer || [], left = q.options.map((_, i) => i).filter(i => !cur.includes(i)); b += `<p class="muted" style="text-align:center">נגעו לפי הסדר. נגיעה נוספת מחזירה.</p><div class="slots">${cur.map((x, i) => `<button class="t${x}" data-do="unput" data-i="${x}"><b>${i + 1}</b>${esc(q.options[x])}</button>`).join('')}${left.map(x => `<button class="t${x}" data-do="put" data-i="${x}"><b></b>${esc(q.options[x])}</button>`).join('')}</div>`; }
    else if (writes(q)) b += `<form class="opt" data-form="write"><label for="ta">${q.type === 'number' ? 'המספר שלכם' : 'התשובה שלכם'}</label><input id="ta" class="write" ${q.type === 'number' ? 'inputmode="decimal" dir="ltr"' : 'dir="auto"'} maxlength="40" autocomplete="off" autocapitalize="none" value="${esc(typed ?? m.answer ?? '')}"><button class="go">${m.answered ? 'עדכון התשובה' : 'שליחה'}</button></form>`;
    else if (q.type === 'multi') { const on = order.length ? order : m.answer || []; b += `<p class="muted" style="text-align:center">יכולות להיות כמה תשובות נכונות. סמנו ושלחו.</p><div class="tiles">${q.options.map((o, i) => `<button class="tile t${i} ${on.includes(i) ? 'on' : ''}" data-do="tog" data-i="${i}" aria-pressed="${on.includes(i)}">${on.includes(i) ? '<b class="num">✓</b>' : mark(i)}<span dir="auto">${visualAnswer(q, o)}</span></button>`).join('')}</div><button class="go" data-do="sendMulti" ${on.length ? '' : 'disabled'}>${m.answered ? 'עדכון התשובה' : 'שליחה'}</button>`; }
    else b += `${q.type === 'pick' ? '<p class="muted" style="text-align:center">מצאו את התשובה האמיתית</p>' : q.type === 'vote' ? '<p class="muted" style="text-align:center">הצביעו לתשובה שהכי אהבתם</p>' : ''}<div class="tiles ${q.options.length > 4 ? 'many' : ''} ${visual(q) ? 'visual-odd' : ''}">${q.options.map((o, i) => q.off?.includes(i) ? '' : m.off?.includes(i) ? `<div class="tile gone" aria-hidden="true"></div>` : `<button class="tile t${i % 4} ${m.answer === i ? 'on' : ''}" data-do="answer" data-i="${i}" aria-pressed="${m.answer === i}" ${m.own === i ? 'disabled' : ''}>${mark(i % 4)}<span dir="auto">${visualAnswer(q, o)}${m.own === i ? '<small>שלכם</small>' : ''}</span></button>`).join('')}</div>`;
    b += `<div class="row" style="justify-content:center">${m.answered ? '<span style="text-align:center">התשובה נשמרה. אפשר לשנות עד שהשאלה נסגרת.</span>' : q.type === 'poll' ? '<span>התשובות מוצגות בלי שמות.</span>' : ''}${speak}</div>`;
  } else if (v.phase === 'reveal') {
    const l = m.last || {}, right = truth(q);
    b = `<div class="mid">${fruit(m.fruit, l.ok === false ? 'think' : 'wow')}<h1>${q.type === 'pick' && !l.ok && l.votes ? 'בלבלתם אותם!' : q.type === 'poll' ? 'תודה על הדעה' : free(q) ? l.votes ? `קיבלתם ${l.votes === 1 ? 'קול אחד' : l.votes + ' קולות'}!` : l.answered ? 'תודה שהצבעתם' : 'ממשיכים' : l.close && q.type === 'pin' ? 'קרוב מאוד!' : l.ok ? 'נכון!' : l.close ? 'הכי קרוב!' : l.answered ? 'כמעט' : 'לא הספקתם'}</h1>${v.quest ? '' : l.gain ? `<p class="ask gain"><span data-n="${l.gain}">${l.gain}</span> נקודות</p>` : ''}${l.lost ? `<p class="ask">ירדו ${l.lost} נקודות</p>` : ''}${l.heart ? `<p class="ask">${m.lives ? 'ירד לב אחד' : 'נגמרו הלבבות, אבל אפשר לחזור'}</p>` : l.back ? '<p class="ask">הלב חזר!</p>' : ''}${m.present ? `<p class="ask">קיבלתם מתנה: ${m.present} נקודות</p>` : ''}${q.type === 'pick' && l.votes ? `<p class="ask">${l.votes === 1 ? 'אחד האמין' : l.votes + ' האמינו'} לתשובה שלכם</p>` : ''}${l.twice ? '<p>ניקוד כפול!</p>' : l.saved ? '<p>ההגנה שמרה לכם על הלב</p>' : ''}${l.streak ? `<p>${l.streak} תשובות נכונות ברצף</p>` : ''}${right && !l.ok ? `<p class="ask">התשובה: <b><bdi>${esc(right)}</bdi></b></p>` : ''}</div>${m.chest ? m.chest.pick === null ? `<p class="ask">בחרו תיבה</p><div class="chests">${[0, 1, 2].map(i => `<button data-do="chest" data-i="${i}" aria-label="תיבה ${i + 1}">?</button>`).join('')}</div>` : `<div class="chests">${m.chest.box.map((c, i) => `<div class="${i === m.chest.pick ? 'on' : ''}">${prize(c)}</div>`).join('')}</div><p style="text-align:center">קיבלתם עוד ${m.chest.got} נקודות${m.chest.to ? `, וגם ${esc(m.chest.to)}` : ''}</p>` : ''}${q.type === 'pin' ? pinpic(q, { spot: q.spot, at: m.answer }) : ''}${v.quest ? starRow(v) : ''}${about(q)}${emotes(v)}${dare ? '<button class="go" data-do="dareNext">הלאה</button>' : ''}`;
  } else if (v.phase === 'board' && v.teams) b = `<div class="mid">${fruit(m.fruit)}<h1>${esc(m.team)}</h1></div>${teamRank(v)}${emotes(v)}`;
  else if (v.phase === 'board') b = `<div class="mid">${fruit(m.fruit)}<h1>${m.score} נקודות</h1><p>${m.gap ? `עוד ${m.gap} והגעתם לשלב הבא בטבלה` : 'אתם בראש!'}</p></div>`;
  else if (v.survey) b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>תודה ששיתפתם</h1></div>`;
  else if (v.teams) { const t = v.teams.find(t => t.i === m.teamIndex); b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>${t?.place === 1 ? v.teams.filter(x => x.place === 1).length > 1 ? 'תיקו!' : 'הקבוצה שלכם ניצחה!' : `${esc(m.team)}, מקום ${t?.place}`}</h1><p class="ask">תרמתם ${m.score} נקודות, ${na(m.right)}</p></div>${teamRank(v)}${emotes(v)}`; }
  else if (v.quest) b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>${v.quest.stars >= v.quest.target ? 'ניצחנו ביחד!' : 'כמעט הגענו!'}</h1>${starRow(v)}<p>עזרתם עם ${na(m.right)}</p></div>${emotes(v)}`;
  else b = `<div class="mid">${fruit(m.fruit, 'wow')}<h1>${m.place <= 3 ? `מקום ${m.place}!` : 'כל הכבוד!'}</h1><p class="ask">${m.score} נקודות, ${na(m.right)}</p>${m.fixed ? `<p>בסיבוב השני תיקנתם ${m.fixed === 1 ? 'שאלה אחת' : m.fixed + ' שאלות'} שפספסתם קודם.</p>` : ''}</div>${emotes(v)}`;
  return `<div class="phone">${me}${b}</div>`;
}

const strip = () => (hub && !draft && ['game', 'nick', 'out'].includes(screen) ? `<div class="demo"><button data-do="side" data-v="host" aria-pressed="${side === 'host'}">מסך המארח</button><button data-do="side" data-v="player" aria-pressed="${side === 'player'}">הטלפון שלי</button>${side === 'player' && hub.joined && view && view.phase !== 'ended' && !['ready', 'write', 'active'].includes(view.phase) ? '<button class="go" data-do="demoNext">המארח ממשיך</button>' : ''}</div>` : '') + (screen === 'home' ? shareBox() : '');
/* מעדכן את המסך במקום בלי לבנות אותו מחדש, כדי שאנימציות, פוקוס וגלילה לא יקפצו כשמישהו מצטרף או עונה */
const same = (a, b) => a.nodeName === b.nodeName && (a.id || '') === (b.id || '') && (a.dataset?.key || '') === (b.dataset?.key || '');
function morph(a, b) {
  /* הספרות של השעון ומספר שעוד רץ מתעדכנים לבד. החלפה שלהם כאן גרמה לריצוד */
  if (a.dataset && ('secs' in a.dataset || 'auto' in a.dataset || a.dataset.n != null && a.dataset.n === b.dataset.n)) return;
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
let asked = null, tally = 0; // השאלה והניקוד שכבר מוצגים בטלפון. מה שלא השתנה לא מונפש שוב
/* soft: התשובות נכנסות מתחת לשאלה שכבר על המסך, והיא לא זזה ולא נבנית מחדש */
function draw(fresh) {
  const soft = fresh === 'soft'; if (soft) { fresh = false; app.className = 'enter still'; }
  document.documentElement.dataset.theme = view?.settings?.theme || (screen === 'setup' ? opts.theme : 'sun');
  const f = document.activeElement?.id, sel = f && document.activeElement.selectionStart, html = strip() + S[screen]();
  if (fresh) { const text = view?.role === 'player' && screen === 'game' ? view.q?.text : null, still = text != null && text === asked; asked = text; app.className = ''; app.innerHTML = html; void app.offsetWidth; app.className = still ? 'enter still' : 'enter'; countUp(); }
  else { const t = document.createElement('template'); t.innerHTML = html; const next = document.createElement('main'); next.append(t.content); for (const { name, value } of app.attributes) next.setAttribute(name, value); morph(app, next); }
  const home = app.querySelector('.home'); if (home) home.inert = shareOpen;
  if (f && document.activeElement?.id !== f) { const e = document.getElementById(f); e?.focus(); try { if (sel != null) e.setSelectionRange(sel, sel); } catch { } }
  { const f = app.querySelector('.film [aria-pressed=true]'); if (f) { const p = f.parentElement; p.scrollLeft = f.offsetLeft - p.offsetLeft - p.clientWidth / 2 + f.offsetWidth / 2; p.scrollTop = f.offsetTop - p.offsetTop - p.clientHeight / 2; } }
  if (fresh && screen === 'game') scrollTo(0, 0);
  if (fresh) { fitTitle(); app.querySelector('.nick .pick [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  if (reading?.at != null) heard(reading.at); // ציור מחדש באמצע ההשמעה לא מוחק את הסימון
  heat(); tick();
}
/* בלי אינטרנט הגופן מתחלף ברחב יותר, ולכן מקטינים את הכותרת עד שהיא נכנסת */
function fitTitle() { const h = app.querySelector('.home h1:not([style*="72px"])'); if (!h) return; h.style.fontSize = ''; const w = innerWidth - 24; if (h.scrollWidth > w) h.style.fontSize = parseFloat(getComputedStyle(h).fontSize) * w / h.scrollWidth + 'px'; }
addEventListener('resize', fitTitle); document.fonts?.ready.then(fitTitle);
const go = s => { track.step(s); if (s === 'setup') heat.rest = 0; if (s !== 'home') shareOpen = false; screen = s; if (s === 'edit' && draft) draft.of ??= inAs; draw(true); scrollTo(0, 0); if (s === 'setup') { if (all().length) track.mark('quiz'); loadCloud(); } if (['setup', 'train'].includes(s)) loadBank(); };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
/* מספרים שרצים עד הערך הסופי */
function countUp() {
  const top = app.querySelector('.score[data-n]'), was = tally; if (top) tally = +top.dataset.n; else if (view?.phase === 'lobby') tally = 0;
  if (calm.matches) return; const from = e => e === top ? Math.min(was, +e.dataset.n) : 0, list = [...app.querySelectorAll('[data-n]')].filter(e => +e.dataset.n > from(e)), t0 = performance.now(); if (!list.length) return;
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / 700)), v = 1 - (1 - k) ** 3; for (const e of list) e.textContent = Math.round(from(e) + (e.dataset.n - from(e)) * v); if (k < 1 && list[0].isConnected) requestAnimationFrame(step); };
  step(t0); requestAnimationFrame(step);
}
/* תגובות שמרחפות על המסך הגדול */
function fly({ i, fruit: f }) {
  const box = document.getElementById('fly'); if (!Number.isInteger(i) || !EMOTES[i] || box.childElementCount > 40) return;
  const e = document.createElement('div'); e.innerHTML = fruit(f, 'wow'); e.append(EMOTES[i]); e.style.insetInlineStart = 4 + Math.random() * 84 + '%'; box.append(e); setTimeout(() => e.remove(), calm.matches ? 1500 : 3400);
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
  const q = v.q, say = { ready: q && `${count(v)}. ${q.text}`, reveal: v.phase === 'reveal' && (v.me?.last?.ok ? 'נכון!' : truth(q) ? 'התשובה הנכונה: ' + truth(q) : ''), second: 'סיבוב שני', ended: 'המשחק הסתיים' }[v.phase]; if (say) document.getElementById('say').textContent = say;
  awake(v.phase !== 'ended');
  if (v.role === 'player') { if (v.phase === 'reveal' && v.me.last?.ok) { burst(70, .4); buzz([30, 40, 60]); } if (v.phase === 'active') buzz(25); if (v.phase === 'ended' && (v.quest ? v.quest.stars >= v.quest.target : v.me.place <= 3) && !v.survey) burst(140, .4); }
  else if (v.phase === 'ended' && !v.survey && !v.remote) { const s = step; setTimeout(() => { if (step === s) { burst(180, .3); beep([[784, 0, .15], [1047, .13, .5]]); } }, calm.matches ? 0 : 2100); }
}
/* מה השעון מראה עכשיו: כמה נשאר, מתוך כמה, ואיפה מציגים */
const timing = () => {
  if (screen === 'couch') { const c = couch; return c?.span && c.open !== null && !c.shown ? { left: Math.min(c.span, c.held ?? Math.max(0, c.endsAt - Date.now())), full: c.span, big: true, held: c.held != null, key: 'c' + c.open + c.out.length } : null; }
  if (screen !== 'game' || !['ready', 'write', 'active'].includes(view?.phase) || !view.endsAt && view.paused == null) return null;
  const ready = view.phase === 'ready'; const full = view.span || view.q.seconds * 1000; return { ready, left: Math.min(full, view.paused ?? Math.max(0, view.endsAt - Date.now() - skew)), full, big: view.role === 'host' && !view.remote, held: view.paused != null, key: view.step };
};
let last = '';
function tick() {
  const wait = app.querySelector('[data-auto]'); if (wait) { const s = Math.ceil((view.autoAt - Date.now() - skew) / 1000), t = s > 0 && s <= 15 ? `ממשיכים לבד בעוד ${s}` : ''; if (wait.textContent !== t) wait.textContent = t; }
  const t = timing(), body = document.body.classList; if (!t) { body.remove('lasts'); last = ''; return; }
  const s = Math.ceil(t.left / 1000), part = Math.min(1, t.left / t.full), hot = !t.ready && s <= 5, warm = !t.ready && !hot && part <= 1 / 3;
  app.querySelectorAll('[data-clock]').forEach(e => { if (e.dataset.clock === 'ring') e.style.strokeDashoffset = 100 - 100 * part; else e.style.width = 100 * (e.dataset.clock === 'fill' ? 1 - part : part) + '%'; });
  app.querySelectorAll('.time').forEach(e => { e.classList.toggle('hot', hot); e.classList.toggle('warm', warm); });
  app.querySelectorAll('[data-secs]').forEach(e => { const n = t.ready ? '' : mmss(s); if (e.textContent !== String(n)) { e.textContent = n; if (view?.role !== 'player' && hot && !t.held) e.animate?.(calm.matches ? [] : [{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1.2)' }); } });
  body.toggle('lasts', t.big && hot && !t.held && s > 0);
  const now = t.key + ':' + s; if (now === last || t.held) return; const fresh = !last.startsWith(t.key + ':'); last = now; if (t.ready || fresh) return;
  /* כל שנייה פעם אחת: תקתוק שמתגבר, ספרות ענק בסוף, ורטט למי שעוד לא ענה */
  if (t.big) { if (s > 0 && s <= 10) beep([[s <= 5 ? 440 + 80 * (5 - s) : 330, 0, s <= 3 ? .16 : .07]]); if (s > 0 && s <= 3) boom(s); if (!s) { beep([[196, 0, .3], [147, .16, .45]]); if (t.key[0] === 'c') couchTime(); } }
  else if (view.role === 'player' && !view.me.answered) { if (s > 0 && s <= 3) buzz(25); if (s === 10 || s === 5) document.getElementById('say').textContent = `נותרו ${s} שניות`; }
}
const boom = n => { const e = document.getElementById('boom'); e.textContent = n; if (!calm.matches) e.animate?.([{ opacity: 0, transform: 'scale(.5)' }, { opacity: .3, transform: 'scale(1)', offset: .25 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 850, easing: 'ease-out' }); };
setInterval(tick, 100);

/* ---------- אתגר בקישור: החידון והתוצאות עוברים בתוך הקישור עצמו, בלי שרת ---------- */
const WHERE = { room: ['כל אחד בטלפון שלו', 'מסך גדול, קוד וטלפונים'], couch: ['מסך אחד, בלי טלפונים', 'קבוצות עונות בתורות מול אותו מסך'], dare: ['אתגר בקישור', 'שולחים לסבתא או לחברים, וכל אחד משחק מתי שנוח לו'] };
if (!WHERE[opts.where]) opts.where = 'room'; if (!Array.isArray(opts.couch) || opts.couch.length !== 4 || opts.couch.some(x => typeof x !== 'string')) opts.couch = [...TEAMS];
const HARD = { easy: ['קל', 'רמות א\' עד ג\'', 1, 3], mix: ['מעורב', 'מרמה א\' בשאלה הזולה עד רמה ו\' ביקרה', 1, 6], hard: ['קשה', 'רמות ד\' עד ו\'', 4, 6] };
const MAX_CATS = 6; // יותר עמודות לא נקראות בטלפון
opts.cats = (Array.isArray(opts.cats) ? Object.keys(SUBJ).filter(k => opts.cats.includes(k)) : Object.keys(SUBJ)).slice(0, MAX_CATS); if (!HARD[opts.hard]) opts.hard = 'mix'; if (![3, 4, 5].includes(opts.rows)) opts.rows = 4;
const HOME = () => (SITE || 'https://www.quizzo.co.il') + '/', b64 = u => { let t = ''; for (const c of u) t += String.fromCharCode(c); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const through = async (bytes, tr, max) => { const r = new Blob([bytes]).stream().pipeThrough(tr).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel(); throw new Error('גדול מדי'); } out.push(value); } return new Uint8Array(await new Blob(out).arrayBuffer()); };
const pack = async (quiz, scores) => {
  const slim = quiz.questions.map(q => Object.fromEntries(Object.entries(q).filter(([k, v]) => v !== '' && v !== undefined && !(k === 'options' && q.type === 'tf')))), raw = new TextEncoder().encode(JSON.stringify({ t: quiz.title, c: quiz.timed ? 1 : 0, q: slim, s: scores.slice(0, 12) }));
  const h = window.CompressionStream ? 'd=' + b64(await through(raw, new CompressionStream('deflate-raw'), 1e6)) : 'j=' + b64(raw); if (h.length > 12000) throw new Error('החידון ארוך מדי לקישור. נסו עד 25 שאלות'); return HOME() + '#' + h;
};
/* הקישור מגיע מבחוץ, ולכן החידון עובר את הבדיקה הרגילה וכל תוצאה נבדקת */
const unpack = async h => {
  if (h.length > 20000) throw new Error('ארוך'); if (h[0] === 'd' && !window.DecompressionStream) throw Object.assign(new Error('הדפדפן ישן מדי בשביל הקישור. עדכנו אותו, או פתחו את הקישור בטלפון אחר'), { say: true }); let u = Uint8Array.from(atob(h.slice(2).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (h[0] === 'd') u = await through(u, new DecompressionStream('deflate-raw'), 3e5);
  const j = JSON.parse(new TextDecoder().decode(u)), quiz = validateQuiz({ title: j.t, questions: (Array.isArray(j.q) ? j.q : []).map(q => ({ ...q, image: undefined })) }); exact(quiz); if (!quiz.questions.some(scores) || quiz.questions.some(q => ['open', 'pin'].includes(q.type))) throw new Error('סוג');
  quiz.timed = j.c === 1; return { quiz, scores: (Array.isArray(j.s) ? j.s : []).slice(0, 12).filter(x => x && typeof x.n === 'string' && /^[\p{L}\p{M}\p{N} '"׳״-]{2,14}$/u.test(x.n) && isLook(x.f) && Number.isInteger(x.s) && x.s >= 0 && x.s <= quiz.questions.length).map(({ n, f, s }) => ({ n, f, s })) };
};
const exact = q => { for (const x of q.questions) if (x.type === 'number') x.closest = false; return q; }; // משחקים לבד, אז אין "הכי קרוב"
const dareQuiz = () => { const q = clone(picked()), n = q.questions.length; q.questions = q.questions.filter(x => !x.image && !['open', 'pin'].includes(x.type)); if (!q.questions.some(scores)) throw new Error('לאתגר בקישור צריך לפחות שאלה אחת עם תשובה נכונה, בלי תמונה'); if (q.questions.length < n) toast(`${n - q.questions.length === 1 ? 'שאלה אחת' : n - q.questions.length + ' שאלות'} עם תמונה או פתוחות לא נכנסו לאתגר`); const out = exact(validateQuiz(q)); out.timed = opts.pace !== 'open'; if (opts.time) for (const x of out.questions) x.seconds = opts.time; return out; };
const shareLink = async (text, quiz, scores) => { const url = await pack(quiz, scores); if (navigator.share) try { return await navigator.share({ title: 'Quizzo', text, url }); } catch (e) { if (e.name === 'AbortError') return; } await copy(text + '\n' + url, 'הקישור הועתק. שלחו אותו בוואטסאפ'); };
const dareSend = () => { const q = dareQuiz(); return shareLink(`אתגר בשבילכם: "${q.title}". כמה תדעו?`, q, []); };
const dareRank = () => { const l = [...dare.scores].sort((a, b) => b.s - a.s); return l.length ? `<div class="rank">${l.map(x => `<div class="${x.n === dare.mine?.n ? 'me' : ''}">${fruit(x.f)}<span>${esc(x.n)}</span><span>${x.s}</span></div>`).join('')}</div>` : ''; };
function darePlay() {
  let me = null, quiet = true; const d = dare, room = new Engine.Room({ quiz: d.quiz, pin: '0', approve: false, names: 'free', pace: d.quiz.timed ? 'calm' : 'open', auto: false, second: false, emotes: false, schedule: (f, ms) => { const x = setTimeout(() => { if (dare === d) f(); }, ms); return () => clearTimeout(x); }, onChange: () => { if (!quiet && dare === d) show(); } });
  const show = () => { const v = room.view('player', me); if (v.phase === 'ended' && !d.mine) { d.of = d.quiz.questions.filter(scores).length; d.mine = { n: v.me.name, f: v.me.fruit, s: v.me.right }; track.end({ played: d.of, players: 1, pct: d.of ? 100 * v.me.right / d.of : null }); const old = d.scores.find(x => x.n === d.mine.n); d.scores = [...d.scores.filter(x => x.n !== d.mine.n), old && old.s > d.mine.s ? old : d.mine].sort((a, b) => b.s - a.s).slice(0, 12); } onView(v); };
  const step = () => { quiet = true; room.host('next'); quiet = false; show(); };
  me = room.join({ fruit: avatar(), name: nick.name }).id; delete d.mine; safely(() => track.begin({ place: 'dare', mode: '', ...tagOf(d.quiz) })); d.next = () => { if (room.phase === 'reveal') step(); };
  conn = { act(a, x) { try { if (a !== 'answer') return; quiet = true; try { room.answer(me, x); if (room.phase === 'active') room.host('next'); } finally { quiet = false; } show(); } catch (e) { toast(e.message); } }, close() { room.stop(); } }; step();
}
/* ---------- מסך אחד, בלי טלפונים: לוח מספרים, וקבוצות עונות בתורות ---------- */
const couchSave = () => { disk.set('couch', couch).catch(() => {}); draw(); }, couchWho = c => (c.turn + c.out.length) % c.teams.length, taps = q => q.type === 'choice' || q.type === 'tf';
/* לוח נושאים: עמודה לכל נושא, והרמה עולה עם הניקוד. במשבצת אחת הניקוד כפול, וזה מתגלה רק כשפותחים אותה */
const worthAt = (c, i) => c.board ? 200 * (i % c.board.rows + 1) : 1000;
function boardQuiz(list, cats, rows, hard, not = new Set()) {
  const [, , from, to] = HARD[hard], out = [], used = new Set();
  for (const s of cats) for (let r = 0; r < rows; r++) {
    const grade = Math.round(from + (to - from) * r / (rows - 1)), fit = shuffle(list.filter(q => q.subject === s && q.type === 'choice' && q.options.length > 2 && !used.has(q.text)));
    const q = fit.sort((a, b) => Math.abs(a.grade - grade) - Math.abs(b.grade - grade) || not.has(a.text) - not.has(b.text))[0]; if (!q) throw new Error(`אין מספיק שאלות ב${SUBJ[s]}`);
    used.add(q.text); const at = shuffle(q.options.map((_, i) => i)); out.push({ ...q, options: at.map(i => q.options[i]), correct: at.indexOf(q.correct), seconds: 30 });
  }
  const quiz = validateQuiz({ title: 'לוח נושאים', questions: out }), star = quiz.questions[rnd(out.length)]; star.points = 2; return quiz;
}
const couchTag = (quiz, board) => ({ place: board ? 'board' : 'couch', mode: '', ...tagOf(quiz) });
const couchNew = (quiz, more) => { setTimeout(() => safely(() => track.begin(couchTag(quiz, more?.board)))); const teams = opts.couch.slice(0, opts.couchN).map((n, i) => ({ name: n.trim() || TEAMS[i], score: 0 })); leaveAll(); kept2 = null; couch = { quiz, teams, turn: 0, open: null, done: [], out: [], dim: [], shown: false, won: null, mix: [], time: opts.pace === 'open' ? 'open' : opts.time, ...more }; go('couch'); couchSave(); awake(true); };
function couchStart() {
  const quiz = clone(picked()); quiz.questions = quiz.questions.filter(scores); if (!quiz.questions.length) throw new Error('בחידון הזה יש רק סקרים ושאלות פתוחות. למסך אחד צריך שאלות עם תשובה');
  couchNew(quiz);
}
const COUCH = {
  couchPick(d) { const c = couch, i = +d.i; if (c.open !== null || c.done.includes(i)) return; const q = c.quiz.questions[i]; Object.assign(c, { open: i, out: [], dim: [], shown: false, won: null, mix: shuffle(q.options.map((_, j) => j)) }); if (q.type === 'choice' && !opts.shuffle || q.type === 'tf') c.mix.sort((a, b) => a - b); if (q.type === 'order' && c.mix.length > 2 && c.mix.every((x, j) => x === j)) c.mix.push(c.mix.shift()); c.at = Date.now() + Engine.introMs(q.text); setTimeout(() => { if (couch === c && c.open === i && !c.shown && screen === 'couch') { draw('soft'); if (c.held == null && (sound || opts.aloud) && voiced(q)) playWords(c.mix.map((j, k) => [q.options[j], k])); } }, c.at - Date.now() + 20); couchClock(); beep(TUNE.ready); couchSave(); draw(true); if (c.board && q.points === 2) { burst(60, .4); toast('הפתעה! השאלה הזאת שווה כפול'); } if (opts.aloud) say({ text: q.text, options: voiced(q) ? [] : ['choice', 'tf', 'multi', 'order'].includes(q.type) ? c.mix.map(j => q.options[j]) : [] }); },
  couchTap(d) { const c = couch, q = c.quiz.questions[c.open], i = +d.i; if (c.shown || c.dim.includes(i)) return; if (c.held != null) return toast('השעון עצור. לחצו "ממשיכים"'); if (i === q.correct) return couchWin(); c.dim.push(i); c.out.push(couchWho(c)); beep([[220, 0, .2]]); if (c.out.length >= c.teams.length || c.dim.length >= q.options.length - 1) { c.shown = true; stopWords(); } else { couchClock(); toast(`לא נכון. עכשיו עונים: ${c.teams[couchWho(c)].name}, על חצי ניקוד`); } couchSave(); },
  couchShow() { couch.shown = true; couch.judge = true; couchSave(); }, couchYes() { couchWin(); }, couchNo() { couch.judge = false; couchSave(); }, couchMore() { const c = couch; c.span += 1e4; if (c.held != null) c.held += 1e4; else c.endsAt = Math.max(c.endsAt, Date.now()) + 1e4; couchSave(); },
  couchNext() { hush(); const c = couch; c.done.push(c.open); c.open = null; c.turn = (c.turn + 1) % c.teams.length; c.judge = false; couchSave(); draw(true); track.update({ played: c.done.length }); if (c.done.length === c.quiz.questions.length) { track.end({}); burst(180, .3); beep(TUNE.ended); } },
  async couchAgain() { const c = couch; if (c.board && !bank) await ask('list').catch(() => {}); if (couch !== c || !c.done.length) return; setTimeout(() => safely(() => { track.drop(); track.begin(couchTag(c.quiz, c.board)); })); if (c.board && bank) c.quiz = boardQuiz(bank.questions, c.board.cats, c.board.rows, c.board.hard, new Set(c.quiz.questions.map(q => q.text))); Object.assign(c, { done: [], open: null, turn: 0, shown: false }); c.teams.forEach(t => { t.score = 0; }); couchSave(); draw(true); },
  couchBack() { couch = kept2; kept2 = null; safely(() => track.resume(couchTag(couch.quiz, couch.board))); couch.at = 0; if (couch.open !== null && !couch.shown) couchClock(); go('couch'); awake(true); }, couchDrop() { return twice('couchDrop', 'לחצו שוב כדי למחוק את המשחק שנעצר', () => { kept2 = null; disk.set('couch', null).catch(() => {}); draw(); }); }, couchEnd() { const c = couch; if (c.done.length === c.quiz.questions.length || !c.done.length && c.open === null) { disk.set('couch', null).catch(() => {}); couch = null; } leaveAll(); go('setup'); }
};
/* לכל קבוצה שעון מלא. כשנגמר הזמן בשאלת בחירה התור עובר, ובשאלה בקול מוצגת התשובה */
const couchClock = () => { const c = couch, q = c.quiz.questions[c.open]; c.held = null; c.span = c.time === 'open' || c.time === undefined ? 0 : 1000 * (c.time || fixSecs(q.seconds)); c.endsAt = Date.now() + (!c.out.length && c.at > Date.now() ? c.at - Date.now() : 1000) + c.span; }; // השעון מתחיל כשהתשובות מופיעות
const couchPause = () => { const c = couch; if (c.held == null) { c.held = Math.max(0, c.endsAt - Date.now()); stopWords(); } else { c.endsAt = Date.now() + c.held; c.held = null; } couchSave(); };
const couchTime = () => { const c = couch; if (!taps(c.quiz.questions[c.open])) { toast('נגמר הזמן'); return COUCH.couchShow(); } c.out.push(couchWho(c)); if (c.out.length >= c.teams.length) { c.shown = true; stopWords(); toast('נגמר הזמן'); } else { couchClock(); toast(`נגמר הזמן. עכשיו עונים: ${c.teams[couchWho(c)].name}, על חצי ניקוד`); } couchSave(); };
const couchWin = () => { const c = couch, q = c.quiz.questions[c.open], t = couchWho(c), n = worthAt(c, c.open) * (q.points || 1) / (c.out.length ? 2 : 1); c.teams[t].score += n; c.won = { t, n }; c.shown = true; c.judge = false; stopWords(); untoast(); beep(TUNE.reveal); burst(60, .4); couchSave(); };
function couchView(c) {
  const q = c.open === null ? null : c.quiz.questions[c.open], who = q ? couchWho(c) : c.turn, end = c.done.length === c.quiz.questions.length, rank = [...c.teams.map((t, i) => ({ ...t, i }))].sort((a, b) => b.score - a.score);
  const top = `<header class="bar"><span class="grow">${esc(c.quiz.title)}</span><button class="small" data-do="sound" aria-pressed="${sound}">${sound ? 'צליל פועל' : 'צליל כבוי'}</button><button class="small" data-do="couchEnd">יציאה</button></header><div class="teambar">${c.teams.map((t, i) => `<div class="t${i} ${!end && !(q && c.shown) && i === who ? 'now' : ''}"><span>${esc(t.name)}</span><b>${t.score}</b></div>`).join('')}</div>`;
  if (end) return `<div class="stage">${top}<div class="show rays fin"><h1 class="huge" style="text-align:center;font-size:clamp(56px,9vw,120px)">${rank[1]?.score === rank[0].score ? 'תיקו!' : `${esc(rank[0].name)} ניצחו!`}</h1><div class="rank teams">${rank.map(t => `<div class="t${t.i}"><b class="num">${1 + rank.filter(x => x.score > t.score).length}</b><span>${esc(t.name)}</span><span>${t.score}</span></div>`).join('')}</div><div class="row" style="justify-content:center"><button class="go" data-do="couchAgain">משחק נוסף</button><button data-do="couchEnd">סיום</button></div></div></div>`;
  if (!q && c.board) { const { cats, rows } = c.board; return `<div class="stage">${top}<div class="show"><h1 class="ask-team">${esc(c.teams[c.turn].name)}, בחרו נושא וניקוד</h1><div class="topics" style="--cols:${cats.length};--rows:${rows}">${cats.map((s, k) => `<div class="col"><b>${SUBJ[s] || ''}</b>${Array.from({ length: rows }, (_, r) => { const i = k * rows + r, off = c.done.includes(i); return `<button class="t${k % 4}" data-do="couchPick" data-i="${i}" ${off ? 'disabled' : ''} aria-label="${SUBJ[s]}, ${worthAt(c, i)} נקודות${off ? ', כבר שיחקנו' : ''}">${off ? '' : worthAt(c, i)}</button>`; }).join('')}</div>`).join('')}</div></div></div>`; }
  if (!q) return `<div class="stage">${top}<div class="show"><h1 style="font-size:clamp(44px,7vw,90px);text-align:center">${esc(c.teams[c.turn].name)}, בחרו מספר</h1><div class="grid ${c.quiz.questions.length > 60 ? 'dense' : ''}">${c.quiz.questions.map((x, i) => `<button class="t${i % 4}" data-do="couchPick" data-i="${i}" ${c.done.includes(i) ? 'disabled' : ''}>${i + 1}${x.points === 2 && !c.done.includes(i) ? '<small>כפול</small>' : ''}</button>`).join('')}</div></div></div>`;
  if (!c.shown && c.at > Date.now()) return `<div class="stage">${top}<div class="show asking">${unseen(c.span ? ring(false) : noClock)}${head(q)}<div class="intro" role="status" aria-label="התשובות תכף מופיעות"><i class="run" style="animation-duration:${c.at - Date.now()}ms"></i></div></div></div>`;
  const opts4 = q.type === 'multi' || q.type === 'order' ? c.mix : taps(q) ? c.mix : [], says = q.type === 'order' ? q.options.join(', ') : q.type === 'typed' ? q.options[0] : q.type === 'number' ? num(q.correct) : q.type === 'multi' ? q.correct.map(i => q.options[i]).join(', ') : '';
  return `<div class="stage">${top}<div class="show ${c.shown ? '' : 'asking'}">${c.shown ? '' : c.span ? ring(c.held != null, `<button class="small" data-do="couchMore">עוד 10 שניות</button>`) : noClock}${head(q.type === 'pin' ? { ...q, image: '' } : q)}${q.type === 'pin' ? pinpic(q, { spot: c.shown && { ...q.correct, r: q.r } }) : ''}
    ${opts4.length ? `<div class="tiles ${visual(q) ? 'visual-odd' : ''}">${opts4.map((j, k) => taps(q) ? `<button class="tile t${k} ${c.shown ? j === q.correct ? 'on' + big(q.options[j]) : 'dim' : c.dim.includes(j) ? 'dim' : ''}" data-do="couchTap" data-i="${j}" ${c.shown || c.dim.includes(j) ? 'disabled style="opacity:1"' : ''}>${mark(k)}<span dir="auto">${visualAnswer(q, q.options[j])}</span></button>` : `<div class="tile t${k}">${mark(k)}<span dir="auto">${visualAnswer(q, q.options[j])}</span></div>`).join('')}</div>` : ''}
    ${c.shown && says ? `<div class="solved"><b dir="auto">${esc(says)}</b></div>` : ''}
    ${c.shown ? c.judge ? `<p class="ask">${esc(c.teams[who].name)} צדקו?</p><div class="row onward" style="justify-content:center"><button class="go" data-do="couchYes">צדקו</button><button data-do="couchNo">לא הפעם</button></div>` : `<p class="ask">${c.won && c.won.n ? `${esc(c.teams[c.won.t].name)} קיבלו ${c.won.n} נקודות` : 'הפעם בלי נקודות'}</p>${about(q)}<button class="go onward" data-do="couchNext">${c.done.length + 1 === c.quiz.questions.length ? 'לסיום' : 'חזרה ללוח'}</button>`
    : taps(q) ? `<p class="ask" style="font-size:26px">${esc(c.teams[who].name)} עונים${c.out.length ? ', על חצי ניקוד' : ''}</p>${hearRow(q) && `<div class="row" style="justify-content:center">${hearRow(q, true)}</div>`}` : `<p class="ask" style="font-size:26px">${esc(c.teams[who].name)} עונים בקול${q.type === 'pin' ? ' ומצביעים על המקום' : ''}</p><button class="go onward" data-do="couchShow">הצגת התשובה</button>`}</div></div>`;
}

/* ---------- פעולות ---------- */
const calmDown = () => { party++; const c = document.getElementById('party'); c.width = c.width; };
function showSide(s) { calmDown(); side = s; step = ''; hub.sub(s === 'host' ? 'player' : 'host', null); if (s === 'player' && !hub.joined) { view = null; meta.names = hub.settings.names; return go('nick'); } hub.sub(s, onView); }
async function openRoom(bots) {
  const quiz = clone(picked()); delete quiz.id; played = quiz;
  if (P2P && bots !== true) {
    if (screen === 'link') return; screen = 'link'; const b = app.querySelector('.dock [data-do=open]'); if (b) { b.textContent = 'פותחים חדר…'; b.setAttribute('aria-busy', 'true'); } setTimeout(() => screen === 'link' && go('link'), 150); // כשהחיבור מוכן עוברים ישר לחדר, בלי הבהוב של "מתחברים"
    const t0 = performance.now(); try { const c = await hostHere(quiz, opts); if (screen !== 'link') return c.close(); track.room(performance.now() - t0); conn = c; meta = { join: SITE, names: opts.names }; c.start(); } catch (e) { if (screen === 'link') go('setup'); throw e; }
    return;
  }
  if (DEMO) { hub?.stop(); hub = local(quiz, opts); meta = { join: hub.join, names: opts.names }; return showSide('host'); }
  const r = await call('rooms', { password, quiz, settings: opts }); meta = r; store.set('seat', { ...r, host: true }); conn = remote(r.pin, r.token, onView, gone);
}
const leaveAll = () => { hush(); naming = null; track.drop(); const solo = !!dare; if (couch && couch.done.length < couch.quiz.questions.length) kept2 = couch; dare = null; couch = null; awake(false); calmDown(); conn?.close(); door?.close(); hub?.stop(); conn = door = hub = view = null; padUrl = ''; swapOpen = false; if (!solo && role.is !== 'host') store.set('seat', null); role.is = ''; if (location.hash) history.replaceState(null, '', location.pathname); };
const swap = (q, type) => { if (['choice', 'multi', 'order', 'poll'].includes(q.type) && q.correct != null) q.was = q.correct; if ((type === 'open' || type === 'typed') && q.seconds === 20) q.seconds = type === 'open' ? 45 : 30; const from = q.type === 'pin' || q.type === 'open' ? q.was : q.correct; q.type = type; const one = Array.isArray(from) ? from[0] ?? 0 : Number.isInteger(from) && from >= 0 && from < 4 ? from : 0; delete q.r; q.correct = type === 'pin' ? null : type === 'number' ? '' : type === 'multi' ? [one] : one; if (type === 'tf') { q.keep = q.options; q.options = ['נכון', 'לא נכון']; q.correct = Math.min(q.correct ?? 0, 1); } else { if (q.keep) { q.options = q.keep; delete q.keep; } while (q.options.length < 4) q.options.push(''); if (type !== 'pin') q.correct ??= 0; } };
const cleanDraft = () => validateQuiz({ title: draft.title, questions: draft.questions.map(q => { const keep = q.options.map((o, i) => i).filter(i => q.options[i].trim()); const n = v => String(v ?? '').trim() === '' ? NaN : Number(String(v).replace(/,/g, '')); if (q.type === 'open' || q.type === 'pin') return { ...q, options: [] }; if (q.type === 'number') return { ...q, options: [], correct: n(q.correct), margin: String(q.margin ?? '').trim() ? n(q.margin) : 0 }; if (q.type === 'multi') return { ...q, options: keep.map(i => q.options[i]), correct: q.correct.map(i => keep.indexOf(i)).filter(i => i >= 0) }; return { ...q, options: keep.map(i => q.options[i]), correct: q.type === 'tf' ? q.correct : keep.indexOf(q.correct) }; }) });
/* ברשת ביתית בלי HTTPS אין navigator.clipboard, ולכן יש גם דרך ישנה */
const copy = async (t, ok) => {
  try { await navigator.clipboard.writeText(t); toast(ok); return true; } catch { }
  const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(e); e.select();
  let done = false; try { done = document.execCommand('copy'); } catch { } e.remove(); toast(done ? ok : 'ההעתקה נחסמה בדפדפן'); return done;
};
const blank = () => ({ type: 'choice', text: '', emoji: '', options: ['', '', '', ''], correct: 0, seconds: 20, explain: '', source: '' });

const padded = q => { const x = { ...blank(), ...q, options: [...q.options] }; if (x.type !== 'tf') while (x.options.length < 4) x.options.push(''); return x; };
const keepPick = () => { store.set('pick', pickq); draw(); }, shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = rnd(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const move = n => { const l = draft.questions, j = cur + n; [l[cur], l[j]] = [l[j], l[cur]]; cur = j; stash(); draw(); };
/* מקטינים את התמונה בדפדפן, כדי שתיטען מהר גם בטלפונים */
const shrink = async file => { let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('לא הצלחנו לפתוח את התמונה'); } for (let size = 960, k = .82; size > 200; size *= .8, k -= .06) { const f = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); const u = c.toDataURL('image/jpeg', Math.max(.5, k)); if (u.length < 150000) return u; } throw new Error('התמונה גדולה מדי'); };
/* פעולה שאי אפשר לבטל דורשת לחיצה שנייה. חלון אישור של הדפדפן היה מוציא ממסך מלא */
let armed = '', armT; const twice = (key, text, f) => { if (armed === key) { armed = ''; return f(); } armed = key; clearTimeout(armT); armT = setTimeout(() => { armed = ''; }, 4000); toast(text); };
const nq = n => n === 1 ? 'שאלה אחת' : n + ' שאלות', na = n => n === 1 ? 'תשובה נכונה אחת' : n + ' תשובות נכונות';
const DO = {
  shareOn() { shareCopied = false; shareOpen = true; draw(); app.querySelector('[data-do=shareOff]')?.focus(); },
  shareOff() { shareOpen = false; draw(); app.querySelector('[data-do=shareOn]')?.focus(); },
  async shareCopy() { shareCopied = await copy(SHARE_URL, 'הקישור הועתק'); draw(); app.querySelector('[data-do=shareCopy]')?.focus(); },
  roomOn(d, e) { naming = e.detail ? 'pointer' : 'keys'; roomDraft = view.label || ''; draw(); const i = document.getElementById('rn'); i.focus(); i.select(); },
  /* מי שעבד במקלדת חוזר לכפתור. אחרי עכבר או מגע המקשים חוזרים לנהל את המשחק */
  roomOff() { const keys = naming === 'keys'; naming = null; draw(); if (keys) app.querySelector('[data-do=roomOn]')?.focus(); },
  roomIdea(d) { roomSave(d.v); },
  async invite() { try { await navigator.share(invite(view)); } catch (e) { if (e.name !== 'AbortError') toast('השיתוף לא הצליח. אפשר להעתיק את הקישור'); } },
  async inviteCopy() { await copy(invite(view).url, 'הקישור לחדר הועתק. שלחו אותו למשתתפים'); },
  async shareNative() { if (!canNativeShare()) return toast('השיתוף דרך המכשיר לא זמין. אפשר להעתיק קישור'); try { await navigator.share(shareData); DO.shareOff(); } catch (e) { if (e.name !== 'AbortError') toast('השיתוף דרך המכשיר לא הצליח. אפשר לבחור שירות או להעתיק קישור'); } },
  account() { go('account'); }, joining() { joining = !joining; draw(true); }, reload() { cloudState = ''; draw(); return loadCloud(); },
  async moveIn() { if (moving) return; moving = true; draw(); let r; try { r = await moveIn(); } finally { moving = false; draw(); } const { n, bad } = r; toast(bad || `${n === 1 ? 'חידון אחד עבר' : n + ' חידונים עברו'} לחשבון`); },
  async signOut() { await Promise.all([...waiting.keys()].map(flushTimes)); await sending; await cloud.signOut(); inAs = ''; signedOut(); go('setup'); toast('יצאתם מהחשבון'); },
  deleteMe() { return twice('deleteMe', 'לחצו שוב כדי למחוק את החשבון ואת כל החידונים שבו. אי אפשר לבטל', async () => { await cloud.remove(); inAs = ''; signedOut(); go('setup'); toast('החשבון נמחק'); }); },
  times() { showTimes = !showTimes; draw(); }, jump(d) { const q = secsOf(d.w)[d.i]; q.seconds = jump(fixSecs(q.seconds), +d.by); d.w === 'set' ? keepTimes() : stash(); draw(); },
  sameTime(d) { const l = secsOf(d.w), n = fixSecs(l[d.i].seconds); l.forEach(q => { q.seconds = n; }); d.w === 'set' ? keepTimes() : stash(); draw(); toast(`כל השאלות: ${secsText(n)}`); },
  pause() { if (screen === 'couch') return couchPause(); act('pause'); }, plus() { act('more'); },
  home() { leaveAll(); go('home'); },
  async setup() { draft = null; if (!DEMO && !password) return go('login'); leaveAll(); if (!DEMO) live = (await call('host', { password })).rooms || []; go('setup'); },
  train() { go('train'); },
  async drill() { const { grade, subjects, topic, show } = pickq, list = DEMO ? fromBank(bank.questions, { grade, subjects, topic, show }, 10) : (await call('practice', { grade, subjects, topic, show, count: 10 })).questions; if (!list.length) throw new Error('אין שאלות לבחירה הזאת'); drill = { list: list.map(q => ({ ...q })), total: list.length, known: 0, first: 0, pick: null }; go('drill'); if (aloud) say(drill.list[0]); },
  try(d) { hush(); const q = drill.list[0]; drill.pick = +d.i; if (drill.pick === q.correct) { drill.known++; if (!q.again) drill.first++; buzz([30, 40, 60]); } else buzz(15); document.getElementById('say').textContent = drill.pick === q.correct ? 'נכון!' : 'התשובה הנכונה: ' + q.options[q.correct]; draw(); app.querySelector('[data-do=more]').focus(); },
  more() { const q = drill.list.shift(); if (drill.pick !== q.correct) { q.again = true; drill.list.push(q); } drill.pick = null; go('drill'); if (!drill.list.length) burst(120, .4); else if (aloud) say(drill.list[0]); },
  teams(d) { opts.teams = +d.v; store.set('opts', opts); draw(); }, theme(d) { opts.theme = d.v; store.set('opts', opts); draw(); },
  async rejoin(d) { const r = await call(`rooms/${d.pin}/host`, { password }), pad = !!d.pad; meta = r; played = null; store.set('seat', { ...r, host: true, pad }); conn = remote(r.pin, r.token, onView, gone, pad); },
  unpad() { leaveAll(); go('home'); }, music() { music = !music; store.set('music', music); draw(); }, again() { act('again'); }, team(d) { act('team', { id: d.id }); }, accept(d) { act('accept', { text: d.text }); },
  emote(d) { act('emote', +d.i); buzz(10); }, tog(d) { const on = order.length ? order : [...view.me.answer || []], i = on.indexOf(+d.i); if (i < 0) on.push(+d.i); else on.splice(i, 1); order = on; if (!on.length) view.me.answer = null; draw(); }, sendMulti() { act('answer', order.length ? order : view.me.answer); },
  choose(d) { chosen = d.id; draw(); }, pace(d) { opts.pace = d.v; store.set('opts', opts); draw(); }, time(d) { if (d.v === 'open') { if (opts.pace !== 'open') opts.speed = opts.pace; opts.pace = 'open'; } else { opts.time = +d.v; if (opts.pace === 'open') opts.pace = opts.speed || 'calm'; } store.set('opts', opts); draw(); },
  async topics() { if (!DEMO) await ask('list'); go('topics'); }, cat(d) { const on = new Set(opts.cats); if (!on.has(d.v) && on.size >= MAX_CATS) throw new Error(`בלוח יש מקום ל-${MAX_CATS} נושאים. כבו נושא אחד כדי להוסיף אחר`); on.has(d.v) ? on.delete(d.v) : on.add(d.v); opts.cats = Object.keys(SUBJ).filter(k => on.has(k)); store.set('opts', opts); draw(); },
  tough(d) { opts.hard = d.v; store.set('opts', opts); draw(); }, rows(d) { opts.rows = +d.v; store.set('opts', opts); draw(); },
  topicsGo() { const board = { cats: [...opts.cats], rows: opts.rows, hard: opts.hard }; couchNew(boardQuiz(bank.questions, board.cats, board.rows, board.hard), { board }); },
  back() { go('edit'); }, style(d) { pickq.style = d.v; keepPick(); }, async subject(d) { pickq.subjects = [d.v]; pickq.topic = pickq.show = ''; pickq.count = 10; if (d.v === 'odd') pickq.style = 'choice'; store.set('pick', pickq); await DO.bank(); },
  kind(d) { const q = blank(); swap(q, d.v); draft = { title: '', questions: [q] }; cur = 0; stash(); go('edit'); }, async bank() { if (!DEMO) await ask('list'); go('bank'); },
  grade(d) { pickq.grade = +d.i; keepPick(); }, pickChoice(d) { const select = document.getElementById(d.for); if (!select) return; select.value = d.v; select.dispatchEvent(new Event('input', { bubbles: true })); const menu = document.getElementById(d.for)?.closest('.choice-control')?.querySelector('details'); if (menu) { menu.open = false; menu.querySelector('summary').focus(); } }, subj(d) { const s = pickq.subjects, i = s.indexOf(d.v); if (i < 0) s.push(d.v); else if (s.length > 1) s.splice(i, 1); if (!s.includes('parasha')) pickq.topic = ''; if (!s.includes('media')) pickq.show = ''; keepPick(); },
  async compose() {
    const quiz = fromPick();
    if (draft) { draft.questions = [...draft.questions.filter(q => q.text.trim() || q.image), ...quiz.questions.map(padded)].slice(0, MAX_QUESTIONS); cur = draft.questions.length - 1; stash(); go('edit'); return toast('השאלות נוספו לחידון'); }
    chosen = await saveQuiz(quiz); go('setup'); toast('החידון מוכן. אפשר לערוך אותו או לפתוח חדר');
  },
  /* פותחים את הבחירה ועוצרים את השעון. ביטול ממשיך מאותה נקודה */
  async swapOn() { stopWords();
    if (!DEMO) { const r = await conn.act('bank'); if (!r) return; bank = { pending: [], ...bank, questions: r.questions }; checkTopic(); }
    if (view?.role !== 'host') return; swapOpen = true; act('hold', { on: true }); draw(); app.querySelector('[data-do=swapOff]')?.focus();
  },
  swapOff() { swapOpen = false; act('hold', { on: false }); draw(); app.querySelector('[data-do=swapOn]')?.focus(); },
  async swapGo() { const quiz = fromPick(), mid = !['lobby', 'ended'].includes(view.phase); swapOpen = false; calmDown(); if (played || !mid) played = mid ? { title: quiz.title, questions: [...played.questions, ...quiz.questions] } : quiz; await act('swap', { quiz }); draw(); },
  async yes(d) { await ask('approve', { ids: [d.id] }); draw(); }, async no(d) { await ask('reject', { ids: [d.id] }); draw(); }, async hide(d) { await ask('hide', { ids: [d.id] }); draw(); },
  who(d) { opts.who = opts.who === d.v ? '' : d.v; store.set('opts', opts); draw(); }, privacy() { go('privacy'); }, guide() { go('guide'); },
  film(d) { const box = document.getElementById('reel'); let v = box.querySelector('video'); if (!v) { track.mark('film'); v = document.createElement('video'); Object.assign(v, { controls: true, playsInline: true, preload: 'auto', src: film() }); v.onerror = () => { if (screen === 'guide') { draw(); toast('הסרטון לא נטען. בדקו את החיבור לאינטרנט ונסו שוב'); } }; box.replaceChildren(v); v.focus({ preventScroll: true }); }
    const jump = () => { v.currentTime = +d.t; }; v.readyState ? jump() : v.addEventListener('loadedmetadata', jump, { once: true }); v.play()?.catch(() => {}); box.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, count() { track.off = !track.off; draw(); toast(track.off ? 'המכשיר הזה לא נספר יותר' : 'תודה. המכשיר הזה נספר, בלי פרטים אישיים'); },
  open() { return opts.where === 'couch' ? couchStart() : opts.where === 'dare' ? dareSend() : openRoom(); }, where(d) { opts.where = d.v; store.set('opts', opts); draw(); }, couchN(d) { opts.couchN = +d.v; store.set('opts', opts); draw(); }, dropPick(d) { act('drop', { i: +d.i }); },
  pin(d, e, b) { act('answer', aimAt(e, b, view.me.answer)); buzz(15); }, aim(d, e, b) { const q = draft.questions[cur], r = b.querySelector('img').getBoundingClientRect(); q.correct = aimAt(e, b, q.correct); q.r ||= .1; q.ratio = r.height / r.width; stash(); draw(); },
  dareMe() { const q = dareQuiz(); leaveAll(); dare = { quiz: q, scores: [] }; go('dare'); }, dareNext() { dare.next(); }, dareShare() { return shareLink(`${dare.mine.n} ענה נכון על ${dare.mine.s} מתוך ${dare.of} בחידון "${dare.quiz.title}". מי מנצח?`.replace(' ענה נכון על', ':'), dare.quiz, dare.scores); }, dareAgain() { const d = dare; leaveAll(); dare = { quiz: d.quiz, scores: d.scores }; go('dare'); },
  ...COUCH, bots() { return openRoom(true); }, mode(d) { opts.mode = d.v; store.set('opts', opts); draw(); }, sure(d) { act('sure', +d.i); buzz(10); }, chest(d) { act('chest', +d.i); buzz([20, 30, 40]); },
  pad() { padUrl = conn.pad(); draw(); app.querySelector('[data-do=padoff]')?.focus(); }, padoff() { padUrl = ''; conn.pad(); draw(); app.querySelector('[data-do=pad]')?.focus(); },
  paste() { go('paste'); },
  backup, restore() { app.querySelector('[data-restore]').click(); },
  create() { if (!DEMO && !password) return go('login'); draft = null; go('start'); },
  tpl(d) { const t = Templates[d.i]; draft = { title: t.title, questions: t.questions.map(q => ({ ...blank(), ...clone(q) })) }; cur = 0; stash(); go('edit'); },
  edit(d) { const q = all().find(x => x.id === d.id); if (!q) return draw(); draft = clone(q); draft.questions = draft.questions.map(padded); cur = 0; go('edit'); },
  resume() { draft = myDraft(); cur = 0; draft ? go('edit') : go('setup'); }, forget() { return twice('forget', 'לחצו שוב כדי למחוק את הטיוטה', () => { store.set('draft', null); draw(); }); },
  cancel() { stash(); draft = null; go('setup'); },
  drop(d) { const q = all().find(x => x.id === d.id); if (!q) return draw(); return twice('drop' + q.id, `לחצו שוב כדי למחוק את "${q.title}"`, async () => { clearTimeout(waiting.get(q.id)?.t); waiting.delete(q.id); await sending; await dropQuiz(q.id); draw(); toast(`"${q.title}" נמחק`); }); },
  cur(d) { cur = +d.i; draw(); }, dup() { draft.questions.splice(cur + 1, 0, clone(draft.questions[cur])); cur++; stash(); draw(); }, unpic() { const q = draft.questions[cur]; delete q.image; if (q.type === 'pin') q.correct = null; draw(); },
  add() { if (draft.questions.length >= MAX_QUESTIONS) throw new Error(`עד ${MAX_QUESTIONS} שאלות בחידון`); const q = blank(); swap(q, draft.questions[cur].type); draft.questions.push(q); cur = draft.questions.length - 1; stash(); draw(); document.getElementById('tx' + cur).focus(); },
  del() { const q = draft.questions[cur]; return q.text?.trim() || q.image || q.explain?.trim() || q.type === 'number' && q.correct || q.options?.some(o => String(o).trim()) && q.type !== 'tf' ? twice('del' + cur, 'לחצו שוב כדי למחוק את השאלה', DO.delNow) : DO.delNow(); }, delNow() { draft.questions.splice(cur, 1); cur = Math.min(cur, draft.questions.length - 1); stash(); draw(); },
  up() { move(-1); }, down() { move(1); },
  async save() { if (draft.of && draft.of !== nowIn()) { seatMoved(); go('account'); throw new Error('החידון הזה שייך לחשבון. היכנסו אליו כדי לשמור'); } let q; try { q = cleanDraft(); } catch (e) { const n = /שאלה (\d+)/.exec(e.message); if (n) { cur = n[1] - 1; draw(); } throw e; } if (draft.id) q.id = draft.id; const id = await saveQuiz(q); store.set('draft', null); draft = null; chosen = id; go('setup'); toast(cloud?.me ? 'החידון נשמר בחשבון' : DEMO ? 'החידון נשמר בדפדפן הזה' : 'החידון נשמר בשרת'); },
  copy() { copy(JSON.stringify(cleanDraft(), null, 1), 'החידון הועתק'); },
  look(d) { look[lookTab] = +d.i; store.set('look', look); buzz(10); draw(); }, lookTab(d) { lookTab = d.v; draw(); }, dice() { look = { f: rnd(FRUITS.length), c: rnd(8), a: rnd(extras.length) }; store.set('look', look); buzz([15, 30, 15]); draw(); }, trait(d) { nick.trait = +d.i; draw(); },
  side(d) { showSide(d.v); }, demoNext() { if (view.phase === 'lobby') hub.act('host', 'approveAll'); hub.act('host', 'next', { from: view.step }); },
  next() { if (hub && view.phase === 'lobby') hub.act('host', 'approveAll'); act('next', { from: view.step }); }, end() { return twice('end', 'לחצו שוב כדי לסיים את המשחק', () => act('end')); }, lock() { act('lock', { on: !view.locked }); }, approveAll() { act('approveAll'); }, approve(d) { act('approve', { id: d.id }); }, kick(d) { const locks = !view.settings.approve && !view.locked; act('kick', { id: d.id }); toast(locks ? 'הוסר. החדר ננעל כדי שלא יחזרו' : 'הוסר מהחדר'); },
  async full() { try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { toast('הדפדפן חסם מסך מלא'); } },
  sound() { sound = !sound; if (!sound) stopWords(); store.set('sound', sound); draw(); },
  close() { return twice('close', 'לחצו שוב כדי לסגור ולמחוק את המשחק והדוח', DO.closeNow); }, async closeNow() { untoast(); if (conn) { const c = conn; conn = null; await c.act('close'); c.close(); } leaveAll(); go('setup'); },
  answer(d) { buzz(15); act('answer', +d.i); },
  put(d) { if (!order.length && view.me.answer) order = [...view.me.answer]; order.push(+d.i); if (order.length === view.q.options.length) act('answer', order); draw(); },
  unput(d) { order = (order.length ? order : view.me.answer).filter(x => x !== +d.i); if (!order.length) view.me.answer = null; draw(); },
  leave() { act('leave'); if (hub) { showSide('host'); } },
  hear() { if (screen === 'couch') { const c = couch, q = c.quiz.questions[c.open]; return void playWords(c.mix.map((j, k) => [q.options[j], k])); } const q = screen === 'drill' ? drill.list[0] : view.q; playWords(wordsOf(q, view?.me?.off)); },
  speak() { if (screen === 'drill') say(drill.list[0]); else say(view.q, view.me?.off); },
  aloud() { aloud = !aloud; store.set('aloud', aloud); draw(); if (!aloud) return hush(); if (voiceless()) toast('במכשיר הזה אין קול עברי. אפשר להוסיף אותו בהגדרות המכשיר'); DO.speak(); },
  help(d) { act('help', d.v); buzz([20, 30, 40]); }, easy(d) { const p = view.players.find(x => x.id === d.id); act('easy', { id: d.id }); if (p && !p.easy) toast(`${p.name}: פחות תשובות לבחירה, והמהירות לא נחשבת`); },
  async hard() { const idx = view.report.filter(r => !r.second && scores(r) && r.of && r.right / r.of < .7).map(r => r.q); await saveQuiz(validateQuiz({ title: ('חזרה: ' + played.title).slice(0, 60), questions: idx.map(i => played.questions[i]) })); toast('חידון החזרה נשמר ברשימה שלכם'); },
  /* קובץ CSV שנפתח ב-Excel. תא שמתחיל בסימן חישוב מקבל גרש, כדי שלא ירוץ כנוסחה */
  file() {
    const cell = x => { x = String(x ?? ''); if (/^[=+\-@\t]/.test(x) && isNaN(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; }, teams = view.settings.teams;
    const rows = [['משתתף', ...(teams ? ['קבוצה'] : []), 'מקום', 'ניקוד', 'נכונות', ...view.report.map((r, i) => `${i + 1}. ${r.text}${r.second ? ' (סיבוב שני)' : ''}`)], ...view.results.map(r => [r.name, ...(teams ? [TEAMS[r.team]] : []), r.place, r.score, r.right, ...r.marks.map(m => m === null ? '' : m ? 'נכון' : 'לא')]), ['אחוז נכונות', ...(teams ? [''] : []), '', '', '', ...view.report.map(r => !scores(r) || !r.of ? '' : Math.round(100 * r.right / r.of) + '%')]];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `Quizzo - ${view.title.replace(/[\\/:*?"<>|]/g, '')}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  csv() { copy(['משתתף\tנכונות\tניקוד', ...view.results.map(r => [r.name, r.right, r.score].join('\t')), '', 'שאלה\tענו נכון\tמתוך', ...view.report.map(r => [r.text, r.right, r.of].join('\t'))].join('\n'), 'הדוח הועתק. הדביקו בגיליון'); }
};
const run = async f => { try { await f(); } catch (e) { toast(e.message); if (e.status === 401) { password = ''; } } };
app.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { run(() => restoring && BUSY.has(b.dataset.do) ? wait() : DO[b.dataset.do](b.dataset, e, b)); if (e.detail && (screen === 'couch' || view?.role === 'host')) b.blur(); } }); // אחרי עכבר או מגע המקשים חוזרים לנהל את המשחק
app.addEventListener('click', e => { const label = e.target.closest('.choice-control>label'); if (label) { e.preventDefault(); label.parentElement.querySelector('details').open = true; } for (const menu of app.querySelectorAll('.choice-picker[open]')) if (!menu.contains(e.target) && menu !== label?.parentElement.querySelector('details')) menu.open = false; });
app.addEventListener('keydown', e => { // חצים ברשימת הבחירה
  const box = e.target.closest?.('.choice-picker[open]'); if (!box || !['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault();
  const list = [...box.querySelectorAll('[role=option]:not([hidden])')], at = list.indexOf(document.activeElement); list[at < 0 ? 0 : Math.max(0, Math.min(list.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
});
app.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const menu = e.target.closest('.choice-picker[open]'); if (menu) { menu.open = false; menu.querySelector('summary').focus(); } });
/* פרי שזז מתחת לעכבר עומד יוצר אירועי מעבר בעצמו. קופצים רק כשהעכבר באמת הגיע ממקום אחר */
let hopAt = '';
const hop = e => {
  const x = e.target.closest?.('.home .stall .fruit'); if (!x || x.classList.contains('hop')) return;
  if (e.type === 'pointerover') { const at = e.clientX + ',' + e.clientY; if (e.pointerType === 'touch' || x.contains(e.relatedTarget) || at === hopAt) return; hopAt = at; }
  boing([...x.parentElement.children].indexOf(x)); if (!calm.matches) x.classList.add('hop');
};
app.addEventListener('pointerover', hop); app.addEventListener('click', hop); app.addEventListener('animationend', e => { if (e.animationName === 'hop') e.target.classList.remove('hop'); });
app.addEventListener('click', e => { if (e.target.matches('.share-backdrop')) DO.shareOff(); });
/* זמן שהוקלד מתוקן לטווח כשיוצאים מהשדה */
app.addEventListener('change', e => { const t = e.target, d = t.dataset; if (d && 'restore' in d) { const file = t.files[0]; t.value = ''; if (file && restoring) wait(); else if (file) { restoring = true; run(() => restore(file)).finally(() => { restoring = false; }); } return; } if (!d?.secsof) return; if (restoring && d.secsof === 'set') { wait(); return draw(); } const q = secsOf(d.secsof)[d.i]; q.seconds = fixSecs(e.target.value || q.seconds); e.target.value = q.seconds; d.secsof === 'set' ? keepTimes() : stash(); draw(); });
app.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.classList.contains('choice-search')) { const query = t.value.trim().toLocaleLowerCase('he'); for (const option of t.parentElement.querySelectorAll('[data-label]')) option.hidden = !option.dataset.label.toLocaleLowerCase('he').includes(query); t.parentElement.querySelector('.choice-none').hidden = !!t.parentElement.querySelector('[data-label]:not([hidden])'); return; }
  if (t.id === 'rn') roomDraft = t.value; if (t.id === 'nm') nick.name = t.value; if (t.id === 'ta') typed = t.value; if (t.id === 'pin') { joinPin = t.value = t.value.replace(/\D/g, ''); if (joinPin.length === 6) run(FORMS.pin); }
  if (d.pick) { pickq[d.pick] = d.pick === 'count' ? +t.value : t.value; return keepPick(); }
  if (d.team) { opts.couch[d.team] = t.value; store.set('opts', opts); }
  if (d.opt) { if (d.opt === 'free') opts.names = t.checked ? 'free' : 'list'; else opts[d.opt] = t.checked; store.set('opts', opts); }
  if (draft && d.f === 'title') draft.title = t.value;
  if (d.secsof === 'set' && restoring) return wait();
  if (d.secsof && t.value) { secsOf(d.secsof)[d.i].seconds = d.secsof === 'set' ? fixSecs(t.value) : +t.value; if (d.secsof === 'set') keepTimes(); else stash(); return; }
  if (draft && d.q != null) { const q = draft.questions[d.q]; if (d.ok != null) q.correct = q.type === 'multi' ? t.checked ? [...q.correct, +d.ok] : q.correct.filter(x => x !== +d.ok) : +d.ok; else if (d.o != null) q.options[d.o] = t.value; else if (d.f === 'type') { swap(q, t.value); draw(); } else q[d.f] = ['points', 'seconds', 'r'].includes(d.f) ? +t.value : t.value; if (d.f === 'text') { const f = app.querySelector('.film [aria-pressed=true] span'); if (f) f.textContent = t.value || 'שאלה ריקה'; } }
  if (draft && 'img' in d && t.files[0]) return void run(async () => { const q = draft.questions[cur]; q.image = await shrink(t.files[0]); if (q.type === 'pin') q.correct = null; draw(); });
  if (draft) stash();
});
/* טבלה מגיליון: שאלה, תשובה נכונה, עד 3 שגויות, הסבר */
const fromTable = text => {
  const rows = []; let row = [''], quoted = false; // תא עם שורות או גרשיים מגיע מהגיליון בתוך מירכאות
  for (let i = 0; i < text.length; i++) { const c = text[i], cell = row[row.length - 1]; if (quoted) { if (c === '"' && text[i + 1] === '"') { row[row.length - 1] += '"'; i++; } else if (c === '"') quoted = false; else row[row.length - 1] += c === '\n' ? ' ' : c; } else if (c === '"' && cell === '') quoted = true; else if (c === '\t') row.push(''); else if (c === '\n') { rows.push(row); row = ['']; } else if (c !== '\r') row[row.length - 1] += c; }
  rows.push(row); const list = rows.map(r => r.map(c => c.trim())).filter(r => r[0] && !/^שאלה$/.test(r[0]));
  return { title: 'חידון מיובא', questions: list.map(([text, right, a, b, c, explain]) => { const wrong = [a, b, c].filter(Boolean), options = wrong.length ? shuffle([right, ...wrong]) : [right]; const digits = !wrong.length && /^\d[\d,]*(\.\d+)?$/.test(right || ''); if (digits) return { type: 'number', text, correct: +right.replace(/,/g, ''), closest: false, explain }; return { type: wrong.length ? 'choice' : 'typed', text, options, correct: wrong.length ? options.indexOf(right) : undefined, explain }; }) };
};
const FORMS = {
  async room() { roomSave(); },
  async account() {
    const f = app.querySelector('form'), b = f.querySelector('.go'), pass = document.getElementById('ps').value; mail = document.getElementById('em').value.trim(); if (b.disabled) return; b.disabled = true;
    try {
      if (!joining) await cloud.signIn(mail, pass); else if (!await cloud.signUp(mail, pass)) { joining = false; draw(true); return toast('שלחנו לכם אימייל. אשרו אותו, ואז היכנסו'); }
      inAs = cloud.me.id; track.send(true); signedOut(); cloudState = 'busy'; if (draft?.of && draft.of !== inAs) draft = null; let n = 0, bad = ''; try { ({ n, bad } = await moveIn()); } catch (e) { bad = e.message; }
      if (!cloud.me) throw new Error(bad);
      mail = ''; joining = false; go(draft ? 'edit' : 'setup'); toast(bad || (n ? `נכנסתם. ${n === 1 ? 'חידון אחד עבר' : n + ' חידונים עברו'} מהדפדפן לחשבון` : 'נכנסתם לחשבון'));
    } finally { b.disabled = false; }
  },
  async pin() { const p = joinPin.replace(/\D/g, '');
    if (P2P) { if (p.length !== 6) { document.getElementById('pin')?.focus(); throw new Error('הקוד הוא 6 ספרות'); } if (screen === 'link') return; go('link'); try { const t0 = performance.now(), g = await guest(p), i = await g.req({ op: 'info' }); if (screen !== 'link') return g.close(); track.join(performance.now() - t0); door = g; meta = i; joinPin = p; go('nick'); } catch (e) { if (!e.none) track.fail(); if (screen === 'link') { joinPin = ''; go('home'); } throw e; } return; }
    meta = await call('rooms/' + p); joinPin = p; go('nick'); },
  async join() { const d = { fruit: avatar(), trait: nick.trait, name: nick.name }; if (hub) { hub.joinMe(d); return showSide('player'); } if (P2P) { if (door.down) { door.close(); door = await guest(joinPin); } const r = await door.req({ op: 'join', ver: 3, d }); role.is = 'player'; door.token = r.token; store.set('seat', { pin: joinPin, token: r.token, at: Date.now() }); conn = door; door = null; return; } const r = await call(`rooms/${joinPin}/join`, d); store.set('seat', { pin: joinPin, token: r.token }); conn = remote(joinPin, r.token, onView, gone); },
  async login() { const p = document.getElementById('pw').value; const h = await call('host', { password: p }); live = h.rooms || []; library = h.mine || []; password = p; for (const q of store.get('quizzes', []).reverse()) await saveQuiz({ title: q.title, questions: q.questions }); store.set('quizzes', null); go('setup'); },
  async lie() { const raw = (typed ?? view.me.answer ?? '').toString().trim(); if (!raw) throw new Error('כתבו משהו'); act('lie', raw); buzz(15); },
  async dare() { darePlay(); },
  async write() { const raw = (typed ?? view.me.answer ?? '').toString().trim(); if (!raw) throw new Error('כתבו תשובה'); if (view.q.type === 'number') { const n = Number(raw.replace(/[,\s]/g, '')); if (!Number.isFinite(n)) throw new Error('כתבו מספר בלבד'); act('answer', n); } else act('answer', raw); buzz(15); },
  async paste() { const text = document.getElementById('js').value; let j; try { j = JSON.parse(text); } catch { if (!text.includes('\t')) throw new Error('הדביקו טבלה מגיליון, או חידון שהועתק מכאן'); j = fromTable(text); } chosen = await saveQuiz(validateQuiz(j)); go('setup'); }
};
/* שם שהוקלד לא הולך לאיבוד: לחיצה מחוץ לשדה שומרת אותו, לפני שהכפתור שנלחץ פועל */
app.addEventListener('click', e => { if (naming && view?.phase === 'lobby' && !e.target.closest('.room')) roomSave(); }, true);
app.addEventListener('keydown', e => { if (e.target.id === 'rn' && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); DO.roomOff(); } });
app.addEventListener('submit', e => { e.preventDefault(); run(() => FORMS[e.target.dataset.form]()); });
addEventListener('keydown', e => { if (swapOpen || padUrl || shareOpen) { if (e.key === 'Escape') { e.preventDefault(); swapOpen ? DO.swapOff() : padUrl ? DO.padoff() : DO.shareOff(); } else if (e.key === 'Tab') { const dialog = app.querySelector('[role=dialog]'); if (!dialog) return; const focusable = [...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')].filter(x => x.getClientRects().length), first = focusable[0], last = focusable.at(-1); if (first && (!dialog.contains(document.activeElement) || e.shiftKey && document.activeElement === first || !e.shiftKey && document.activeElement === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); } } return; } const b = e.target.closest?.('button.pinpic'); if (b && /^Arrow/.test(e.key)) { e.preventDefault(); return DO[b.dataset.do]({}, e, b); } if (view?.role === 'host' && screen === 'game' && (e.key === 'ArrowLeft' || e.key === ' ') && !e.target.closest('button,input,summary,select,textarea')) { e.preventDefault(); if (!e.repeat && view.phase !== 'ended') DO.next(); } });

/* ---------- התחלה: חזרה למשחק פתוח, קוד מה-QR, או מסך הבית ---------- */
const start = (h = location.hash.slice(1)) => {
  if (/^[dj]=/.test(h)) { go('link'); return run(async () => { try { dare = await unpack(h); go('dare'); } catch (e) { history.replaceState(null, '', location.pathname + location.search); go('home'); throw e.say ? e : new Error('הקישור לאתגר לא שלם. בקשו שישלחו אותו שוב'); } }); }
  const seat = DEMO && !P2P ? null : store.get('seat'), kept = P2P && store.get('room');
  if (P2P) {
    const pad = /^(\d{6})-(\w+)$/.exec(h); if (h) history.replaceState(null, '', location.pathname + location.search);
    if (pad) { go('link'); return run(async () => { try { const g = await guest(pad[1]), r = await g.req({ op: 'pad', key: pad[2] }); g.token = r.token; conn = g; role.is = 'player'; store.set('seat', { pin: pad[1], token: r.token, at: Date.now() }); } catch (e) { go('home'); throw e; } }); }
    const mineFirst = role.is ? role.is === 'player' : seat && (seat.at || 0) > (kept?.at || 0);
    if (kept && !(seat && mineFirst) && Date.now() - kept.at < 3 * 3600e3 && !/^\d{6}$/.test(h)) { go('link'); return run(async () => { try { const [state, quiz] = await Promise.all([disk.get('room'), disk.get('quiz')]); if (!state || !quiz) { disk.clear(); return go('home'); } state.room.quiz = quiz; const c = await hostHere(null, null, state); conn = c; played = quiz; meta = { join: SITE, names: state.room.settings.names }; c.start(); } catch (e) { go('home'); throw e; } }); }
    if (seat && (!/^\d{6}$/.test(h) || h === seat.pin)) { go('link'); return void guest(seat.pin, seat.token).then(g => { if (screen === 'link') conn = g; else if (screen === 'game') conn = g; else g.close(); }); }
    if (/^\d{6}$/.test(h)) { joinPin = h; go('home'); return run(FORMS.pin); }
    return go('home');
  }
  if (seat && (!/^\d{6}$/.test(h) || h === seat.pin)) { meta = seat; conn = remote(seat.pin, seat.token, onView, gone, seat.pad); draw(true); }
  else if (!DEMO && /^\d{6}$/.test(h)) { joinPin = h; draw(true); run(FORMS.pin); }
  else go(!DEMO && h === 'host' ? 'login' : 'home');
};
/* סריקת קוד כשהאתר כבר פתוח משנה רק את סוף הכתובת, בלי לטעון מחדש */
addEventListener('hashchange', () => {
  const h = location.hash.slice(1); if (!/^\d{6}(-\w+)?$|^[dj]=/.test(h)) return;
  if (view?.role === 'host' && !view.remote && view.phase !== 'ended') { history.replaceState(null, '', location.pathname + location.search); return toast('יש משחק פתוח בדף הזה. סיימו אותו לפני שמצטרפים לאחר'); }
  if (conn && view?.pin === h) return history.replaceState(null, '', location.pathname + location.search);
  if (h[1] === '=') { // קישור לאתגר לא מוציא ממשחק פעיל
    if (conn && !dare && view && view.phase !== 'ended') { history.replaceState(null, '', location.pathname + location.search); return toast('אתם באמצע משחק. סיימו אותו, ואז פתחו שוב את קישור האתגר'); }
    leaveAll(); draft = null; history.replaceState(null, '', '#' + h); return start(h);
  }
  leaveAll(); draft = null; start(h);
});
start();
disk.get('couch').then(c => { if (c?.quiz && Array.isArray(c.teams) && !couch && c.done.length < c.quiz.questions.length) { kept2 = c; if (screen === 'setup') draw(); } }).catch(() => {});
}
