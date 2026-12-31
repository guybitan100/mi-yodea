'use strict';
/* מאגר השאלות: השאלות המצורפות (bank.json) ועליהן שכבה שמשתנה ונשמרת ב-data/bank.json */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { SUBJECTS } = require('./ai.js'), { fromBank } = require('./public/engine.js');
const norm = t => t.replace(/[\u0591-\u05C7\u2066-\u2069]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
/* בחידות החזותיות החדשות האיורים שבסוף השאלה מבדילים בין חידות מאותה משפחה.
   השאלות הישנות נשארות עם אותו מזהה, כדי לשמר הסתרות ונתוני הצלחה קיימים. */
const visualSuffix = t => t.includes('? ') ? t.slice(t.indexOf('? ') + 2) : '';
const keyOf = q => norm(q.text) + (q.subject === 'odd' && visualSuffix(q.text) ? '|' + visualSuffix(q.text) : '');
const idOf = q => crypto.createHash('sha256').update(q.grade + '|' + q.subject + '|' + keyOf(q)).digest('hex').slice(0, 12);

class Bank {
  constructor({ dir, ai, dailyLimit = 100, now = Date.now }) {
    this.seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'bank.json'), 'utf8')).map(q => ({ ...q, id: idOf(q) }));
    this.file = path.join(dir, 'bank.json'); this.ai = ai; this.dailyLimit = dailyLimit; this.now = now;
    this.d = { added: [], pending: [], hidden: [], stats: {}, day: '', used: 0 }; this.busy = false; this.last = '';
    fs.mkdirSync(dir, { recursive: true });
    /* קובץ פגום עוצר את ההפעלה בכוונה, כדי לא לדרוס שאלות שכבר אושרו */
    if (fs.existsSync(this.file)) Object.assign(this.d, JSON.parse(fs.readFileSync(this.file, 'utf8')));
  }
  save() { const tmp = this.file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(this.d)); fs.renameSync(tmp, this.file); }
  get live() { const h = new Set(this.d.hidden); return [...this.d.added, ...this.seed].filter(q => !h.has(q.id) && Object.hasOwn(SUBJECTS, q.subject)); }
  left() { const day = new Date(this.now()).toISOString().slice(0, 10); if (this.d.day !== day) { this.d.day = day; this.d.used = 0; } return Math.max(0, this.dailyLimit - this.d.used); }
  view() {
    const s = this.d.stats, withRate = q => { const x = s[q.id]; return x && x.of >= 10 ? { ...q, rate: Math.round(100 * x.right / x.of) } : q; };
    return { questions: this.live.map(withRate), pending: this.d.pending.filter(q => Object.hasOwn(SUBJECTS, q.subject)), ai: !!this.ai, busy: this.busy, left: this.ai ? this.left() : 0, last: this.last };
  }
  approve(ids) { const s = new Set(ids), go = this.d.pending.filter(q => s.has(q.id)); this.d.pending = this.d.pending.filter(q => !s.has(q.id)); this.d.added.push(...go); this.save(); }
  reject(ids) { const s = new Set(ids); this.d.hidden.push(...this.d.pending.filter(q => s.has(q.id)).map(q => q.id)); this.d.pending = this.d.pending.filter(q => !s.has(q.id)); this.save(); }
  hide(id) { if (this.live.some(q => q.id === id)) { this.d.hidden.push(id); this.save(); } }
  /* רק סיכומים לשאלה: כמה ענו נכון מתוך כמה. בלי שמות ובלי חדרים */
  learn(report) {
    const byText = new Map(this.live.map(q => [q.subject === 'odd' && visualSuffix(q.text) ? q.text : norm(q.text), q.id])); let hit = false;
    for (const r of report) { const id = !r.second && !['poll', 'open', 'bluff'].includes(r.type) && r.answered && (byText.get(r.text) || byText.get(norm(r.text))); if (!id) continue; const s = this.d.stats[id] ??= { right: 0, of: 0 }; s.right += r.right; s.of += r.answered; hit = true; }
    if (hit) this.save();
  }
  practice({ grade, subjects, topic, show, count }) {
    const pick = { grade, subjects: Array.isArray(subjects) ? subjects : [], topic, show }, list = fromBank(this.live, pick, Math.min(20, Math.max(1, count | 0)), false, () => crypto.randomInt(2 ** 32) / 2 ** 32);
    return { questions: list.map(({ text, options, correct, explain, source, subject }) => ({ text, options, correct, explain, source, subject })) };
  }
  check({ grade, subject, topic, count }) {
    if (!Number.isInteger(grade) || grade < 1 || grade > 6 || !Object.hasOwn(SUBJECTS, subject)) throw new Error('בחרו רמה ונושא');
    if (topic && !this.seed.some(q => q.subject === 'parasha' && q.topic === topic)) throw new Error('פרשה לא מוכרת');
    return { grade, subject, topic: subject === 'parasha' ? topic || '' : '', count: Math.min(10, Math.max(1, count | 0)) };
  }
  start(req) {
    if (!this.ai) throw new Error('כתיבת שאלות עם AI כבויה. שאלות חדשות מגיעות עם כל גרסה');
    if (this.busy) throw new Error('כבר נכתבות שאלות. חכו רגע');
    const ask = this.check(req); if (this.left() < ask.count) throw new Error('הגעתם למכסה היומית של שאלות חדשות');
    this.busy = true; this.last = ''; this.d.used += ask.count; this.save();
    return this.run(ask).then(n => { this.last = n.added ? `${n.added} שאלות מחכות לאישור${n.dropped ? `, ו-${n.dropped} נפסלו בבדיקה` : ''}` : 'כל השאלות נפסלו בבדיקה. נסו שוב'; })
      .catch(e => { console.error('יצירת שאלות נכשלה:', e.message); this.last = /[\u05d0-\u05ea]/.test(e.message) ? e.message : 'יצירת השאלות נכשלה. נסו שוב'; }).finally(() => { this.busy = false; });
  }
  async run(ask) {
    const known = [...this.seed, ...this.d.added, ...this.d.pending], same = known.filter(q => q.grade === ask.grade && q.subject === ask.subject && (!ask.topic || q.topic === ask.topic));
    const { ok, dropped } = await this.ai.generate({ ...ask, avoid: same.map(q => q.text) });
    const seen = new Set([...known.map(idOf), ...this.d.hidden]); let added = 0;
    for (const q of ok) { const id = idOf(q); if (seen.has(id)) continue; seen.add(id); this.d.pending.push({ ...q, id, ai: true }); added++; }
    this.save(); return { added, dropped: dropped + ok.length - added };
  }
  /* מילוי אוטומטי: הכיתה והנושא שיש בהם הכי מעט שאלות. חשבון כבר מכוסה היטב */
  refill(count = 5) {
    if (!this.ai || this.busy || this.d.pending.length >= 30 || this.left() < count) return null;
    const cells = []; for (let grade = 1; grade <= 6; grade++) for (const subject of Object.keys(SUBJECTS)) cells.push({ grade, subject, count, n: [...this.live, ...this.d.pending].filter(q => q.grade === grade && q.subject === subject).length });
    return this.start(cells.sort((a, b) => a.n - b.n)[0]);
  }
}
module.exports = { Bank };
