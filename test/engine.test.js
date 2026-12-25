const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { Room, validateQuiz, TRAITS } = require('../public/engine.js');
const Q = { title: 'בדיקה', questions: [
  { type: 'choice', text: 'א', options: ['1', '2', '3', '4'], correct: 2, seconds: 20, explain: 'סוד-ההסבר' },
  { type: 'order', text: 'ב', options: ['ראשון', 'שני', 'שלישי'], seconds: 20 },
  { type: 'poll', text: 'ג', options: ['x', 'y'], seconds: 20 }] };
function setup(opts = {}, n = 2) {
  let t = 1000, timer = null;
  const room = new Room({ quiz: Q, pin: '1', approve: false, now: () => t, schedule: (fn, ms) => { const me = timer = { fn, at: t + ms }; return () => { if (timer === me) timer = null; }; }, ...opts });
  const tick = ms => { const end = t + ms; while (timer && timer.at <= end) { const x = timer; timer = null; t = x.at; x.fn(); } t = end; };
  const p = Array.from({ length: n }, (_, i) => room.join({ fruit: 0, trait: i }).id);
  const open = () => { room.host('next'); tick(3500); assert.equal(room.phase, 'active'); };
  return { room, tick, p, open };
}
test('התשובה הנכונה וההסבר לא נשלחים לפני החשיפה', () => {
  const { room, tick, p, open } = setup(); open();
  for (const v of [room.view('player', p[0]), room.view('host')]) { const s = JSON.stringify(v); assert.ok(!s.includes('correct') && !s.includes('סוד-ההסבר') && !s.includes('solution')); }
  tick(21000); assert.equal(room.view('player', p[0]).q.correct, 2);
});
test('קצב רגוע: תשובה נכונה איטית שווה כמו מהירה', () => {
  const { room, tick, p, open } = setup(); open();
  room.answer(p[0], 2); tick(15000); room.answer(p[1], 2); tick(6000);
  assert.equal(room.players.get(p[0]).score, 1000); assert.equal(room.players.get(p[1]).score, 1000);
});
test('קצב מהיר: מהיר מקבל יותר, ואיטי מקבל לפחות חצי', () => {
  const { room, tick, p, open } = setup({ pace: 'fast' }); open();
  room.answer(p[0], 2); tick(15000); room.answer(p[1], 2); tick(6000);
  assert.equal(room.players.get(p[0]).score, 1000); assert.equal(room.players.get(p[1]).score, 625);
});
test('אפשר לשנות תשובה עד הסוף, ואז לא', () => {
  const { room, tick, p, open } = setup(); open();
  room.answer(p[0], 0); room.answer(p[0], 2); tick(21000);
  assert.equal(room.players.get(p[0]).score, 1000); assert.throws(() => room.answer(p[0], 0), /הזמן נגמר/);
});
test('כשכולם ענו נשארות 3 שניות לשינוי', () => {
  const { room, tick, p, open } = setup(); open();
  room.answer(p[0], 2); room.answer(p[1], 1); assert.equal(room.phase, 'active');
  tick(2000); room.answer(p[1], 2); tick(2000); assert.equal(room.phase, 'reveal'); assert.equal(room.players.get(p[1]).score, 1000);
});
test('בלי שעון: רק המארח סוגר', () => {
  const { room, tick, p, open } = setup({ pace: 'open' }); open(); room.answer(p[0], 2); room.answer(p[1], 2);
  tick(9e6); assert.equal(room.phase, 'active'); room.host('next'); assert.equal(room.phase, 'reveal');
});
test('שאלת סדר: תשובה מלאה, וניקוד חלקי', () => {
  const { room, tick, p, open } = setup(); open(); tick(21000); open();
  const v = room.view('player', p[0]).q.options; assert.notDeepEqual(v, Q.questions[1].options);
  room.answer(p[0], Q.questions[1].options.map(o => v.indexOf(o)));
  room.answer(p[1], ['ראשון', 'שלישי', 'שני'].map(o => v.indexOf(o))); tick(21000);
  assert.equal(room.players.get(p[0]).score, 1000); assert.equal(room.players.get(p[1]).score, 100);
});
test('סיבוב שני חוזר על מה שפוספס ומודד שיפור', () => {
  const { room, tick, p, open } = setup(); open(); tick(21000); open(); tick(21000); open(); tick(21000);
  room.host('next'); assert.equal(room.phase, 'second'); assert.equal(room.view('host').again.length, 2);
  open(); const right = room.view('player', p[0]); assert.equal(right.number, 1); assert.equal(right.second, true);
  const q = room.q, i = q.type === 'choice' ? right.q.options.indexOf('3') : q.options.map(o => right.q.options.indexOf(o));
  room.answer(p[0], i); tick(21000); assert.equal(room.players.get(p[0]).score, 500); assert.equal(room.players.get(p[0]).fixed, 1);
  open(); tick(21000); room.host('next'); assert.equal(room.phase, 'ended');
  assert.deepEqual(room.view('host').goal, { now: 0, before: 0, after: 25 });
});
test('אישור, הסרה, נעילה וכינוי כפול', () => {
  const { room } = setup({ approve: true }, 0); const a = room.join({ fruit: 1, trait: 1 });
  assert.throws(() => room.host('next'), /משתתף/); assert.throws(() => room.join({ fruit: 1, trait: 1 }), /תפוס/);
  assert.equal(room.view('player', a.id).players, undefined);
  room.host('approve', { id: a.id }); room.host('kick', { id: a.id }); assert.deepEqual(room.view('player', a.id), { role: 'player', phase: 'out' });
  room.host('lock', { on: true }); assert.throws(() => room.join({ fruit: 2, trait: 2 }), /נעול/);
});
test('לחיצה כפולה לא מדלגת על שאלה', () => { const { room } = setup(); const s = room.view('host').step; room.host('next', { from: s }); room.host('next', { from: s }); assert.equal(room.phase, 'ready'); });
test('קלט פסול נדחה', () => {
  const { room, p, open } = setup(); open();
  for (const v of [-1, 9, '2', null, [0], 1.5]) assert.throws(() => room.answer(p[0], v));
  for (const bad of [null, {}, { title: 'x', questions: [] }, { title: 'x', questions: [{ type: 'choice', text: 'a', options: ['1', '1'], correct: 0 }] }, { title: 'x', questions: [{ type: 'choice', text: 'a', options: ['1', '2'], correct: 5 }] }]) assert.throws(() => validateQuiz(bad));
  const f = setup({ names: 'free' }, 0).room; assert.throws(() => f.join({ fruit: 0, name: '<b>x</b>' })); assert.equal(f.join({ fruit: 0, name: ' נועה  ל ' }).name, 'נועה ל');
});
test('כל החידונים המצורפים תקינים', () => { const d = path.join(__dirname, '../quizzes'); for (const f of fs.readdirSync(d)) validateQuiz(JSON.parse(fs.readFileSync(path.join(d, f)))); });
test('אחרי הסיום, התנתקות לא דוחה את המחיקה', () => { const { room, tick, p } = setup(); tick(50); room.host('end'); const t = room.touched; tick(60000); room.setConnected(p[0], false); assert.equal(room.touched, t); });
