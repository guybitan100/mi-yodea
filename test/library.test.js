const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Library } = require('../library.js'), { createServer } = require('../server.js'), { Room, validateQuiz } = require('../public/engine.js');
const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const quiz = { title: 'החברה שלנו', questions: [{ type: 'choice', text: 'שאלה', options: ['א', 'ב'], correct: 1, points: 2, image: px }, { type: 'choice', text: 'שנייה', options: ['א', 'ב'], correct: 0, image: px }] };
test('המנהל שומר, מעדכן ומוחק, והכול נשאר אחרי הפעלה מחדש', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-')), s = createServer({ password: 'x', library: new Library(dir) }); await new Promise(r => s.listen(0, r)); const base = `http://127.0.0.1:${s.address().port}/api/`;
  const post = async (p, d) => { const r = await fetch(base + p, { method: 'POST', body: JSON.stringify(d) }); return { status: r.status, body: await r.json() }; };
  assert.equal((await post('quizzes', { op: 'save', quiz })).status, 401);
  const a = (await post('quizzes', { password: 'x', op: 'save', quiz })).body; await post('quizzes', { password: 'x', op: 'save', quiz: { ...a, title: 'חדש' } });
  assert.deepEqual(new Library(dir).list.map(q => q.title), ['חדש']); assert.equal((await post('host', { password: 'x' })).body.mine.length, 1);
  assert.equal((await post('quizzes', { password: 'x', op: 'save', quiz: { title: 'x', questions: [] } })).status, 400);
  const r = (await post('rooms', { password: 'x', quiz, settings: { approve: false } })).body, img = i => fetch(`${base}rooms/${r.pin}/img/${i}`);
  assert.equal((await img(0)).status, 404); await post(`rooms/${r.pin}/join`, { fruit: 0, trait: 0 }); await post(`rooms/${r.pin}/act`, { token: r.token, action: 'next' });
  const ok = await img(0); assert.equal(ok.status, 200); assert.equal(ok.headers.get('content-type'), 'image/png'); assert.equal((await img(1)).status, 404); // התמונה הבאה לא דולפת
  await post('quizzes', { password: 'x', op: 'drop', id: a.id }); assert.equal(new Library(dir).list.length, 0); s.closeAllConnections(); s.close();
});
test('ניקוד כפול, ותמונות פסולות נדחות', () => {
  const room = new Room({ quiz, pin: '1', approve: false, schedule: () => () => {} }), p = room.join({ fruit: 0, trait: 0 }); room.host('next'); room.host('next'); room.answer(p.id, 1); room.host('next'); assert.equal(p.score, 2000);
  for (const image of ['https://x.com/a.png', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA"onerror=', 'data:image/png;base64,' + 'A'.repeat(200000)]) assert.throws(() => validateQuiz({ title: 'x', questions: [{ ...quiz.questions[0], image }] }), /תמונה/);
});
test('קובץ חידונים פגום עוצר עם הודעה ברורה ולא נדרס', () => { for (const bad of ['{}', 'null', '[{"id"']) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-')); fs.writeFileSync(path.join(dir, 'quizzes.json'), bad); assert.throws(() => new Library(dir), /quizzes\.json פגום/); assert.equal(fs.readFileSync(path.join(dir, 'quizzes.json'), 'utf8'), bad); } });
