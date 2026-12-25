/* מנוע המשחק. קובץ אחד שרץ גם בשרת (Node) וגם בדפדפן (מצב הדגמה). אין בו תלות בזמן אמיתי או ברשת. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Engine = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const READY_MS = 3500, GRACE_MS = 700, SETTLE_MS = 3000, MAX_PLAYERS = 150, POINTS = 1000, SECOND_POINTS = 500, MAX_IMAGE = 160000;
  const PACES = ['calm', 'fast', 'open']; // רגוע: כל תשובה נכונה שווה אותו דבר. מהיר: גם הזמן נחשב. פתוח: בלי שעון
  const FRUITS = ['רימון', 'תמר', 'זית', 'ענב', 'אתרוג', 'תפוח', 'אגוז', 'שקד'];
  const TRAITS = ['מהיר', 'סקרן', 'שמח', 'חכם', 'אמיץ', 'נחמד', 'זריז', 'מתוק', 'רענן', 'חרוץ', 'עליז', 'נבון', 'יצירתי', 'חייכן'];
  const TYPES = ['choice', 'tf', 'order', 'poll'];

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
  function validateQuiz(raw) {
    if (!raw || typeof raw !== 'object') fail('bad_quiz', 'החידון לא תקין');
    const title = str(raw.title, 60, 'שם החידון');
    if (!Array.isArray(raw.questions) || !raw.questions.length) fail('bad_quiz', 'צריך לפחות שאלה אחת');
    if (raw.questions.length > 50) fail('bad_quiz', 'עד 50 שאלות בחידון');
    const questions = raw.questions.map((q, i) => {
      const at = 'שאלה ' + (i + 1);
      if (!q || !TYPES.includes(q.type)) fail('bad_quiz', at + ': סוג לא מוכר');
      const out = {
        type: q.type, text: str(q.text, 160, at), emoji: str(q.emoji, 40, at, true),
        seconds: Math.min(120, Math.max(5, Math.round(Number(q.seconds)) || 20)),
        explain: str(q.explain, 240, at + ', הסבר', true), source: str(q.source, 60, at + ', מקור', true)
      };
      if (q.points === 2 && q.type !== 'poll') out.points = 2;
      if (q.image) {
        if (typeof q.image !== 'string' || q.image.length > MAX_IMAGE || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(q.image)) fail('bad_quiz', at + ': התמונה לא תקינה או גדולה מדי');
        out.image = q.image;
      }
      if (q.type === 'tf') { out.options = ['נכון', 'לא נכון']; }
      else {
        if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4) fail('bad_quiz', at + ': צריך 2 עד 4 תשובות');
        out.options = q.options.map((o, j) => str(o, 70, at + ', תשובה ' + (j + 1)));
        if (new Set(out.options).size !== out.options.length) fail('bad_quiz', at + ': יש שתי תשובות זהות');
      }
      if (q.type === 'choice' || q.type === 'tf') {
        if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= out.options.length) fail('bad_quiz', at + ': לא סומנה תשובה נכונה');
        out.correct = q.correct;
      }
      return out;
    });
    return { title, questions };
  }

  class Room {
    constructor(opts) {
      this.quiz = validateQuiz(opts.quiz);
      this.settings = { approve: opts.approve !== false, names: opts.names === 'free' ? 'free' : 'list',
        pace: PACES.includes(opts.pace) ? opts.pace : 'calm', board: opts.board === true, second: opts.second !== false };
      this.queue = this.quiz.questions.map((_, i) => i); this.first = this.queue.length;
      this.pin = opts.pin; this.imageUrl = opts.imageUrl;
      this.now = opts.now || Date.now;
      this.rand = opts.rand || Math.random;
      this.schedule = opts.schedule || ((fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); });
      this.onChange = opts.onChange || (() => {});
      this.players = new Map(); this.seq = 0;
      this.phase = 'lobby'; this.index = -1; this.locked = false; this.over = false; this.report = [];
      this.startsAt = this.endsAt = 0; this.cancel = null;
      this.touched = this.now();
    }
    get q() { return this.quiz.questions[this.queue[this.index]]; }
    get isSecond() { return this.index >= this.first; }
    active() { return [...this.players.values()].filter(p => p.status === 'in'); }
    /* only: מזהה משתתף שרק הוא והמארח צריכים עדכון. חוסך שידור לכל הכיתה על כל תשובה */
    changed(only) { if (!this.over) this.touched = this.now(); this.over = this.phase === 'ended'; // אחרי הסיום הספירה למחיקה לא מתחילה מחדש
      this.onChange(this, only); }
    after(ms, fn) { if (this.cancel) this.cancel(); this.cancel = this.schedule(() => { this.cancel = null; fn(); }, ms); }
    stop() { if (this.cancel) this.cancel(); this.cancel = null; }

    join({ fruit, trait, name }) {
      if (this.phase === 'ended') fail('ended', 'המשחק כבר נגמר');
      if (this.locked) fail('locked', 'החדר נעול. בקשו מהמארח לפתוח אותו');
      const live = [...this.players.values()].filter(p => p.status !== 'out');
      if (live.length >= MAX_PLAYERS) fail('full', 'החדר מלא');
      if (!Number.isInteger(fruit) || !FRUITS[fruit]) fail('bad_name', 'בחרו דמות');
      let label;
      if (this.settings.names === 'free') {
        label = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
        if (!/^[\p{L}\p{M}\p{N} '"׳״-]{2,14}$/u.test(label)) fail('bad_name', 'שם של 2 עד 14 אותיות');
      } else {
        if (!Number.isInteger(trait) || !TRAITS[trait]) fail('bad_name', 'בחרו כינוי');
        label = FRUITS[fruit] + ' ' + TRAITS[trait];
      }
      if (live.some(p => p.name === label)) fail('taken', 'הכינוי הזה כבר תפוס. בחרו אחר');
      const p = {
        id: 'p' + (++this.seq), name: label, fruit, status: this.settings.approve ? 'wait' : 'in',
        connected: true, score: 0, right: 0, answer: null, last: null, missed: new Set(), fixed: 0
      };
      this.players.set(p.id, p); this.changed();
      return p;
    }
    setConnected(id, on) {
      const p = this.players.get(id);
      if (!p || p.connected === on) return;
      p.connected = on; this.changed(id);
      if (!on) this.maybeClose();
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
        case 'next': return this.next(data.from);
        case 'end': this.finish(); return;
        default: fail('bad_action', 'פעולה לא מוכרת');
      }
      this.changed();
    }
    /* from מונע דילוג כפול כשלוחצים פעמיים מהר */
    next(from) {
      if (from && from !== this.phase + this.index) return;
      if (this.phase === 'lobby') {
        if (!this.active().length) fail('empty', 'צריך לפחות משתתף אחד מאושר');
        return this.openQuestion();
      }
      if (this.phase === 'ready') return this.openAnswers();
      if (this.phase === 'active') return this.reveal();
      if (this.phase === 'ended') return;
      if (this.phase === 'reveal' && this.settings.board && this.q.type !== 'poll') { this.phase = 'board'; return this.changed(); }
      if (this.phase !== 'second' && this.index === this.queue.length - 1) {
        const again = this.isSecond || !this.settings.second ? [] : this.missedMost();
        if (!again.length) return this.finish();
        this.queue.push(...again); this.phase = 'second'; return this.changed();
      }
      this.openQuestion();
    }
    /* עד 3 שאלות שפחות מ-70% ידעו, מהקשה לקלה */
    missedMost() {
      return this.report.map((r, i) => ({ i: this.queue[i], rate: r.of ? r.right / r.of : 1, type: r.type }))
        .filter(r => r.type !== 'poll' && r.rate < 0.7).sort((a, b) => a.rate - b.rate).slice(0, 3).map(r => r.i);
    }
    openQuestion() {
      this.index++; this.phase = 'ready';
      for (const p of this.players.values()) { p.answer = null; p.last = null; }
      this.shown = this.q.options.map((_, i) => i);
      if (this.q.type === 'order' || (this.isSecond && this.q.type === 'choice')) {
        do {
          for (let i = this.shown.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [this.shown[i], this.shown[j]] = [this.shown[j], this.shown[i]]; }
          if (this.shown.every((v, i) => v === i)) this.shown.push(this.shown.shift());
        } while (this.shown.every((v, i) => v === i));
      }
      this.endsAt = this.now() + READY_MS;
      this.after(READY_MS, () => this.openAnswers()); this.changed();
    }
    openAnswers() {
      this.phase = 'active'; this.startsAt = this.now(); this.settling = false;
      if (this.settings.pace === 'open') { this.endsAt = 0; this.stop(); }
      else { this.endsAt = this.startsAt + this.q.seconds * 1000; this.after(this.q.seconds * 1000 + GRACE_MS, () => this.reveal()); }
      this.changed();
    }
    answer(id, value) {
      const p = this.players.get(id), q = this.q;
      if (!p || p.status !== 'in') fail('not_in', 'עדיין לא אושרת למשחק');
      if (this.phase !== 'active' || (this.endsAt && this.now() > this.endsAt + GRACE_MS)) fail('closed', 'הזמן נגמר');
      const n = q.options.length;
      if (q.type === 'order') {
        if (!Array.isArray(value) || value.length !== n || new Set(value).size !== n || !value.every(v => Number.isInteger(v) && v >= 0 && v < n)) fail('bad_answer', 'תשובה לא תקינה');
        p.answer = value.map(v => this.shown[v]);
      } else {
        if (!Number.isInteger(value) || value < 0 || value >= n) fail('bad_answer', 'תשובה לא תקינה');
        p.answer = this.shown[value];
      }
      p.took = this.now() - this.startsAt;
      this.changed(id); this.maybeClose();
    }
    /* כשכולם ענו נשארות 3 שניות לשנות דעה, ואז התשובה נחשפת */
    maybeClose() {
      if (this.phase !== 'active' || this.settling || this.settings.pace === 'open') return;
      const here = this.active().filter(p => p.connected || p.answer !== null);
      if (here.length && here.every(p => p.answer !== null)) {
        this.settling = true;
        if (this.endsAt - this.now() > SETTLE_MS) { this.endsAt = this.now() + SETTLE_MS; this.after(SETTLE_MS + GRACE_MS, () => this.reveal()); this.changed(); }
      }
    }
    reveal() {
      if (this.phase !== 'active') return;
      this.stop();
      const q = this.q, counts = q.options.map(() => 0); let right = 0, answered = 0;
      for (const p of this.active()) {
        const a = p.answer; let ok = false, gain = 0;
        if (a !== null) {
          answered++;
          if (q.type === 'order') ok = a.every((v, i) => v === i); else { counts[a]++; ok = a === q.correct; }
          if (q.type !== 'poll') {
            const full = (this.isSecond ? SECOND_POINTS : POINTS) * (q.points || 1);
            if (ok) {
              p.right++; right++;
              const late = Math.min(1, p.took / (q.seconds * 1000));
              gain = this.settings.pace === 'fast' ? Math.round(full * (1 - late / 2)) : full;
              if (this.isSecond && p.missed.has(this.queue[this.index])) p.fixed++;
            } else if (q.type === 'order') gain = Math.round(full / 10) * a.filter((v, i) => v === i).length;
          }
        }
        if (q.type !== 'poll' && !ok && !this.isSecond) p.missed.add(this.queue[this.index]);
        p.score += gain; p.last = { ok: q.type === 'poll' ? null : ok, gain, answered: a !== null };
      }
      this.counts = counts; this.rightCount = right; this.answered = answered;
      this.report.push({ text: q.text, type: q.type, answered, right, of: this.active().length, second: this.isSecond, q: this.queue[this.index], ...(q.type === 'poll' && { options: q.options, counts }) });
      this.phase = 'reveal'; this.changed();
    }
    finish() { this.stop(); this.phase = 'ended'; this.changed(); }
    /* יעד משותף: אחוז התשובות הנכונות של כל הכיתה עד עכשיו */
    goal() {
      const sum = list => { const of = list.reduce((n, r) => n + r.of, 0); return of ? Math.round(100 * list.reduce((n, r) => n + r.right, 0) / of) : null; };
      const scored = this.report.filter(r => r.type !== 'poll'), again = scored.filter(r => r.second);
      const same = scored.filter(r => !r.second && again.some(x => x.q === r.q));
      return { now: sum(scored.filter(r => !r.second)), before: sum(same), after: sum(again) };
    }
    /* תמונה זמינה רק אחרי שהשאלה שלה נפתחה */
    image(i) { return this.queue.slice(0, this.index + 1).includes(i) ? this.quiz.questions[i].image : undefined; }
    ranking() {
      const list = this.active().sort((a, b) => b.score - a.score); let place = 0, prev = null;
      return list.map((p, i) => { if (p.score !== prev) { place = i + 1; prev = p.score; } return { p, place }; });
    }

    /* מה כל צד רשאי לראות. התשובה הנכונה נשלחת רק אחרי שהזמן נגמר. */
    view(role, id) {
      const v = {
        role, pin: this.pin, title: this.quiz.title, phase: this.phase, index: this.index, total: this.isSecond ? this.queue.length - this.first : this.first,
        number: this.isSecond ? this.index - this.first + 1 : this.index + 1, second: this.isSecond || this.phase === 'second', settings: this.settings, survey: this.quiz.questions.every(q => q.type === 'poll'), goal: this.goal(),
        now: this.now(), endsAt: this.endsAt, locked: this.locked, step: this.phase + this.index
      };
      const q = this.q, open = ['active', 'reveal', 'board'].includes(this.phase), done = ['reveal', 'board'].includes(this.phase);
      if (q && this.phase !== 'ended') {
        v.q = { type: q.type, text: q.text, emoji: q.emoji, seconds: q.seconds, points: q.points || 1 };
        if (q.image) v.q.image = this.imageUrl ? this.imageUrl(this.queue[this.index]) : q.image;
        if (open) v.q.options = this.shown.map(i => q.options[i]);
        if (done) {
          Object.assign(v.q, { explain: q.explain, source: q.source, counts: this.shown.map(i => this.counts[i]), right: this.rightCount, answered: this.answered });
          if (q.type === 'order') v.q.solution = q.options; else if (q.type !== 'poll') v.q.correct = this.shown.indexOf(q.correct);
        }
      }
      const rank = this.ranking();
      if (role === 'host') {
        v.players = [...this.players.values()].filter(p => p.status !== 'out').map(p => ({ id: p.id, name: p.name, fruit: p.fruit, status: p.status, connected: p.connected, answered: p.answer !== null }));
        if (this.phase === 'second') v.again = this.queue.slice(this.first).map(i => this.quiz.questions[i].text);
        if (this.phase === 'board' || this.phase === 'ended') v.board = rank.slice(0, 5).map(({ p, place }) => ({ name: p.name, fruit: p.fruit, score: p.score, place, gain: p.last ? p.last.gain : 0 }));
        if (this.phase === 'ended') { v.report = this.report; v.results = rank.map(({ p, place }) => ({ name: p.name, place, score: p.score, right: p.right, fixed: p.fixed })); }
      } else {
        const p = this.players.get(id);
        if (!p || p.status === 'out') return { role, phase: 'out' };
        const at = rank.findIndex(r => r.p === p);
        v.me = { name: p.name, fruit: p.fruit, status: p.status, answered: p.answer !== null, answer: p.answer === null ? null : Array.isArray(p.answer) ? p.answer.map(x => this.shown.indexOf(x)) : this.shown.indexOf(p.answer) };
        if (done || this.phase === 'ended') {
          Object.assign(v.me, { score: p.score, right: p.right, fixed: p.fixed, last: p.last });
          if (at >= 0) { v.me.place = rank[at].place; const up = rank.slice(0, at).reverse().find(r => r.p.score > p.score); v.me.gap = up ? up.p.score - p.score : 0; }
        }
      }
      return v;
    }
  }
  return { Room, GameError, validateQuiz, FRUITS, TRAITS, TYPES, MAX_PLAYERS };
});
