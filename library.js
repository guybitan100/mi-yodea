'use strict';
/* החידונים שהמנהל בנה. נשמרים ב-data/quizzes.json */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { validateQuiz, GameError } = require('./public/engine.js');
class Library {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true }); this.file = path.join(dir, 'quizzes.json');
    /* קובץ פגום עוצר את ההפעלה בכוונה, כדי לא לדרוס חידונים */
    try { this.list = fs.existsSync(this.file) ? JSON.parse(fs.readFileSync(this.file, 'utf8')) : []; if (!Array.isArray(this.list)) throw new Error('לא רשימה'); } catch (e) { throw new Error(`הקובץ ${this.file} פגום. שחזרו אותו מגיבוי, או העבירו אותו הצידה כדי להתחיל מחדש (${e.message})`); }
  }
  write(list) { const tmp = this.file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(list)); fs.renameSync(tmp, this.file); this.list = list; }
  save(raw) {
    const quiz = validateQuiz(raw), at = this.list.findIndex(q => q.id === raw.id);
    if (at < 0 && this.list.length >= 300) throw new GameError('full', 'אפשר לשמור עד 300 חידונים');
    const item = { id: at < 0 ? crypto.randomBytes(8).toString('hex') : raw.id, ...quiz };
    this.write(at < 0 ? [item, ...this.list] : this.list.map((q, i) => i === at ? item : q)); return item;
  }
  drop(id) { this.write(this.list.filter(q => q.id !== id)); }
}
module.exports = { Library };
