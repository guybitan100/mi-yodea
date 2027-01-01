/* מנוע המשחק. קובץ אחד שרץ גם בשרת (Node) וגם בדפדפן (מצב הדגמה). אין בו תלות בזמן אמיתי או ברשת. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Engine = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const READY_MS = 3500, GRACE_MS = 700, SETTLE_MS = 3000, DOUBLE_MS = 700, MAX_PLAYERS = 150, POINTS = 1000, SECOND_POINTS = 500, MAX_IMAGE = 160000;
  /* כמה זמן השאלה מוצגת לפני שהשעון מתחיל לרדת: לפי אורך השאלה והתשובות, בין 2 ל-6 שניות */
  const leadMs = (text, options = []) => Math.min(6000, Math.max(2000, Math.round((1000 + 40 * [text, ...options].join('').length) / 500) * 500));
  /* כמה זמן השאלה לבד על המסך: 2 שניות, ועד 4 בשאלה ארוכה */
  const introMs = text => Math.min(4000, leadMs(text));
  const PACES = ['calm', 'fast', 'open']; // רגוע: כל תשובה נכונה שווה אותו דבר. מהיר: גם הזמן נחשב. פתוח: בלי שעון
  const FRUITS = ['רימון', 'תמר', 'זית', 'ענב', 'אתרוג', 'תפוח', 'אגוז', 'שקד', 'אריה', 'דוב', 'שועל', 'ארנב', 'חתול', 'ינשוף', 'פינגווין', 'רובוט'];
  /* דמות היא מספר אחד: סוג + 100 × צבע + 10000 × תוספת */
  const COLORS = 8, EXTRAS = 9, TIMES = [0, 10, 20, 30, 60];
  const isLook = n => Number.isInteger(n) && n >= 0 && n % 100 < FRUITS.length && Math.floor(n / 100) % 100 < COLORS && Math.floor(n / 10000) < EXTRAS;
  const TRAITS = ['מהיר', 'סקרן', 'שמח', 'חכם', 'אמיץ', 'נחמד', 'זריז', 'מתוק', 'רענן', 'חרוץ', 'עליז', 'נבון', 'יצירתי', 'חייכן', 'חמוד'];
  const TYPES = ['choice', 'tf', 'multi', 'order', 'typed', 'number', 'poll', 'open', 'pin'];
  const THEMES = ['sun', 'sea', 'mint', 'rose'], TEAMS = ['הרימונים', 'התמרים', 'הזיתים', 'הענבים'], EMOTES = ['👏', '😂', '🤯', '❤️'];
  /* מצבי משחק. בהישרדות ובמסע משותף אין קבוצות */
  const MODES = ['classic', 'survive', 'together', 'treasure', 'sure', 'bluff'], LIVES = 3, HELPS = { half: 1, boost: 1 };
  const SURE = [[.5, 0], [1, .3], [1.5, .8]]; // מנחש, די בטוח, בטוח: [כמה מרוויחים, כמה מפסידים] מתוך הניקוד של השאלה
  const CHESTS = [['plus', .1], ['plus', .3], ['plus', .3], ['plus', .5], ['double', 1], ['gift', .3]];
  const MORE_MS = 10000, MAX_SECS = 600; // הזמן המרבי לשאלה, 10 דקות
  const AUTO_MS = 60000, MAX_QUESTIONS = 800; // 100 שאלות מכל אחד משמונת הנושאים
  const PICKS = { lie: 8, open: 12 }; // כמה תשובות כתובות מוצגות לבחירה
  const FREE = ['poll', 'open'], scores = r => !FREE.includes(r.type); // בסקר ובשאלה פתוחה אין תשובה נכונה
  const near = (a, b) => { // האם ההבדל הוא אות אחת: הוספה, השמטה או החלפה
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  };
  const plain = t => String(t).trim().normalize('NFC').replace(/^-(?=\d)/, '\u2212').replace(/(\d)\.(?=\d)/g, '$1\u00b7').replace(/[\u0591-\u05C7\u200e\u200f\u2066-\u2069"'׳״`.,!?]/g, '').replace(/[-־–\s]+/g, ' ').trim().toLowerCase();
  /* תשובה כתובה: ניקוד, גרשיים ורווחים לא נחשבים. בעברית, במילים של 6 אותיות ומעלה, סולחים על טעות של אות אחת */
  const matches = (given, list) => { const g = plain(given); return !!g && list.some(x => { const w = plain(x); return g === w || (/^[א-ת ]{6,}$/.test(w) && near(g, w)); }); };

  const PARSHIOT = 'בראשית,נח,לך לך,וירא,חיי שרה,תולדות,ויצא,וישלח,וישב,מקץ,ויגש,ויחי,שמות,וארא,בא,בשלח,יתרו,משפטים,תרומה,תצוה,כי תשא,ויקהל,פקודי,ויקרא,צו,שמיני,תזריע,מצורע,אחרי מות,קדושים,אמור,בהר,בחוקותי,במדבר,נשא,בהעלותך,שלח,קרח,חוקת,בלק,פינחס,מטות,מסעי,דברים,ואתחנן,עקב,ראה,שופטים,כי תצא,כי תבוא,נצבים,וילך,האזינו,וזאת הברכה'.split(','); // לפי סדר התורה
  /* חמישה חומשים. בחירה של ספר שלם נשמרת כמו פרשה, עם המילה "ספר" לפני השם, כי לכל ספר יש גם פרשה באותו שם */
  const BOOKS = {}; [['בראשית', 0, 12], ['שמות', 12, 23], ['ויקרא', 23, 33], ['במדבר', 33, 43], ['דברים', 43, 54]].forEach(([n, a, b]) => { BOOKS['ספר ' + n] = PARSHIOT.slice(a, b); });
  const isBook = t => Object.hasOwn(BOOKS, t), bookOf = t => isBook(t) ? t : Object.keys(BOOKS).find(b => BOOKS[b].includes(t)) || '', inTopic = (t, topic) => isBook(topic) ? BOOKS[topic].includes(t) : t === topic;
  /* הסדרות והיוצרים שאפשר לבחור במדיה. הסדרה של שאלה שמורה ב-topic שלה */
  const SHOWS = ['שקשוקה', 'כראמל', 'לבד בבית', 'קופה ראשית', 'שכונת חיים', 'כן, הסגנית', 'משפחת טרסוב', 'משפחת ליופריו', 'דילן דרור', 'סולטיז', 'דוד חיים', 'בני מצווה'];
  /* במדיה אין משמעות לרמה: מי שמכיר את הסדרה יודע. לכן שאלות מדיה נבחרות מכל הרמות יחד */
  const leveled = s => s !== 'media';
  /* בחירת שאלות מהמאגר. בלי פרשה: רק הכיתה שנבחרה. כשנבחרה פרשה, כל שאלותיה מתאימות, מכל הכיתות. במדיה רק הסדרה קובעת */
  const inPick = (q, { grade, subjects, topic, show }) => subjects.includes(q.subject) && (topic && q.subject === 'parasha' ? inTopic(q.topic, topic) : !leveled(q.subject) ? !show || q.topic === show : q.grade === grade);
  /* מהכיתה הקרובה לרחוקה, ואקראי בתוך אותו מרחק. בלי rand הסדר בתוך אותו מרחק נשאר כמו שהוא */
  const nearest = (list, grade, rand) => {
    const l = [...list]; if (rand) for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    const far = q => leveled(q.subject) ? Math.abs(q.grade - grade) : 0; return l.sort((a, b) => far(a) - far(b));
  };
  /* even: מחלקים שווה בין הנושאים. כשנבחרה פרשה או מדיה מחלקים כך תמיד, כדי ששאלות מכיתות אחרות לא יידחקו על ידי שאר הנושאים */
  const fromBank = (list, pick, count, even, rand = Math.random) => {
    const fits = list.filter(q => inPick(q, pick));
    if (!even && !(pick.topic && pick.subjects.includes('parasha')) && pick.subjects.every(leveled)) return nearest(fits, pick.grade, rand).slice(0, count);
    const piles = [...new Set(pick.subjects)].map(s => nearest(fits.filter(q => q.subject === s), pick.grade, rand)), out = [];
    while (out.length < count && piles.some(p => p.length)) for (const p of piles) if (p.length && out.length < count) out.push(p.shift());
    return out;
  };

  /* count שאלות מכל נושא: קודם הרמה שנבחרה, וכשהיא נגמרת הרמות הקרובות. ספר שנבחר נשאר רק הוא, פרשה מושלמת מהפרשות הקרובות באותו ספר, וסדרה שנבחרה נשארת רק היא. הנושאים מתחלפים לפי התור */
  const perTopic = (list, pick, count, rand = Math.random) => {
    const book = pick.topic && bookOf(pick.topic), at = PARSHIOT.indexOf(pick.topic), off = q => Math.abs(PARSHIOT.indexOf(q.topic) - at);
    const pile = s => {
      if (s === 'media' && pick.show) return nearest(list.filter(q => q.subject === s && q.topic === pick.show), pick.grade, rand);
      if (s !== 'parasha' || !pick.topic) return nearest(list.filter(q => q.subject === s), pick.grade, rand);
      const l = nearest(list.filter(q => q.subject === s && (q.topic === pick.topic || book && inTopic(q.topic, book))), pick.grade, rand); return isBook(pick.topic) || !book ? l : l.sort((a, b) => off(a) - off(b));
    };
    const seen = new Set(), piles = [...new Set(pick.subjects)].map(s => pile(s).filter(q => !seen.has(q.text) && seen.add(q.text)).slice(0, count)), out = [];
    for (let i = 0; i < count; i++) for (const p of piles) if (p[i]) out.push(p[i]);
    return out;
  };

  class GameError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
  const fail = (code, msg) => { throw new GameError(code, msg); };
  const str = (v, max, what, optional) => {
    if (v == null && optional) return '';
    if (typeof v !== 'string') fail('bad_quiz', what + ': חסר טקסט');
    v = v.trim();
    if (!v && !optional) fail('bad_quiz', what + ': חסר טקסט');
    if (v.length > max) fail('bad_quiz', what + ': ארוך מ-' + max + ' תווים');
    return v;
  };

  /* מחזיר עותק נקי של החידון, או זורק שגיאה בעברית שאפשר להציג למארח */
  function validateQuiz(raw, max = MAX_QUESTIONS) {
    if (!raw || typeof raw !== 'object') fail('bad_quiz', 'החידון לא תקין');
    const title = str(raw.title, 60, 'שם החידון');
    if (!Array.isArray(raw.questions) || !raw.questions.length) fail('bad_quiz', 'צריך לפחות שאלה אחת');
    if (raw.questions.length > max) fail('bad_quiz', `עד ${max} שאלות בחידון`);
    const questions = raw.questions.map((q, i) => {
      const at = 'שאלה ' + (i + 1);
      if (!q || !TYPES.includes(q.type)) fail('bad_quiz', at + ': סוג לא מוכר');
      const out = {
        type: q.type, text: str(q.text, 160, at), emoji: str(q.emoji, 40, at, true),
        seconds: Math.min(MAX_SECS, Math.max(5, Math.round(Number(q.seconds)) || 20)),
        explain: str(q.explain, 240, at + ', הסבר', true), source: str(q.source, 60, at + ', מקור', true)
      };
      if (q.points === 2 && !FREE.includes(q.type)) out.points = 2;
      if (q.image) {
        if (typeof q.image !== 'string' || q.image.length > MAX_IMAGE || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(q.image)) fail('bad_quiz', at + ': התמונה לא תקינה או גדולה מדי');
        out.image = q.image;
      }
      if (q.type === 'open') out.options = [];
      else if (q.type === 'pin') {
        const c = q.correct || {}, num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
        if (!out.image) fail('bad_quiz', at + ': צריך להוסיף תמונה');
        if (!num(c.x, 0, 1) || !num(c.y, 0, 1)) fail('bad_quiz', at + ': סמנו בתמונה את המקום הנכון');
        out.options = []; out.correct = { x: c.x, y: c.y }; out.r = num(q.r, .03, .3) ? q.r : .1; out.ratio = num(q.ratio, .1, 10) ? q.ratio : 1; // רדיוס ביחידות של רוחב התמונה, וגובה חלקי רוחב
      }
      else if (q.type === 'tf') { out.options = ['נכון', 'לא נכון']; }
      else if (q.type === 'number') {
        out.options = []; out.correct = q.correct; out.margin = q.margin || 0; out.closest = q.closest !== false; // האם הכי קרוב מקבל חצי כשאף אחד לא דייק
        if (typeof q.correct !== 'number' || !(q.correct >= 0 && q.correct <= 1e12)) fail('bad_quiz', at + ': צריך לכתוב מספר נכון, 0 ומעלה');
        if (typeof out.margin !== 'number' || !(out.margin >= 0 && out.margin <= 1e12)) fail('bad_quiz', at + ': הסטייה המותרת לא תקינה');
      } else if (q.type === 'typed') {
        if (!Array.isArray(q.options) || !q.options.length || q.options.length > 4) fail('bad_quiz', at + ': צריך תשובה אחת לפחות, ועד 4 נוסחים');
        out.options = q.options.map((o, j) => str(o, 40, at + ', נוסח ' + (j + 1)));
        if (out.options.some(o => !plain(o))) fail('bad_quiz', at + ': התשובה צריכה לכלול אותיות או ספרות');
      }
      else if (!['number', 'typed'].includes(q.type)) {
        if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) fail('bad_quiz', at + ': צריך 2 עד 4 תשובות');
        out.options = q.options.map((o, j) => str(o, 70, at + ', תשובה ' + (j + 1)));
        if (new Set(out.options).size !== out.options.length) fail('bad_quiz', at + ': יש שתי תשובות זהות');
      }
      if (q.type === 'choice' || q.type === 'tf') {
        if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= out.options.length) fail('bad_quiz', at + ': לא סומנה תשובה נכונה');
        out.correct = q.correct;
      }
      if (q.type === 'multi') {
        const c = Array.isArray(q.correct) ? [...new Set(q.correct)].sort() : [];
        if (!c.length || !c.every(x => Number.isInteger(x) && x >= 0 && x < out.options.length)) fail('bad_quiz', at + ': לא סומנו תשובות נכונות');
        out.correct = c;
      }
      return out;
    });
    return { title, questions };
  }

  const ROOM_NAME = 30; // תווים בשם החדר
  class Room {
    constructor(opts) {
      this.quiz = validateQuiz(opts.quiz, opts.max_questions); this.base = 0; // base: השאלה הראשונה של הנושא הנוכחי
      this.settings = { approve: opts.approve !== false, names: opts.names === 'free' ? 'free' : 'list',
        pace: PACES.includes(opts.pace) ? opts.pace : 'calm', time: TIMES.includes(opts.time) ? opts.time : 0, auto: opts.auto !== false, board: opts.board === true, second: opts.second !== false,
        teams: [2, 3, 4].includes(opts.teams) ? opts.teams : 0, shuffle: opts.shuffle === true, emotes: opts.emotes !== false, theme: THEMES.includes(opts.theme) ? opts.theme : 'sun', mode: MODES.includes(opts.mode) ? opts.mode : 'classic', helps: opts.helps === true };
      const s = this.settings; if (['survive', 'together', 'bluff'].includes(s.mode)) s.teams = 0; if (s.mode === 'survive' || s.mode === 'bluff') s.second = false; if (s.mode === 'bluff') s.helps = false; if (s.mode === 'together') { s.board = false; if (s.pace === 'fast') s.pace = 'calm'; }
      this.max = Math.min(MAX_PLAYERS, opts.max || MAX_PLAYERS);
      this.pin = opts.pin; this.imageUrl = opts.imageUrl;
      this.now = opts.now || Date.now;
      this.rand = opts.rand || Math.random;
      this.schedule = opts.schedule || ((fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); });
      this.onChange = opts.onChange || (() => {});
      this.players = new Map(); this.seq = 0; this.label = '';
      this.phase = 'lobby'; this.index = -1; this.locked = false; this.over = false; this.report = [];
      this.startsAt = this.endsAt = 0; this.picks = null; this.span = 0; this.lead = 0; this.paused = null; this.cancel = null; this.autoAt = 0; this.holding = this.froze = false;
      this.touched = this.now(); this.onEmote = opts.onEmote || (() => {}); this.deal();
    }
    mix(list) { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; }
    deal() { this.queue = this.quiz.questions.map((_, i) => i).slice(this.base); this.first = this.queue.length; if (this.settings.shuffle) this.mix(this.queue); }
    /* משחק נוסף עם אותם משתתפים, מאפס */
    again() {
      if (this.phase !== 'ended') return;
      this.phase = 'lobby'; this.index = -1; this.report = []; this.over = false; this.deal();
      for (const p of this.players.values()) Object.assign(p, { score: 0, right: 0, answer: null, lie: null, last: null, missed: new Set(), fixed: 0, streak: 0, marks: [], lives: LIVES, sure: 0, chest: null, present: null, helps: { ...HELPS }, off: [], boost: false, used: [] });
    }
    /* עוברים לנושא אחר בכל רגע, עם אותם משתתפים. באמצע משחק הניקוד והדוח נשמרים, ושאלה שעוד לא נחשפה מתבטלת */
    swap(raw) {
      const quiz = validateQuiz(raw); this.holding = this.froze = false;
      if (this.phase === 'lobby' || this.phase === 'ended') { this.quiz = quiz; this.base = 0; if (this.phase === 'ended') this.again(); else this.deal(); return this.changed(); }
      if (this.phase === 'reveal') this.openChests(); else if (this.phase === 'active') this.refund();
      this.stop(); const cut = ['ready', 'write', 'active'].includes(this.phase) ? this.index : this.index + 1, from = this.quiz.questions.length, next = quiz.questions.map((_, i) => from + i);
      if (this.settings.shuffle) this.mix(next);
      this.quiz = { title: quiz.title, questions: [...this.quiz.questions, ...quiz.questions] }; this.base = from;
      this.queue = [...this.queue.slice(0, cut), ...next]; this.first = this.queue.length; this.index = cut - 1; this.openQuestion();
    }
    /* המנהל יכול לקבוע זמן אחד לכל השאלות. 0 משאיר את הזמן של כל שאלה */
    get secs() { return this.settings.time || this.q.seconds; }
    get q() { return this.quiz.questions[this.queue[this.index]]; }
    get isSecond() { return this.index >= this.first; }
    active() { return [...this.players.values()].filter(p => p.status === 'in'); }
    /* only: מזהה משתתף שרק הוא והמארח צריכים עדכון. חוסך שידור לכל הכיתה על כל תשובה */
    changed(only) { if (!this.over) this.touched = this.now(); this.over = this.phase === 'ended'; // אחרי הסיום הספירה למחיקה לא מתחילה מחדש
      this.onChange(this, only); }
    after(ms, fn) { this.autoAt = 0; if (this.cancel) this.cancel(); this.cancel = this.schedule(() => { this.cancel = null; fn(); }, ms); }
    /* המארח לא המשיך תוך דקה: ממשיכים לבד. כשאף משתתף לא מחובר מחכים */
    linger() {
      if (this.holding || !this.settings.auto || !['reveal', 'board', 'second'].includes(this.phase)) return;
      this.after(AUTO_MS, () => this.active().some(p => p.connected) ? this.next() : this.linger()); this.autoAt = this.now() + AUTO_MS;
    }
    stop() { this.autoAt = 0; if (this.cancel) this.cancel(); this.cancel = null; }

    join({ fruit, trait, name }) {
      if (this.phase === 'ended') fail('ended', 'המשחק כבר נגמר');
      if (this.locked) fail('locked', 'החדר נעול. בקשו מהמארח לפתוח אותו');
      const live = [...this.players.values()].filter(p => p.status !== 'out');
      if (live.length >= this.max) fail('full', 'החדר מלא');
      if (!isLook(fruit)) fail('bad_name', 'בחרו דמות');
      let label;
      if (this.settings.names === 'free') {
        label = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
        if (!/^[\p{L}\p{M}\p{N} '"׳״-]{2,14}$/u.test(label)) fail('bad_name', 'שם של 2 עד 14 אותיות');
      } else {
        if (!Number.isInteger(trait) || !TRAITS[trait]) fail('bad_name', 'בחרו כינוי');
        label = FRUITS[fruit % 100] + ' ' + TRAITS[trait];
      }
      if (live.some(p => p.name === label)) fail('taken', 'הכינוי הזה כבר תפוס. בחרו אחר');
      const p = {
        id: 'p' + (++this.seq), name: label, fruit, status: this.settings.approve ? 'wait' : 'in',
        connected: true, score: 0, right: 0, answer: null, lie: null, last: null, missed: new Set(), fixed: 0, streak: 0, marks: [], emoted: 0,
        lives: this.phase === 'lobby' ? LIVES : 1, sure: 0, chest: null, helps: { ...HELPS }, off: [], boost: false, used: [], easy: false, // מי שמצטרף באמצע הישרדות מתחיל עם לב אחד
        team: this.settings.teams ? this.smallTeam(live) : null
      };
      this.players.set(p.id, p); this.changed();
      return p;
    }
    smallTeam(live) { const n = Array(this.settings.teams).fill(0); for (const p of live) n[p.team]++; return n.indexOf(Math.min(...n)); }
    /* הניקוד של קבוצה הוא ממוצע, כדי שקבוצה קטנה לא תפסיד בגלל הגודל */
    teams() {
      const all = Array.from({ length: this.settings.teams }, (_, i) => { const m = this.active().filter(p => p.team === i); return { i, name: TEAMS[i], n: m.length, score: m.length ? Math.round(m.reduce((s, p) => s + p.score, 0) / m.length) : 0 }; }).filter(t => t.n);
      return all.sort((a, b) => b.score - a.score).map(t => ({ ...t, place: 1 + all.filter(x => x.score > t.score).length }));
    }
    emote(id, i) {
      const p = this.players.get(id); if (!p || p.status !== 'in' || !this.settings.emotes || !Number.isInteger(i) || !EMOTES[i] || ['ready', 'write', 'active'].includes(this.phase)) return;
      if (this.now() - p.emoted < 900) return; p.emoted = this.now(); this.onEmote({ i, fruit: p.fruit });
    }
    setConnected(id, on) {
      const p = this.players.get(id);
      if (!p || p.connected === on) return;
      p.connected = on; this.changed(id);
      if (!on) { p.lost = this.index; this.maybeClose(); }
    }

    leave(id) { const p = this.players.get(id); if (p) { p.status = 'out'; this.changed(); this.maybeClose(); } }

    host(action, data = {}) {
      const p = data.id != null ? this.players.get(data.id) : null;
      switch (action) {
        case 'approve': if (p && p.status === 'wait') p.status = 'in'; break;
        case 'approveAll': for (const x of this.players.values()) if (x.status === 'wait') x.status = 'in'; break;
        case 'kick':
          if (p) { p.status = 'out'; if (!this.settings.approve) this.locked = true; this.maybeClose(); }
          break;
        case 'lock': this.locked = !!data.on; break;
        /* שם לחדר: לא חובה, וריק מוחק. תווי בקרה וכיווניות יורדים כדי שלא ישבשו את השורה אצל המשתתפים */
        case 'name': this.label = [...(typeof data.name === 'string' ? data.name : '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\p{Cc}\s]+/gu, ' ').trim()].slice(0, ROOM_NAME).join('').trim(); break;
        case 'next': return this.next(data.from);
        case 'end': this.finish(); return;
        case 'again': this.again(); break;
        case 'swap': return this.swap(data.quiz);
        case 'easy': if (p) p.easy = !p.easy; break;
        case 'team': if (p && this.settings.teams) p.team = (p.team + 1) % this.settings.teams; break;
        case 'drop': this.drop(data.i); break;
        case 'pause': this.froze = false; this.pause(); break;
        case 'more': this.more(); break;
        case 'hold': this.hold(!!data.on); break;
        case 'accept': return this.accept(data.text);
        default: fail('bad_action', 'פעולה לא מוכרת');
      }
      this.changed();
    }
    /* from מונע דילוג כפול כשלוחצים פעמיים מהר */
    next(from) {
      if (from && (from !== this.phase + this.index || ['ready', 'write', 'active'].includes(this.phase) && this.now() - this.startsAt + this.lead < DOUBLE_MS)) return; // לחיצה כפולה לא סוגרת שאלה שרק נפתחה
      if (this.phase === 'reveal') this.openChests();
      if (this.phase === 'lobby') {
        if (!this.active().length) fail('empty', 'צריך לפחות משתתף אחד מאושר');
        return this.openQuestion();
      }
      if (this.phase === 'ready') return this.openAnswers();
      if (this.phase === 'write') return this.openPicks();
      if (this.phase === 'active') return this.reveal();
      if (this.phase === 'ended') return;
      if (this.phase === 'reveal' && this.settings.board && scores(this.q)) { this.phase = 'board'; this.linger(); return this.changed(); }
      if (this.phase !== 'second' && this.index === this.queue.length - 1) {
        const again = this.isSecond || !this.settings.second ? [] : this.missedMost();
        if (!again.length) return this.finish();
        this.queue.push(...again); this.phase = 'second'; this.linger(); return this.changed();
      }
      this.openQuestion();
    }
    /* עד 3 שאלות שפחות מ-70% ידעו, מהקשה לקלה */
    missedMost() {
      const twice = new Set(this.report.filter(r => r.second).map(r => r.q)); // שאלה שכבר חזרה לא חוזרת שוב
      return this.report.filter(r => !r.second && !twice.has(r.q)).map(r => ({ i: r.q, rate: r.of ? r.right / r.of : 1, type: r.type }))
        .filter(r => scores(r) && r.rate < 0.7).sort((a, b) => a.rate - b.rate).slice(0, 3).map(r => r.i);
    }
    /* קודם רק השאלה, ואחרי רגע התשובות נכנסות לאותו מסך והשעון מתחיל. wait: אחרי רענון או הפעלה מחדש, רגע שבו הטלפונים מתחברים שוב */
    openQuestion(wait) {
      this.index++; this.phase = 'ready'; this.picks = null; this.paused = null; this.froze = false;
      for (const p of this.players.values()) { p.answer = null; p.lie = null; p.last = null; p.sure = 0; p.chest = null; p.off = []; p.boost = false; p.used = []; }
      this.shown = this.q.options.map((_, i) => i);
      if (this.settings.shuffle && ['choice', 'multi'].includes(this.q.type)) this.mix(this.shown);
      else if (this.q.type === 'order' || (this.isSecond && ['choice', 'multi'].includes(this.q.type))) {
        do {
          this.mix(this.shown);
          if (this.shown.length > 2 && this.shown.every((v, i) => v === i)) this.shown.push(this.shown.shift());
        } while (this.shown.length > 2 && this.shown.every((v, i) => v === i)); // בשני פריטים מותר גם הסדר המקורי, אחרת הוא תמיד הפוך
      }
      this.span = wait ? READY_MS : introMs(this.q.text); this.lead = 0; this.startsAt = this.now(); this.endsAt = this.startsAt + this.span;
      this.after(this.span, () => this.openAnswers()); this.changed();
    }
    /* המארח בוחר נושא: הכול ממתין, בכל שלב, עד שהוא מבטל או עובר. שתי בקשות זהות ברצף הן כמו אחת */
    hold(on) {
      if (on === this.holding) return; this.holding = on; const clocked = ['write', 'active'].includes(this.phase);
      if (on) {
        if (this.phase === 'ready') { this.paused = Math.max(0, this.endsAt - this.now()); this.endsAt = 0; this.stop(); }
        else if (clocked) { this.froze = this.endsAt > 0; if (this.froze) this.pause(); }
        else if (this.phase !== 'lobby' && this.phase !== 'ended') this.stop();
      } else if (this.phase === 'ready' && this.paused !== null) { const left = this.paused; this.paused = null; this.endsAt = this.now() + left; this.after(left, () => this.openAnswers()); }
      else if (clocked) { if (this.froze && this.paused !== null) this.pause(); this.froze = false; }
      else this.linger();
    }
    /* המארח עוצר את השעון וממשיך. זמן העצירה לא נחשב למהירות התשובה */
    pause() {
      if (!['write', 'active'].includes(this.phase) || !this.endsAt && this.paused === null) return;
      if (this.paused === null) { this.paused = Math.max(0, this.endsAt - this.now()); this.pausedAt = this.now(); this.endsAt = 0; return this.stop(); }
      this.startsAt += this.now() - this.pausedAt; this.endsAt = this.now() + this.paused; this.after(this.paused + GRACE_MS, this.onEnd); this.paused = null; this.maybeClose();
    }
    allDone() { const done = p => (this.phase === 'write' ? p.lie : p.answer) !== null, here = this.active().filter(p => p.connected || done(p)); return !!here.length && here.every(done); }
    /* עוד 10 שניות, גם אחרי שכולם ענו */
    more() {
      if (!['write', 'active'].includes(this.phase) || !this.endsAt && this.paused === null || this.span >= 2 * MAX_SECS * 1000) return;
      this.span += MORE_MS; if (this.settling || this.allDone()) this.extended = true; this.settling = false; // אחרי שכולם ענו, תוספת זמן נשארת עד הסוף
      if (this.paused !== null) { this.paused += MORE_MS; return; }
      this.endsAt = Math.max(this.endsAt, this.now()) + MORE_MS; this.after(this.endsAt - this.now() + GRACE_MS, this.onEnd);
    }
    /* פותח שלב עם שעון, או בלי שעון כשהמארח סוגר בעצמו. השאלה כבר נקראה, ולכן השעון מתחיל מיד. רק תשובות שהמשתתפים כתבו עוד לא נראו, ולהן יש זמן קריאה */
    begin(phase, secs, done) {
      this.phase = phase; this.lead = phase === 'active' && this.writing ? leadMs('', this.picks ? this.picks.map(x => x.text) : this.q.type === 'choice' ? this.q.options : []) : 0; this.startsAt = this.now() + this.lead; this.settling = false; this.froze = false; this.span = secs * 1000; this.paused = null; this.extended = false; this.onEnd = done;
      if (this.settings.pace === 'open') { this.endsAt = 0; this.stop(); }
      else { this.endsAt = this.startsAt + this.span; this.after(this.lead + this.span + GRACE_MS, done); }
      this.changed();
    }
    /* שאלות שמתחילות בכתיבה: שאלה פתוחה, או תשובה מומצאת במצב "ממציאים תשובה" */
    get writing() { const t = this.q?.type; return t === 'open' ? 'open' : this.settings.mode === 'bluff' && (t === 'choice' || t === 'typed') ? 'lie' : null; }
    openAnswers() {
      if (this.phase === 'ready' && this.writing) return this.begin('write', this.writing === 'open' ? this.secs : Math.max(this.settings.time ? 30 : 45, this.secs), () => this.openPicks());
      for (const p of this.active()) if (p.easy) this.halve(p);
      this.begin('active', this.secs, () => this.reveal());
    }
    /* מוריד למשתתף אחד חצי מהתשובות השגויות: 2 מתוך 4, או אחת מתוך 3. רק הטלפון שלו יודע על זה */
    halve(p) {
      if (this.picks || this.q.type !== 'choice' || this.q.options.length < 3 || p.off.length) return false;
      p.off = this.mix(this.q.options.map((_, i) => i).filter(i => i !== this.q.correct)).slice(0, Math.floor(this.q.options.length / 2)); return true;
    }
    /* גלגלי הצלה, פעם אחת במשחק: חצי-חצי, ותשובה שווה כפול. בהישרדות במקום הכפלה הלב לא יורד */
    canHelp(p, kind) {
      return this.settings.helps && this.phase === 'active' && !this.picks && scores(this.q) && p.helps[kind] > 0 && !p.used.includes(kind)
        && (kind === 'half' ? this.q.type === 'choice' && this.q.options.length > 2 && !p.off.length && p.answer === null : this.settings.mode !== 'together' && (this.settings.mode !== 'survive' || p.lives > 0));
    }
    help(id, kind) {
      const p = this.players.get(id); if (!p || p.status !== 'in') fail('not_in', 'עדיין לא אושרת למשחק');
      if (this.paused !== null) fail('paused', 'השעון עצור. ממשיכים תכף');
      if (typeof kind !== 'string' || !Object.hasOwn(HELPS, kind) || !this.canHelp(p, kind) || this.endsAt && this.now() > this.endsAt) fail('no_help', 'אי אפשר להשתמש בזה עכשיו');
      if (kind === 'half') this.halve(p); else p.boost = true;
      p.helps[kind]--; p.used.push(kind); this.changed(id);
    }
    /* שאלה שבוטלה באמצע מחזירה את מה שהשתמשו בו בה */
    refund() { for (const p of this.players.values()) { for (const k of p.used) p.helps[k]++; p.used = []; } }
    /* ניקוד לתשובה נכונה. מי שמקבל עזרה לא מפסיד על מהירות */
    worth(p, full) { return this.settings.pace === 'fast' && !p.easy ? Math.round(full * (1 - Math.min(1, p.took / this.span) / 2)) : full; }
    write(id, text) {
      const p = this.players.get(id), q = this.q;
      if (!p || p.status !== 'in') fail('not_in', 'עדיין לא אושרת למשחק');
      if (this.paused !== null) fail('paused', 'השעון עצור. ממשיכים תכף');
      if (this.phase !== 'write' || (this.endsAt && this.now() > this.endsAt + GRACE_MS)) fail('closed', 'הזמן נגמר');
      if (typeof text !== 'string' || !plain(text) || text.trim().length > 40) fail('bad_answer', 'כתבו תשובה של עד 40 תווים');
      if (this.writing === 'lie' && matches(text, q.type === 'typed' ? q.options : [q.options[q.correct]])) fail('truth', 'זו התשובה האמיתית! עכשיו המציאו תשובה אחרת');
      p.lie = text.trim(); this.changed(id); this.maybeClose();
    }
    /* אוסף את מה שנכתב, מאחד תשובות זהות, ובמצב "ממציאים תשובה" מוסיף את האמת */
    openPicks() {
      if (this.phase !== 'write') return;
      const kind = this.writing, q = this.q, m = new Map();
      for (const p of this.active()) if (p.lie !== null) { const k = plain(p.lie), x = m.get(k); if (x) x.by.push(p.id); else m.set(k, { text: p.lie, by: [p.id] }); }
      let list = this.mix([...m.values()]).slice(0, PICKS[kind]);
      if (kind === 'lie') {
        const wrong = q.type === 'choice' ? this.mix(q.options.filter((o, i) => i !== q.correct && !m.has(plain(o)))) : [];
        while (list.length < 3 && wrong.length) list.push({ text: wrong.pop(), by: [] });
        list = m.size ? this.mix([...list, { text: q.type === 'typed' ? q.options[0] : q.options[q.correct], by: [], truth: true }]) : null;
      }
      this.picks = list; this.phase = 'active';
      if (list && list.length < 2) return this.reveal(); // אין בין מה לבחור
      this.begin('active', this.secs, () => this.reveal());
    }
    /* המארח מסיר תשובה כתובה לא מתאימה. מי שכבר בחר בה בוחר שוב */
    drop(i) {
      const x = this.picks?.[i]; if (!x || x.truth || !['active', 'reveal'].includes(this.phase)) return;
      x.off = true;
      if (this.phase === 'active') {
        let n = 0; for (const p of this.active()) if (p.answer === i) { p.answer = null; n++; }
        /* מי שהבחירה שלו נמחקה מקבל לפחות 8 שניות לבחור שוב */
        if (n && this.paused !== null) { this.settling = false; this.paused = Math.max(this.paused, 8000); }
        else if (n && this.endsAt) { this.settling = false; this.endsAt = Math.max(this.endsAt, this.now() + 8000); this.after(this.endsAt - this.now() + GRACE_MS, () => this.reveal()); }
      }
      const r = this.phase === 'reveal' && this.report[this.report.length - 1]; if (r && r.options && r.type !== 'poll') r.options[i] = 'הוסרה';
    }
    answer(id, value) {
      const p = this.players.get(id), q = this.q;
      if (!p || p.status !== 'in') fail('not_in', 'עדיין לא אושרת למשחק');
      if (this.paused !== null) fail('paused', 'השעון עצור. ממשיכים תכף');
      if (this.phase !== 'active' || (this.endsAt && this.now() > this.endsAt + GRACE_MS)) fail('closed', 'הזמן נגמר');
      const n = q.options.length;
      if (this.picks) {
        const x = Number.isInteger(value) ? this.picks[value] : null; if (!x || x.off) fail('bad_answer', 'תשובה לא תקינה');
        if (x.by.includes(id)) fail('own', 'אי אפשר לבחור במה שכתבתם');
        p.answer = value; p.took = Math.max(0, this.now() - this.startsAt); this.changed(id); return this.maybeClose();
      }
      if (q.type === 'open') fail('closed', 'אין עכשיו הצבעה');
      if (q.type === 'pin') {
        const ok = v => typeof v === 'number' && v >= 0 && v <= 1; if (!value || !ok(value.x) || !ok(value.y)) fail('bad_answer', 'געו במקום בתמונה');
        p.answer = { x: value.x, y: value.y };
      } else
      if (q.type === 'order') {
        if (!Array.isArray(value) || value.length !== n || new Set(value).size !== n || !value.every(v => Number.isInteger(v) && v >= 0 && v < n)) fail('bad_answer', 'תשובה לא תקינה');
        p.answer = value.map(v => this.shown[v]);
      } else if (q.type === 'multi') {
        if (!Array.isArray(value) || !value.length || value.length > n || new Set(value).size !== value.length || !value.every(v => Number.isInteger(v) && v >= 0 && v < n)) fail('bad_answer', 'סמנו לפחות תשובה אחת');
        p.answer = value.map(v => this.shown[v]);
      } else if (q.type === 'typed') {
        if (typeof value !== 'string' || !plain(value) || value.length > 40) fail('bad_answer', 'כתבו תשובה של עד 40 תווים');
        p.answer = value.trim();
      } else if (q.type === 'number') {
        if (typeof value !== 'number' || !(Math.abs(value) <= 1e13)) fail('bad_answer', 'כתבו מספר');
        p.answer = value;
      } else {
        if (!Number.isInteger(value) || value < 0 || value >= n || p.off.includes(this.shown[value])) fail('bad_answer', 'תשובה לא תקינה');
        p.answer = this.shown[value];
      }
      p.took = Math.max(0, this.now() - this.startsAt);
      this.changed(id); this.maybeClose();
    }
    /* כמה בטוחים בתשובה. אפשר לשנות עד שהשאלה נסגרת */
    setSure(id, level) {
      const p = this.players.get(id);
      if (this.settings.mode !== 'sure' || !p || p.status !== 'in' || this.phase !== 'active' || !scores(this.q) || !SURE[level] || !Number.isInteger(level)) return;
      p.sure = level; this.changed(id);
    }
    deal3() { return this.mix([...CHESTS]).slice(0, 3); }
    pickChest(id, i) {
      const p = this.players.get(id); if (this.phase !== 'reveal' || !p?.chest || p.chest.pick !== null || !Number.isInteger(i) || !p.chest.box[i]) return;
      this.openChest(p, i); this.changed();
    }
    openChest(p, i) {
      const c = p.chest, [kind, part] = c.box[i]; c.pick = i; c.got = kind === 'double' ? p.last.gain : Math.round(c.full * part); p.score += c.got;
      if (kind === 'gift') { const to = this.active().filter(x => x !== p).sort((a, b) => a.score - b.score)[0]; if (to) { to.score += c.got; to.present = { n: c.got + (to.present?.at === this.index ? to.present.n : 0), at: this.index }; c.to = to.name; } }
    }
    /* מי שלא בחר תיבה מקבל את הראשונה, כדי שלא יפסיד בגלל שהמארח המשיך */
    openChests() { for (const p of this.active()) if (p.chest && p.chest.pick === null) this.openChest(p, 0); }
    /* מסע משותף: כוכב על כל שאלה שלפחות חצי מהמשתתפים ידעו. שאלה שפספסנו יכולה לזכות בכוכב בסיבוב השני */
    quest() {
      const won = new Set(this.report.filter(r => scores(r) && r.of && r.right * 2 >= r.of).map(r => r.q)), all = [...new Set(this.queue)].filter(i => scores(this.quiz.questions[i])).length; // רק מה שנשאלה או תישאל, גם אחרי מעבר נושא
      return { stars: won.size, all, target: Math.ceil(all * .7) };
    }
    /* כשכולם ענו השעון נעצר והתשובה נחשפת מיד. 3 שניות נשארות רק כשמישהו התנתק בשאלה הזאת ואולי יחזור, כדי לבחור כמה בטוחים, או כדי לדייק סימון על תמונה (עם החצים כל תזוזה היא תשובה) */
    maybeClose() {
      const write = this.phase === 'write', end = () => write ? this.openPicks() : this.reveal();
      if (!write && this.phase !== 'active' || this.extended || this.paused !== null || this.settings.pace === 'open' || !this.allDone()) return;
      const gone = this.active().some(p => !p.connected && p.lost === this.index && (write ? p.lie : p.answer) === null);
      if (!gone && (write || this.q.type !== 'pin' && !(this.settings.mode === 'sure' && scores(this.q)))) return end();
      if (this.settling) return; this.settling = true;
      if (this.endsAt - this.now() > SETTLE_MS) { this.endsAt = this.now() + SETTLE_MS; this.after(SETTLE_MS + GRACE_MS, end); this.changed(); }
    }
    /* חשיפה אחרי בחירה בין תשובות שנכתבו. מי שהצליח לבלבל מקבל חצי ניקוד על כל מי שבחר בתשובה שלו, ובשאלה פתוחה הניקוד הוא לפי חלק הקולות */
    revealPicks() {
      const q = this.q, lie = this.writing === 'lie', full = POINTS * (q.points || 1), here = this.active(), counts = this.picks.map(() => 0); let right = 0, answered = 0;
      for (const p of here) if (p.answer !== null) { answered++; counts[p.answer]++; }
      for (const p of here) {
        const ok = lie && p.answer !== null && !!this.picks[p.answer].truth, i = this.picks.findIndex(x => x.by.includes(p.id) && !x.off), votes = i < 0 ? 0 : counts[i];
        const extra = lie ? votes * full / 2 : answered ? Math.round(full * votes / answered / 10) * 10 : 0;
        const gain = extra + (ok ? this.worth(p, full) : 0);
        p.was = { lives: p.lives, score: p.score }; p.before = p.streak; if (ok) { right++; this.credit(p); } else if (lie) p.streak = 0;
        p.score += gain; p.last = { ok: lie ? ok : null, gain, answered: p.answer !== null, votes, ...(p.streak > 1 && lie && { streak: p.streak }) }; p.marks[this.index] = lie ? ok : null;
      }
      this.best = null; this.counts = counts; this.rightCount = right; this.answered = answered;
      this.report.push({ text: q.text, type: lie ? 'bluff' : 'open', answered, right, of: here.length, second: this.isSecond, q: this.queue[this.index], ...(!lie && { options: this.picks.map(x => x.off ? 'הוסרה' : x.text), counts }) });
      this.phase = 'reveal'; this.linger(); this.changed();
    }
    reveal() {
      if (this.phase !== 'active') return;
      this.stop(); this.paused = null; if (this.picks) return this.revealPicks();
      const q = this.q, counts = q.options.map(() => 0); let right = 0, answered = 0;
      const full = (this.isSecond ? SECOND_POINTS : POINTS) * (q.points || 1), here = this.active();
      const best = q.type === 'number' ? Math.min(...here.filter(p => p.answer !== null).map(p => Math.abs(p.answer - q.correct))) : 0;
      for (const p of here) {
        const a = p.answer; let ok = false, gain = 0, close = false;
        if (a !== null) {
          answered++;
          if (q.type === 'order') { ok = a.every((v, i) => v === i); if (!ok) gain = Math.round(full / 10) * a.filter((v, i) => v === i).length; }
          else if (q.type === 'multi') {
            for (const x of a) counts[x]++;
            const hit = a.filter(x => q.correct.includes(x)).length; ok = hit === q.correct.length && a.length === hit;
            if (!ok) gain = Math.max(0, Math.round(full / 2 * (2 * hit - a.length) / q.correct.length)); // חלק מהנכונות, פחות מה שסומן בטעות
          } else if (q.type === 'typed') ok = matches(a, q.options);
          else if (q.type === 'number') { const off = Math.abs(a - q.correct); ok = off <= q.margin + 1e-9; if (!ok && q.closest && off === best) { close = true; gain = full / 2; } }
          else if (q.type === 'pin') { const d = Math.hypot(a.x - q.correct.x, (a.y - q.correct.y) * q.ratio); ok = d <= q.r + 1e-9; if (!ok && d <= 2 * q.r) { close = true; gain = full / 2; } }
          else { counts[a]++; ok = a === q.correct; }
          if (ok && q.type !== 'poll') gain = this.worth(p, full);
          if (q.type === 'poll') ok = false;
        }
        const mode = this.settings.mode, scored = q.type !== 'poll'; let lost = 0, back = false; p.was = { lives: p.lives, score: p.score };
        if (mode === 'sure' && scored && a !== null) { const [win, lose] = SURE[p.sure]; if (ok) gain = Math.round(gain * win); else if (!gain) { lost = Math.min(p.score, Math.round(full * lose)); p.score -= lost; } }
        const twice = p.boost && mode !== 'survive' && ok, saved = p.boost && mode === 'survive' && !ok && !gain && p.lives > 0; if (twice) gain *= 2;
        p.before = p.streak; if (ok) { right++; this.credit(p); } else if (q.type !== 'poll') { p.streak = 0; if (!this.isSecond) p.missed.add(this.queue[this.index]); }
        p.score += gain; p.last = { ok: q.type === 'poll' ? null : ok, gain, answered: a !== null, ...(close && { close }), ...(twice && { twice }), ...(saved && { saved }), ...(p.streak > 1 && { streak: p.streak }) };
        if (mode === 'survive' && scored) { if (!ok && !gain && p.lives > 0) { if (!saved) p.lives--; } else if (ok && !p.lives && p.streak >= 2) { p.lives = 1; back = true; } Object.assign(p.last, { heart: p.was.lives > p.lives, back }); }
        if (lost) p.last.lost = lost;
        if (mode === 'treasure' && ok && scored) p.chest = { box: this.deal3(), pick: null, got: 0, full };
        p.marks[this.index] = q.type === 'poll' ? null : ok;
      }
      this.best = Number.isFinite(best) ? here.find(p => p.answer !== null && Math.abs(p.answer - q.correct) === best)?.answer : null;
      this.counts = counts; this.rightCount = right; this.answered = answered;
      this.report.push({ text: q.text, type: q.type, answered, right, of: this.active().length, second: this.isSecond, q: this.queue[this.index], ...(q.type === 'poll' && { options: q.options, counts }) });
      this.phase = 'reveal'; this.linger(); this.changed();
    }
    credit(p) { p.right++; p.streak++; if (this.isSecond && p.missed.has(this.queue[this.index])) p.fixed++; }
    /* תשובות כתובות שלא התקבלו, מקובצות. מוצגות רק בשלט של המארח ולא על המסך הגדול */
    others() {
      const m = new Map(); for (const p of this.active()) if (p.answer !== null && !p.last?.ok) { const k = plain(p.answer), x = m.get(k); if (x) x.n++; else m.set(k, { text: p.answer, n: 1 }); }
      return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 12);
    }
    /* המארח מחליט שתשובה כתובה נכונה בכל זאת. מי שכתב אותה מקבל ניקוד מלא */
    accept(text) {
      if (!['reveal', 'board'].includes(this.phase) || this.q.type !== 'typed' || this.picks || typeof text !== 'string' || !plain(text)) return;
      const full = (this.isSecond ? SECOND_POINTS : POINTS) * (this.q.points || 1), k = plain(text);
      for (const p of this.active()) if (p.answer !== null && !p.last.ok && plain(p.answer) === k) {
        const mode = this.settings.mode, base = this.worth(p, full) * (p.boost && mode !== 'survive' ? 2 : 1), gain = mode === 'sure' ? Math.round(base * SURE[p.sure][0]) : base;
        p.streak = p.before; this.credit(p); p.score += gain + (p.last.lost || 0); p.last = { ok: true, gain, answered: true };
        if (mode === 'survive') p.lives = p.was.lives || (p.streak >= 2 ? 1 : 0);
        if (mode === 'treasure' && this.phase === 'reveal') p.chest = { box: this.deal3(), pick: null, got: 0, full }; p.marks[this.index] = true;
        if (!this.isSecond) p.missed.delete(this.queue[this.index]); this.rightCount++; this.report[this.report.length - 1].right++;
      }
      this.changed();
    }
    finish() { if (this.phase === 'reveal') this.openChests(); this.stop(); this.phase = 'ended'; this.changed(); }
    /* יעד משותף: אחוז התשובות הנכונות של כל הכיתה עד עכשיו */
    goal() {
      const sum = list => { const of = list.reduce((n, r) => n + r.of, 0); return of ? Math.round(100 * list.reduce((n, r) => n + r.right, 0) / of) : null; };
      const scored = this.report.filter(scores), again = scored.filter(r => r.second);
      const same = scored.filter(r => !r.second && again.some(x => x.q === r.q));
      return { now: sum(scored.filter(r => !r.second)), before: sum(same), after: sum(again) };
    }
    /* תמונה זמינה רק אחרי שהשאלה שלה נפתחה */
    image(i) { return this.queue.slice(0, this.index + 1).includes(i) ? this.quiz.questions[i].image : undefined; }
    ranking() {
      const live = this.settings.mode === 'survive', key = p => (live ? p.lives * 1e12 : 0) + p.score; // בהישרדות קודם הלבבות ואז הניקוד
      const list = this.active().sort((a, b) => key(b) - key(a)); let place = 0, prev = null;
      return list.map((p, i) => { if (key(p) !== prev) { place = i + 1; prev = key(p); } return { p, place }; });
    }

    /* מה כל צד רשאי לראות. התשובה הנכונה נשלחת רק אחרי שהזמן נגמר. */
    view(role, id) {
      const remote = role === 'remote'; if (remote) role = 'host'; // השלט הוא מארח שרואה גם את התשובה
      const v = {
        role, pin: this.pin, label: this.label, title: this.quiz.title, phase: this.phase, index: this.index, total: this.isSecond ? this.queue.length - this.first : this.first,
        number: this.isSecond ? this.index - this.first + 1 : this.index + 1, second: this.isSecond || this.phase === 'second', settings: this.settings, survey: this.quiz.questions.every(q => q.type === 'poll'), goal: this.goal(),
        now: this.now(), endsAt: this.endsAt, span: this.span, paused: this.paused, autoAt: this.autoAt, locked: this.locked, step: this.phase + this.index
      };
      const q = this.q, open = ['active', 'reveal', 'board'].includes(this.phase), done = ['reveal', 'board'].includes(this.phase);
      if (q && this.phase !== 'ended') {
        v.q = { type: q.type, text: q.text, emoji: q.emoji, seconds: this.secs, points: q.points || 1, ...(q.type === 'number' && { closest: q.closest }) };
        if (q.image) v.q.image = this.imageUrl ? this.imageUrl(this.queue[this.index]) : q.image;
        const hidden = ['typed', 'number', 'pin', 'open'].includes(q.type), kind = this.writing;
        if (this.phase === 'write') v.q.type = kind;
        if (this.picks && open) Object.assign(v.q, { type: kind === 'lie' ? 'pick' : 'vote', options: this.picks.map(x => x.off ? 'הוסרה' : x.text), off: this.picks.flatMap((x, i) => x.off ? [i] : []) });
        else if (open && !hidden) v.q.options = this.shown.map(i => q.options[i]);
        if (remote && this.picks && kind === 'lie') v.keyAt = this.picks.findIndex(x => x.truth);
        if (remote) v.key = FREE.includes(q.type) ? '' : q.type === 'pin' ? 'המקום המסומן בתמונה' : q.type === 'number' ? String(q.correct) : q.type === 'choice' || q.type === 'tf' ? q.options[q.correct] : q.type === 'multi' ? q.correct.map(i => q.options[i]).join(', ') : q.options.join(q.type === 'order' ? ', ' : ' / ');
        if (remote && done && q.type === 'typed' && !this.picks) v.others = this.others();
        if (done) {
          Object.assign(v.q, { explain: q.explain, source: q.source, counts: this.picks ? this.counts : this.shown.map(i => this.counts[i]), right: this.rightCount, answered: this.answered });
          if (this.picks) { v.q.by = this.picks.map(x => x.off ? '' : x.by.map(i => this.players.get(i)?.name).filter(Boolean).join(', ')); if (kind === 'lie') v.q.correct = this.picks.findIndex(x => x.truth); }
          else if (q.type === 'pin') { v.q.spot = { ...q.correct, r: q.r, ratio: q.ratio }; if (role === 'host') v.q.pins = this.active().filter(p => p.answer !== null).map(p => ({ ...p.answer, fruit: p.fruit })); }
          else if (q.type === 'order' || q.type === 'typed') v.q.solution = q.options; else if (q.type === 'number') Object.assign(v.q, { correct: q.correct, margin: q.margin, best: this.best }); else if (q.type === 'multi') v.q.correct = q.correct.map(i => this.shown.indexOf(i)); else if (scores(q)) v.q.correct = this.shown.indexOf(q.correct);
        }
      }
      const rank = this.ranking();
      if (this.settings.teams && (this.phase === 'board' || this.phase === 'ended')) v.teams = this.teams();
      const mode = this.settings.mode; if (mode === 'together' && this.quiz.questions.some(scores)) v.quest = this.quest();
      if (remote) v.remote = true; if (role === 'host') v.holding = this.holding;
      if (role === 'host') {
        v.players = [...this.players.values()].filter(p => p.status !== 'out').map(p => ({ id: p.id, name: p.name, fruit: p.fruit, status: p.status, connected: p.connected, easy: p.easy, answered: (this.phase === 'write' ? p.lie : p.answer) !== null, team: p.team, ...(mode === 'survive' && { lives: p.lives }), ...(mode === 'treasure' && p.chest && { chest: p.chest.pick === null ? 0 : 1 }) }));
        if (this.phase === 'second') v.again = this.queue.slice(this.first).map(i => this.quiz.questions[i].text);
        if (this.phase === 'board' || this.phase === 'ended') v.board = rank.slice(0, 5).map(({ p, place }) => ({ name: p.name, fruit: p.fruit, score: p.score, place, gain: p.last ? p.last.gain : 0, ...(mode === 'survive' && { lives: p.lives }) }));
        if (this.phase === 'ended') { v.report = this.report; v.results = rank.map(({ p, place }) => ({ name: p.name, place, score: p.score, right: p.right, fixed: p.fixed, team: p.team, ...(mode === 'survive' && { lives: p.lives }), marks: this.report.map((_, i) => p.marks[i] ?? null) })); }
      } else {
        const p = this.players.get(id);
        if (!p || p.status === 'out') return { role, phase: 'out' };
        const at = rank.findIndex(r => r.p === p);
        v.me = { name: p.name, fruit: p.fruit, status: p.status, team: p.team === null ? null : TEAMS[p.team], teamIndex: p.team, answered: (this.phase === 'write' ? p.lie : p.answer) !== null, answer: this.phase === 'write' ? p.lie : p.answer === null || this.picks || (q && ['typed', 'number', 'pin'].includes(q.type)) ? p.answer : Array.isArray(p.answer) ? p.answer.map(x => this.shown.indexOf(x)) : this.shown.indexOf(p.answer) };
        if (p.off.length && open) v.me.off = p.off.map(i => this.shown.indexOf(i));
        if (this.settings.helps && this.phase === 'active') v.me.helps = { half: this.canHelp(p, 'half'), boost: this.canHelp(p, 'boost'), on: p.boost };
        if (this.picks && open) v.me.own = this.picks.findIndex(x => x.by.includes(p.id));
        if (mode === 'survive') v.me.lives = p.lives; if (mode === 'sure') v.me.sure = p.sure;
        if (done && p.chest) v.me.chest = p.chest.pick === null ? { pick: null } : { pick: p.chest.pick, got: p.chest.got, to: p.chest.to, box: p.chest.box.map(([kind, part]) => ({ kind, n: Math.round(p.chest.full * part) })) };
        if (done && p.present?.at === this.index) v.me.present = p.present.n;
        if (done || this.phase === 'ended') {
          Object.assign(v.me, { score: p.score, right: p.right, fixed: p.fixed, last: p.last });
          if (at >= 0) { v.me.place = rank[at].place; const up = rank.slice(0, at).reverse().find(r => r.p.score > p.score); v.me.gap = up ? up.p.score - p.score : 0; }
        }
      }
      return v;
    }
    /* שמירת חדר במכשיר של המארח, כדי שרענון של הדף לא ימחק משחק. שאלה פתוחה נפתחת מחדש */
    dump() {
      const { quiz, label, base, settings, pin, seq, phase, index, locked, over, report, queue, first, shown, counts, rightCount, answered, best, picks, span } = this;
      return { quiz, label, base, settings, pin, seq, phase, index, locked, over, report, queue, first, shown, counts, rightCount, answered, best, picks, span, players: [...this.players.values()].map(p => ({ ...p, missed: [...p.missed] })) };
    }
    static load(s, opts) {
      const r = new Room({ ...opts, ...s.settings, quiz: s.quiz, pin: s.pin, max_questions: Infinity }), { quiz, settings, players, ...rest } = s; Object.assign(r, rest);
      r.players = new Map(players.map(p => [p.id, { helps: { ...HELPS }, off: [], boost: false, used: [], easy: false, ...p, missed: new Set(p.missed), connected: false, emoted: 0 }]));
      if (['ready', 'write', 'active'].includes(r.phase)) { r.refund(); r.index--; r.openQuestion(true); for (const p of r.players.values()) p.lost = r.index; } else r.linger();
      return r;
    }
  }
  return { ROOM_NAME, PARSHIOT, SHOWS, leveled, BOOKS, isBook, bookOf, MAX_QUESTIONS, inPick, nearest, fromBank, perTopic, leadMs, introMs, Room, MODES, LIVES, GameError, validateQuiz, matches, isLook, scores, FRUITS, TIMES, MAX_SECS, TRAITS, TYPES, TEAMS, THEMES, EMOTES, MAX_PLAYERS };
});
