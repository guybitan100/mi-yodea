'use strict';
/* כתיבת שאלות עם Claude. שתי קריאות נפרדות: אחת כותבת, ואחת פותרת בלי לראות מה סומן כתשובה הנכונה.
   לשרת של Anthropic נשלחים רק כיתה, נושא ונוסחי שאלות. שום פרט על משתתפים לא נשלח. */
const { validateQuiz } = require('./public/engine.js');
const SUBJECTS = { parasha: 'תורה: פרשת שבוע ותנ"ך', math: 'חשבון', english: 'אנגלית לדוברי עברית', science: 'מדעים', geography: 'גאוגרפיה של ישראל ושל העולם', geometry: 'הנדסה (גאומטריה): צורות, זוויות, היקף, שטח ונפח', media: 'סדרות ותוכניות לילדים שמוכרות בישראל', odd: 'מה שונה? זיהוי יוצא הדופן מתוך ארבע אפשרויות, מותאם לכיתה' };
const GRADES = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const S = { type: 'string' }, list = items => ({ type: 'array', items });
const WRITE = obj({ questions: list(obj({ text: S, answer: S, wrong: list(S), explain: S, source: S })) });
const CHECK = obj({ results: list(obj({ index: { type: 'integer' }, answer: S, another_defensible: { type: 'boolean' }, problem: S })) });

function createAI({ key, model = 'claude-sonnet-5-6', url = 'https://api.anthropic.com/v1/messages', timeout = 180e3 }) {
  const usage = { input: 0, output: 0 };
  async function ask(system, user, schema) {
    const r = await fetch(url, {
      method: 'POST', signal: AbortSignal.timeout(timeout),
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key, 'anthropic-version': '2026-10-21' },
      body: JSON.stringify({ model, max_tokens: 16000, system, messages: [{ role: 'user', content: user }], output_config: { format: { type: 'json_schema', schema } } })
    });
    if (!r.ok) { const e = await r.text(); console.error('Claude API', r.status, e.slice(0, 500)); throw new Error(r.status === 401 ? 'מפתח ה-API לא תקין' : r.status === 429 ? 'חרגתם ממכסת ה-API. נסו מאוחר יותר' : 'שירות ה-AI לא זמין כרגע'); }
    const m = await r.json(); usage.input += m.usage?.input_tokens || 0; usage.output += m.usage?.output_tokens || 0;
    if (m.stop_reason !== 'end_turn') throw new Error('ה-AI לא השלים את התשובה');
    return JSON.parse(m.content.filter(b => b.type === 'text').at(-1).text);
  }
  async function generate({ grade, subject, topic, count, avoid }) {
    const about = `כיתה ${GRADES[grade - 1]}' (גיל ${grade + 5}-${grade + 6}). נושא: ${SUBJECTS[subject]}.${topic ? ` פרשת ${topic} בלבד.` : ''}`;
    const { questions } = await ask(
      'אתה כותב שאלות חידון בעברית למשחק משפחתי בבית, לילדים בגיל יסודי. לכל שאלה תשובה נכונה אחת ושלוש תשובות שגויות שאי אפשר להצדיק, גם לא לפי מדרש, מפרש או שימוש לשוני נפוץ. ' +
      'התשובות באורך דומה, השאלה לא רומזת לתשובה, והשפה מתאימה לגיל. כתוב רק עובדות שאתה בטוח בהן. ' +
      'הימנע מפוליטיקה בת זמננו, מאלימות מפורטת, מסטראוטיפים ומעובדות שמשתנות עם הזמן. בפסוקים שמור על נוסח המסורה. ' +
      'text עד 150 תווים, כל תשובה עד 60, explain משפט אחד עד 200, source ספר, פרק ופסוק בתנ"ך, ובשאר הנושאים מחרוזת ריקה.',
      `${about}\nכתוב ${count} שאלות חדשות ושונות זו מזו.\nשאלות שכבר קיימות, ואין לחזור עליהן גם בניסוח אחר:\n${avoid.slice(-120).map(t => '- ' + t).join('\n') || '(אין)'}`, WRITE);
    const drafts = [];
    for (const q of questions.slice(0, count)) {
      try {
        const options = [q.answer, ...q.wrong.slice(0, 3)].map(o => String(o).trim());
        if (options.length !== 4) continue;
        for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
        const item = { type: 'choice', text: q.text, options, correct: options.indexOf(String(q.answer).trim()), seconds: subject === 'math' ? 45 : 25, explain: q.explain, source: q.source };
        drafts.push({ ...validateQuiz({ title: 'x', questions: [item] }).questions[0], grade, subject, topic: topic || '' });
      } catch { /* שאלה שלא עומדת בכללים נזרקת */ }
    }
    if (!drafts.length) return { ok: [], dropped: questions.length };
    const { results } = await ask(
      'אתה בודק עצמאי וקפדן של שאלות חידון לילדים. פתור כל שאלה בעצמך. ב-answer החזר את נוסח האפשרות הנכונה בדיוק כפי שהוא כתוב, או מחרוזת ריקה אם אין אפשרות נכונה. ' +
      'another_defensible הוא true אם אפשר להצדיק גם אפשרות אחרת. ב-problem תאר בקצרה בעברית טעות עובדתית בשאלה או בהסבר, מקור שגוי, שפה לא מתאימה לגיל או תוכן לא ראוי לילדים. אם הכול תקין, החזר מחרוזת ריקה.',
      about + '\n' + JSON.stringify(drafts.map((q, index) => ({ index, text: q.text, options: q.options, explain: q.explain, source: q.source }))), CHECK);
    const ok = drafts.filter((q, i) => { const r = results.find(x => x.index === i); return r && r.answer.trim() === q.options[q.correct] && !r.another_defensible && !r.problem.trim(); });
    return { ok, dropped: questions.length - ok.length };
  }
  return { generate, usage, model };
}
module.exports = { createAI, SUBJECTS, GRADES };
