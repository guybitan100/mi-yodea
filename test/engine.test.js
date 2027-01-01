const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { Room, validateQuiz, TRAITS, leadMs, introMs } = require('../public/engine.js');
const Q = { title: 'בדיקה', questions: [
  { type: 'choice', text: 'א', options: ['1', '2', '3', '4'], correct: 2, seconds: 20, explain: 'סוד-ההסבר' },
  { type: 'order', text: 'ב', options: ['ראשון', 'שני', 'שלישי'], seconds: 20 },
  { type: 'poll', text: 'ג', options: ['x', 'y'], seconds: 20 }] };
function setup(opts = {}, n = 2) {
  let t = 1000, timer = null;
  const room = new Room({ quiz: Q, pin: '1', approve: false, now: () => t, schedule: (fn, ms) => { const me = timer = { fn, at: t + ms }; return () => { if (timer === me) timer = null; }; }, ...opts });
  const tick = ms => { const end = t + ms; while (timer && timer.at <= end) { const x = timer; timer = null; t = x.at; x.fn(); } t = end; };
  const p = Array.from({ length: n }, (_, i) => room.join({ fruit: 0, trait: i }).id);
  const open = () => { room.host('next'); assert.equal(room.phase, 'ready'); tick(room.span); assert.equal(room.phase, 'active'); }; // אחרי זמן הקריאה התשובות מופיעות והשעון מתחיל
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
test('כשכולם ענו השעון נעצר והתשובה נחשפת מיד', () => {
  const { room, tick, p, open } = setup({}, 3); open(); tick(2000);
  room.answer(p[0], 1); room.answer(p[0], 2); room.answer(p[1], 1); assert.equal(room.phase, 'active'); // עד שהאחרון עונה אפשר לשנות
  room.answer(p[2], 2); assert.equal(room.phase, 'reveal'); assert.equal(room.players.get(p[0]).score, 1000);
  tick(5000); assert.equal(room.phase, 'reveal'); assert.equal(room.report.length, 1); // הטיימר הישן לא חושף שוב
  const w = setup({ mode: 'bluff', quiz: many(1) }); toWrite(w); w.room.write(w.p[0], 'אחת'); assert.equal(w.room.phase, 'write'); w.room.write(w.p[1], 'שתיים'); assert.equal(w.room.phase, 'active');
  const k = setup(); k.open(); k.room.answer(k.p[0], 2); k.room.host('kick', { id: k.p[1] }); assert.equal(k.room.phase, 'reveal');
});
test('3 שניות נשארות כשמי שלא ענה התנתק, בבחירה כמה בטוחים ובסימון על תמונה', () => {
  const d = just({ type: 'pin', text: 'איפה?', image: PIC, correct: { x: .5, y: .5 }, r: .1, ratio: 1 }, {}, 1); d.open(); d.room.answer(d.p[0], { x: 0, y: 0 }); assert.equal(d.room.phase, 'active'); d.tick(2000); d.room.answer(d.p[0], { x: .5, y: .5 }); d.tick(2000); assert.equal(d.room.phase, 'reveal'); assert.equal(d.room.players.get(d.p[0]).score, 1000);
  const a = setup(), r = a.room; a.open(); r.answer(a.p[0], 2); r.setConnected(a.p[1], false); assert.equal(r.phase, 'active'); a.tick(1000); r.setConnected(a.p[1], true); r.answer(a.p[1], 2); assert.equal(r.phase, 'reveal'); assert.equal(r.players.get(a.p[1]).score, 1000);
  const e = setup({ quiz: many(3) }); e.open(); e.room.setConnected(e.p[1], false); e.room.answer(e.p[0], 2); assert.equal(e.room.phase, 'active'); e.tick(3800); assert.equal(e.room.phase, 'reveal'); // התנתק לפני שהאחרים ענו
  e.open(); e.room.answer(e.p[0], 2); assert.equal(e.room.phase, 'reveal'); // בשאלה הבאה כבר לא מחכים לו
  e.open(); const l = Room.load(JSON.parse(JSON.stringify(e.room.dump())), { schedule: () => () => {} }); l.host('next'); l.setConnected(e.p[0], true); l.answer(e.p[0], 2); assert.equal(l.phase, 'active'); l.setConnected(e.p[1], true); l.answer(e.p[1], 2); assert.equal(l.phase, 'reveal'); // אחרי רענון מחכים למי שעוד לא חזר
  const b = setup(); b.open(); b.room.answer(b.p[0], 2); b.room.setConnected(b.p[1], false); b.tick(3800); assert.equal(b.room.phase, 'reveal');
  const c = setup({ mode: 'sure' }); c.open(); c.p.forEach(i => c.room.answer(i, 2)); assert.equal(c.room.phase, 'active'); c.tick(2000); c.room.setSure(c.p[1], 2); c.tick(2000); assert.equal(c.room.phase, 'reveal'); assert.deepEqual(c.p.map(i => c.room.players.get(i).score), [500, 1500]);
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
test('לחיצה כפולה לא מדלגת על שאלה ולא סוגרת שאלה שרק נפתחה', () => { const { room, tick } = setup(), press = () => room.host('next', { from: room.view('host').step }), s = room.view('host').step; room.host('next', { from: s }); room.host('next', { from: s }); press(); tick(300); press(); assert.equal(room.phase, 'ready'); tick(500); press(); assert.equal(room.phase, 'active'); press(); tick(300); press(); assert.equal(room.phase, 'active'); tick(500); press(); assert.equal(room.phase, 'reveal'); });
test('השאלה מופיעה לבד לפי האורך שלה, ואז התשובות והשעון מתחילים יחד', () => {
  const play = wait => { const { room, tick, p } = setup({ quiz: many(1), pace: 'fast' }); room.host('next'); assert.throws(() => room.answer(p[0], 2)); tick(room.span + wait); room.answer(p[0], 2); return [room.players.get(p[0]).took, (room.host('next'), room.players.get(p[0]).score)]; };
  assert.deepEqual(play(0), [0, 1000]); assert.deepEqual(play(10000), [10000, 750]);
  const { room, tick } = setup(); room.host('next'); tick(22600); assert.equal(room.phase, 'active'); tick(200); assert.equal(room.phase, 'reveal'); // 2 + 20 שניות, ועוד 0.7 לתשובות שבדרך
  assert.equal(leadMs('א'), 2000); assert.equal(leadMs('א'.repeat(50), ['ב'.repeat(25)]), 4000); assert.equal(leadMs('א'.repeat(900)), 6000);
  assert.equal(introMs('א'), 2000); assert.equal(introMs('א'.repeat(900)), 4000);
  const w = just({ type: 'typed', text: 'א', options: Array(3).fill().map((_, i) => 'ב'.repeat(30) + i) }); w.room.host('next'); assert.equal(w.room.span, 2000); // אורך ההשהיה לא מגלה תשובה מוקלדת
});
test('עד שהתשובות מופיעות הן לא נשלחות לאף מסך, ואז יש את כל הזמן', () => {
  const { room, tick, p } = setup(), views = () => [room.view('player', p[0]), room.view('host')]; room.host('next');
  for (const v of views()) { assert.equal(v.phase, 'ready'); assert.equal(v.q.text, 'א'); assert.equal(v.q.options, undefined); assert.equal(v.endsAt - v.now, 2000); assert.equal(v.span, 2000); assert.ok(!JSON.stringify(v).includes('סוד-ההסבר')); }
  tick(2000); for (const v of views()) { assert.equal(v.phase, 'active'); assert.equal(v.q.options.length, 4); assert.equal(v.endsAt - v.now, 20000); }
  room.host('next'); room.host('next'); assert.equal(room.phase, 'ready'); assert.equal(room.index, 1); room.host('next'); assert.equal(room.phase, 'active'); // המארח יכול לדלג על ההמתנה
});
test('קלט פסול נדחה', () => {
  const { room, p, open } = setup(); open();
  for (const v of [-1, 9, '2', null, [0], 1.5]) assert.throws(() => room.answer(p[0], v));
  for (const bad of [null, {}, { title: 'x', questions: [] }, { title: 'x', questions: [{ type: 'choice', text: 'a', options: ['1', '1'], correct: 0 }] }, { title: 'x', questions: [{ type: 'choice', text: 'a', options: ['1', '2'], correct: 5 }] }]) assert.throws(() => validateQuiz(bad));
  const f = setup({ names: 'free' }, 0).room; assert.throws(() => f.join({ fruit: 0, name: '<b>x</b>' })); assert.equal(f.join({ fruit: 0, name: ' נועה  ל ' }).name, 'נועה ל');
});
test('חידון שכולל את כל הסוגים תקין', () => validateQuiz(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/all-types.json')))));
test('אחרי הסיום, התנתקות לא דוחה את המחיקה', () => { const { room, tick, p } = setup(); tick(50); room.host('end'); const t = room.touched; tick(60000); room.setConnected(p[0], false); assert.equal(room.touched, t); });
/* ---------- גרסה 2 ---------- */
const { matches } = require('../public/engine.js');
const one = q => ({ title: 'x', questions: [{ seconds: 20, text: 'ש', ...q }] });
test('כמה תשובות נכונות: מלא, חלקי, וסימון הכול לא משתלם', () => {
  const { room, tick, p, open } = setup({ quiz: one({ type: 'multi', options: ['a', 'b', 'c', 'd'], correct: [0, 2] }) }, 4); open();
  room.answer(p[0], [2, 0]); room.answer(p[1], [0]); room.answer(p[2], [0, 1, 2, 3]); room.answer(p[3], [1]); assert.throws(() => room.answer(p[3], [])); assert.throws(() => room.answer(p[3], [1, 1])); tick(9000);
  assert.deepEqual(p.map(i => room.players.get(i).score), [1000, 250, 0, 0]); assert.deepEqual(room.view('host').q.correct, [0, 2]); assert.equal(room.rightCount, 1);
});
test('תשובה כתובה: סלחנות בעברית, דיוק באנגלית, והמארח יכול לקבל תשובה', () => {
  assert.ok(matches('יְרוּשָׁלַיִם', ['ירושלים']) && matches('ירושליים', ['ירושלים']) && matches('צהל', ['צה"ל'])); assert.ok(!matches('ירדן', ['ירדנ']) && !matches('hause', ['house']) && matches('House ', ['house']) && !matches('', ['x']) && !matches('1949', ['1948']));
  const { room, tick, p, open } = setup({ quiz: one({ type: 'typed', options: ['סוד-התשובה'], explain: 'e' }) }, 3); open();
  for (const v of [room.view('player', p[0]), room.view('host')]) assert.ok(!JSON.stringify(v).includes('סוד-התשובה')); assert.equal(room.view('remote').key, 'סוד-התשובה');
  room.answer(p[0], 'סוד התשובה'); room.answer(p[1], 'מילה אחרת'); room.answer(p[2], 'מילה  אחרת!'); tick(9000);
  assert.ok(!JSON.stringify(room.view('host')).includes('מילה')); assert.deepEqual(room.view('remote').others, [{ text: 'מילה אחרת', n: 2 }]);
  room.host('accept', { text: 'מילה אחרת' }); room.host('accept', { text: 'מילה אחרת' }); assert.deepEqual(p.map(i => room.players.get(i).score), [1000, 1000, 1000]); assert.equal(room.report[0].right, 3); assert.equal(room.view('host').q.right, 3); assert.equal(room.missedMost().length, 0);
});
test('ניחוש מספר: בתוך הסטייה מלא, והכי קרוב חצי', () => {
  const { room, tick, p, open } = setup({ quiz: one({ type: 'number', correct: 100, margin: 5 }) }, 4); open(); assert.ok(!('correct' in room.view('host').q));
  room.answer(p[0], 104); room.answer(p[1], 120); room.answer(p[2], 500); tick(21000); assert.deepEqual(p.map(i => room.players.get(i).score), [1000, 0, 0, 0]);
  const b = setup({ quiz: one({ type: 'number', correct: 100 }) }, 3); b.open(); b.room.answer(b.p[0], 90); b.room.answer(b.p[1], 110); b.room.answer(b.p[2], 200); b.tick(9000); assert.deepEqual(b.p.map(i => b.room.players.get(i).score), [500, 500, 0]);
  const c = setup({ quiz: one({ type: 'number', correct: 1 }) }, 1); c.open(); c.tick(21000); assert.equal(c.room.phase, 'reveal'); assert.equal(c.room.view('host').q.best, null);
  for (const v of ['5', NaN, Infinity, null]) { const d = setup({ quiz: one({ type: 'number', correct: 1 }) }, 1); d.open(); assert.throws(() => d.room.answer(d.p[0], v)); }
});
test('קבוצות: חלוקה שווה, ניקוד ממוצע, ומעבר קבוצה', () => {
  const { room, tick, p, open } = setup({ teams: 2 }, 3); assert.deepEqual(p.map(i => room.players.get(i).team), [0, 1, 0]);
  open(); room.answer(p[0], 2); room.answer(p[1], 2); tick(21000); assert.equal(room.view('host').teams, undefined); room.host('team', { id: p[2] }); room.host('end');
  assert.deepEqual(room.view('player', p[0]).teams.map(t => [t.i, t.score, t.n, t.place]), [[0, 1000, 1, 1], [1, 500, 2, 2]]);
});
test('משחק נוסף: אותם משתתפים מתחילים מאפס', () => {
  const { room, tick, p, open } = setup(); open(); room.answer(p[0], 2); tick(21000); room.host('again'); assert.equal(room.phase, 'reveal');
  room.host('end'); room.host('again'); assert.equal(room.phase, 'lobby'); assert.equal(room.active().length, 2); assert.equal(room.players.get(p[0]).score, 0); assert.equal(room.report.length, 0);
  tick(500); room.host('lock', { on: false }); assert.equal(room.touched, room.now()); open(); room.answer(p[1], 2); tick(21000); assert.equal(room.players.get(p[1]).score, 1000);
});
test('תגובות: רק בין שאלות, ובקצב מוגבל', () => {
  const got = [], { room, tick, p, open } = setup({ onEmote: e => got.push(e.i) }); room.emote(p[0], 1); room.emote(p[0], 2); tick(1000); room.emote(p[0], 9); room.emote(p[0], 3); open(); room.emote(p[0], 0); assert.deepEqual(got, [1, 3]);
  const off = setup({ emotes: false, onEmote: () => assert.fail() }); off.room.emote(off.p[0], 1);
});
test('ערבוב: כל השאלות מופיעות פעם אחת והתשובה נשארת נכונה', () => {
  let n = 7; const rand = () => (n = (n * 16807) % 2147483647) / 2147483647, quiz = { title: 'x', questions: Array.from({ length: 6 }, (_, i) => ({ type: 'choice', text: 'ש' + i, options: ['טוב', 'ב', 'ג', 'ד'], correct: 0, seconds: 20 })) };
  const { room, tick, p, open } = setup({ quiz, shuffle: true, rand }, 1); const seen = []; for (let i = 0; i < 6; i++) { open(); const q = room.view('player', p[0]).q; seen.push(q.text); room.answer(p[0], q.options.indexOf('טוב')); tick(9000); }
  assert.equal(new Set(seen).size, 6); assert.notDeepEqual(seen, quiz.questions.map(q => q.text)); assert.equal(room.players.get(p[0]).score, 6000);
});
test('ממצאי בדיקת האיכות: קרוב שלא נחשב, תגובה פסולה, קבלת תשובה בטבלה, סדר של שניים, מספרים כתובים', () => {
  const a = setup({ quiz: one({ type: 'number', correct: 15, closest: false }) }, 1); a.open(); a.room.answer(a.p[0], 16); a.tick(9000); assert.equal(a.room.players.get(a.p[0]).score, 0);
  const got = []; const b = setup({ onEmote: e => got.push(e) }); b.room.emote(b.p[0], 'map'); assert.equal(got.length, 0);
  const c = setup({ board: true, quiz: { title: 'x', questions: [{ type: 'typed', text: 'א', options: ['כן'] }, { type: 'typed', text: 'ב', options: ['כן'] }] } }, 1); c.open(); c.room.answer(c.p[0], 'כן'); c.tick(9000); c.room.host('next'); c.open(); c.room.answer(c.p[0], 'בטח'); c.tick(9000); c.room.host('next'); assert.equal(c.room.phase, 'board'); c.room.host('accept', { text: 'בטח' }); assert.equal(c.room.players.get(c.p[0]).last.gain, 1000); assert.equal(c.room.players.get(c.p[0]).streak, 2);
  const seen = new Set(); for (const r of [.1, .9]) { const d = setup({ rand: () => r, quiz: one({ type: 'order', options: ['1', '2'] }) }, 1); d.open(); seen.add(d.room.shown.join()); } assert.equal(seen.size, 2);
  assert.ok(!matches('35', ['3.5']) && matches('3.5', ['3.5']) && !matches('5', ['-5']));
  const e = setup({ teams: 2 }, 0); e.room.host('end'); assert.deepEqual(e.room.view('host').teams, []);
});
/* ---------- מצבי משחק ---------- */
const many = n => ({ title: 'x', questions: Array.from({ length: n }, (_, i) => ({ type: 'choice', text: 'ש' + i, options: ['1', '2', '3', '4'], correct: 2, seconds: 20 })) });
test('הישרדות: לב יורד בטעות, וחוזר אחרי שתיים ברצף', () => {
  const { room, tick, p, open } = setup({ quiz: many(7), mode: 'survive', teams: 2 }); assert.equal(room.settings.teams, 0); const [a, b] = p, L = () => room.players.get(b).lives;
  const round = v => { open(); room.answer(a, 2); if (v != null) room.answer(b, v); tick(21000); };
  round(0); assert.equal(L(), 2); round(null); round(1); assert.equal(L(), 0); round(1); assert.equal(L(), 0); round(2); assert.equal(L(), 0); round(2); assert.equal(L(), 1); assert.ok(room.players.get(b).last.back); assert.equal(room.view('player', b).me.lives, 1);
  room.host('end'); assert.deepEqual(room.view('host').board.map(x => x.lives), [3, 1]); room.host('again'); assert.equal(L(), 3);
});
test('הישרדות: תשובה שהמארח קיבל מחזירה את הלב', () => {
  const { room, tick, p, open } = setup({ mode: 'survive', quiz: one({ type: 'typed', options: ['כן'] }) }, 1); open(); room.answer(p[0], 'בטח'); tick(9000); assert.equal(room.players.get(p[0]).lives, 2); room.host('accept', { text: 'בטח' }); assert.equal(room.players.get(p[0]).lives, 3);
});
test('מסע משותף: כוכב כשלפחות חצי יודעים, והסיבוב השני מתקן', () => {
  const { room, tick, p, open } = setup({ quiz: many(3), mode: 'together' }); const round = (x, y) => { open(); room.answer(p[0], room.shown.indexOf(x)); room.answer(p[1], room.shown.indexOf(y)); tick(9000); };
  round(2, 0); assert.deepEqual(room.quest(), { stars: 1, all: 3, target: 3 }); round(0, 0); round(2, 2); assert.equal(room.quest().stars, 2); room.host('next'); assert.equal(room.phase, 'second'); round(2, 2); assert.equal(room.quest().stars, 3); round(2, 2); assert.equal(room.quest().stars, 3);
});
test('תיבות אוצר: רק מי שידע, פעם אחת, והתוכן מוסתר עד הבחירה', () => {
  const { room, tick, p, open } = setup({ quiz: many(2), mode: 'treasure' }); open(); room.answer(p[0], 2); room.answer(p[1], 0); tick(9000);
  assert.deepEqual(room.view('player', p[0]).me.chest, { pick: null }); assert.equal(room.view('player', p[1]).me.chest, undefined); room.pickChest(p[1], 0); room.pickChest(p[0], 7); room.pickChest(p[0], '0');
  const x = room.players.get(p[0]); x.chest.box = [['gift', .3], ['double', 1], ['plus', .1]]; room.pickChest(p[0], 0); room.pickChest(p[0], 1); assert.equal(x.score, 1300); assert.equal(room.players.get(p[1]).score, 300); assert.equal(room.view('player', p[1]).me.present, 300);
  open(); room.answer(p[0], 2); tick(21000); x.chest.box = [['double', 1], ['plus', .1], ['plus', .1]]; room.host('next'); assert.equal(x.score, 3300);
});
test('כמה בטוחים: יותר רווח, יותר סיכון, ואף פעם לא מתחת לאפס', () => {
  const { room, tick, p, open } = setup({ quiz: many(3), mode: 'sure' }, 3); open(); room.setSure(p[0], 2); room.setSure(p[1], 2); room.setSure(p[2], 9); room.answer(p[0], 2); room.answer(p[1], 0); room.answer(p[2], 2); tick(9000);
  const s = () => p.map(i => room.players.get(i).score); assert.deepEqual(s(), [1500, 0, 500]); open(); room.setSure(p[0], 2); room.setSure(p[2], 1); room.answer(p[0], 1); room.answer(p[2], 1); tick(21000); assert.deepEqual(s(), [700, 0, 200]); assert.equal(room.players.get(p[2]).last.lost, 300);
  open(); room.setSure(p[0], 2); tick(21000); assert.equal(s()[0], 700);
});
test('שמירה וטעינה של חדר באמצע שאלה', () => {
  const { room, tick, p, open } = setup({ quiz: many(3), mode: 'survive' }); open(); room.answer(p[0], 2); room.answer(p[1], 0); tick(9000); open(); let t = 50, job; const r = Room.load(JSON.parse(JSON.stringify(room.dump())), { now: () => t, schedule: f => { job = f; return () => {}; } });
  assert.equal(r.phase, 'ready'); assert.equal(r.index, 1); assert.equal(r.players.get(p[1]).lives, 2); assert.equal(r.pin, '1'); job(); r.setConnected(p[0], true); r.answer(p[0], 2); r.host('next'); assert.equal(r.players.get(p[0]).score, 2000); assert.equal(r.settings.mode, 'survive');
});
/* ---------- QA 2.1.0 ---------- */
test('תיבות אוצר: מתנה מהמשחק הקודם לא מופיעה אחרי "משחק נוסף"', () => {
  const { room, tick, p, open } = setup({ quiz: many(1), mode: 'treasure' }); open(); room.answer(p[0], 2); room.answer(p[1], 0); tick(9000);
  room.players.get(p[0]).chest.box = [['gift', .3], ['plus', .1], ['plus', .1]]; room.pickChest(p[0], 0); assert.equal(room.view('player', p[1]).me.present, 300);
  room.host('end'); room.host('again'); open(); room.answer(p[0], 0); room.answer(p[1], 0); tick(9000);
  assert.equal(room.players.get(p[1]).score, 0); assert.equal(room.view('player', p[1]).me.present, undefined);
});
test('תיבות אוצר: שתי מתנות באותה שאלה מוצגות יחד', () => {
  const { room, tick, p, open } = setup({ quiz: many(1), mode: 'treasure' }, 3); open(); room.answer(p[0], 2); room.answer(p[1], 2); room.answer(p[2], 0); tick(9000);
  for (const i of [p[0], p[1]]) { room.players.get(i).chest.box = [['gift', .3], ['plus', .1], ['plus', .1]]; room.pickChest(i, 0); }
  assert.equal(room.players.get(p[2]).score, 600); assert.equal(room.view('player', p[2]).me.present, 600);
});
test('כל מצב: סקר בלבד, שחקן יחיד, ומשחק נוסף', () => {
  for (const mode of ['classic', 'survive', 'together', 'treasure', 'sure']) {
    const s = setup({ mode, quiz: one({ type: 'poll', options: ['x', 'y'] }) }, 1); for (let g = 0; g < 2; g++) { s.open(); s.room.answer(s.p[0], 1); s.tick(21000); assert.equal(s.room.phase, 'reveal'); s.room.host('next'); assert.equal(s.room.phase, 'ended', mode); assert.equal(s.room.view('host').survey, true); assert.equal(s.room.players.get(s.p[0]).score, 0); if (mode === 'survive') assert.equal(s.room.players.get(s.p[0]).lives, 3); s.room.host('again'); }
    const a = setup({ mode, quiz: many(2) }, 1), x = a.room.players.get(a.p[0]); for (let g = 0; g < 2; g++) { for (const v of [2, 0]) { a.open(); a.room.answer(a.p[0], v); a.tick(9000); if (x.chest) { x.chest.box[1] = ['gift', .3]; a.room.pickChest(a.p[0], 1); assert.equal(x.score, 1300); assert.equal(x.chest.to, undefined); } } a.room.host('next'); assert.equal(a.room.phase, mode === 'survive' ? 'ended' : 'second'); if (mode !== 'survive') { a.open(); a.room.answer(a.p[0], a.room.shown.indexOf(2)); a.tick(9000); assert.equal(x.fixed, 1); a.room.host('next'); } assert.equal(a.room.phase, 'ended'); a.room.host('again'); assert.deepEqual([x.score, x.right, x.lives, x.fixed, x.chest], [0, 0, 3, 0, null]); }
  }
});
test('עד המקסימום: המשתתף ה-41 נדחה, ומי שיצא מפנה מקום', () => {
  const { room, p } = setup({ max: 40 }, 0), ids = []; for (let i = 0; i < 40; i++) ids.push(room.join({ fruit: i % 8, trait: Math.floor(i / 8) }).id);
  assert.throws(() => room.join({ fruit: 0, trait: 9 }), /מלא/); room.leave(ids[3]); room.join({ fruit: 0, trait: 9 }); assert.throws(() => room.join({ fruit: 0, trait: 10 }), /מלא/);
});
test('זמן שהמנהל קבע גובר על זמן השאלה, גם בניקוד מהיר', () => {
  const a = setup({ quiz: many(1), pace: 'fast', time: 10 }, 2); a.open(); assert.equal(a.room.view('player', a.p[0]).q.seconds, 10); a.room.answer(a.p[0], 2); a.tick(5000); a.room.answer(a.p[1], 2); a.tick(9000);
  assert.deepEqual(a.p.map(i => a.room.players.get(i).score), [1000, 750]);
  const b = setup({ quiz: many(1), time: 10 }, 2); b.open(); b.room.answer(b.p[0], 2); b.tick(9000); assert.equal(b.room.phase, 'active'); b.tick(2500); assert.equal(b.room.phase, 'reveal'); assert.equal(b.room.players.get(b.p[0]).score, 1000);
  for (const time of [7, '10', -1, NaN, null]) assert.equal(setup({ quiz: many(1), time }).room.settings.time, 0);
});
test('דמות: סוג, צבע ותוספת נשמרים, וערך לא תקין נדחה', () => {
  const { room } = setup({ approve: false }, 0), p = room.join({ fruit: 20108, trait: 0 }); assert.equal(room.view('player', p.id).me.fruit, 20108); assert.equal(p.name, 'אריה מהיר');
  for (const fruit of [16, 99, 800, 90000, -1, 1.5, '3', null, NaN, 1e12]) assert.throws(() => room.join({ fruit, trait: 1 }), /דמות/);
  assert.throws(() => room.join({ fruit: 8, trait: 0 }), /תפוס/); // אותו כינוי, גם אם הצבע אחר
});
const PIC = 'data:image/png;base64,iVBORw0KGgo=', just = (q, o, n) => setup({ quiz: { title: 'x', questions: [q] }, ...o }, n);
const toWrite = a => { a.room.host('next'); a.tick(a.room.span); assert.equal(a.room.phase, 'write'); };
test('ממציאים תשובה: מזהים את האמת ומבלבלים אחרים', () => {
  const a = just({ type: 'typed', text: 'בירת פרו?', options: ['לימה'] }, { mode: 'bluff', teams: 2 }, 3), [x, y, z] = a.p, r = a.room; assert.equal(r.settings.teams, 0); toWrite(a);
  assert.throws(() => r.write(x, 'לימה'), /האמיתית/); assert.throws(() => r.write(x, '  '), /40/); assert.throws(() => r.answer(x, 0), /נגמר/);
  r.write(x, 'קוסקו'); r.write(y, 'בוגוטה'); assert.ok(!JSON.stringify(r.view('player', z)).includes('קוסקו')); r.write(z, 'קוסקו!'); a.tick(3800); assert.equal(r.phase, 'active');
  const v = r.view('player', x), at = t => v.q.options.findIndex(o => o.startsWith(t)); assert.equal(v.q.type, 'pick'); assert.equal(v.q.options.length, 3); assert.equal(v.me.own, at('קוסקו')); assert.ok(!('correct' in v.q) && !('by' in v.q));
  assert.throws(() => r.answer(x, at('קוסקו')), /שכתבתם/); r.answer(x, at('לימה')); r.answer(y, at('קוסקו')); r.answer(z, at('בוגוטה')); a.tick(3800);
  assert.equal(r.phase, 'reveal'); assert.deepEqual(a.p.map(i => r.players.get(i).score), [1500, 500, 500]); const w = r.view('host'); assert.equal(w.q.correct, at('לימה')); assert.match(w.q.by[at('קוסקו')], /, /); assert.equal(r.report[0].type, 'bluff');
});
test('ממציאים תשובה: בשאלת בחירה משלימים מהתשובות השגויות, ובלי המצאות עוברים לשאלה רגילה', () => {
  const q = { type: 'choice', text: 'x', options: ['אמת', 'ב', 'ג', 'ד'], correct: 0 }, a = just(q, { mode: 'bluff' }, 2); toWrite(a); a.room.write(a.p[0], 'ב'); a.room.host('next');
  assert.equal(a.room.picks.length, 4); assert.equal(a.room.picks.filter(x => x.text === 'ב').length, 1);
  const b = just(q, { mode: 'bluff' }, 2); toWrite(b); b.room.host('next'); assert.equal(b.room.picks, null); assert.equal(b.room.view('host').q.type, 'choice'); b.room.answer(b.p[0], 0); b.tick(23000); assert.equal(b.room.players.get(b.p[0]).score, 1000);
});
test('שאלה פתוחה: ניקוד לפי קולות, והסרה של תשובה', () => {
  const a = just({ type: 'open', text: 'שם לחתול?' }, {}, 4), r = a.room, [x, y, z, w] = a.p; toWrite(a); r.write(x, 'שמנת'); r.write(y, 'קפטן'); r.write(z, 'גס'); a.tick(21000); assert.equal(r.phase, 'active');
  const i = t => r.picks.findIndex(p => p.text === t); r.answer(w, i('גס')); r.host('drop', { i: i('גס') }); assert.equal(r.players.get(w).answer, null); assert.throws(() => r.answer(w, i('גס')), /תקינה/); assert.ok(!JSON.stringify(r.view('host')).includes('גס'));
  r.answer(w, i('שמנת')); r.answer(y, i('שמנת')); r.answer(x, i('קפטן')); r.answer(z, i('שמנת')); a.tick(3800); assert.equal(r.phase, 'reveal');
  assert.deepEqual(a.p.map(p => r.players.get(p).score), [750, 250, 0, 0]); assert.equal(r.view('player', x).me.last.ok, null); assert.equal(r.goal().now, null);
  const late = just({ type: 'open', text: 'x' }, {}, 3), R3 = late.room; toWrite(late); late.p.forEach((i, n) => R3.write(i, 'תשובה ' + 'אבג'[n])); late.tick(3800); const own = n => R3.picks.findIndex(x => x.by.includes(late.p[n]));
  R3.answer(late.p[0], own(1)); R3.answer(late.p[1], own(0)); late.tick(2500); R3.host('drop', { i: own(1) }); late.tick(5000); assert.equal(R3.phase, 'active'); R3.answer(late.p[0], own(2)); R3.answer(late.p[2], own(0)); assert.equal(R3.phase, 'reveal'); assert.equal(R3.answered, 3);
  const solo = just({ type: 'open', text: 'לבד' }, {}, 1); toWrite(solo); solo.room.write(solo.p[0], 'אני'); solo.tick(3800); assert.equal(solo.room.phase, 'reveal');
});
test('סימון על תמונה: בול, קרוב ורחוק, והמקום לא דולף', () => {
  const q = { type: 'pin', text: 'איפה?', image: PIC, correct: { x: .5, y: .5 }, r: .1, ratio: .5 }, a = just(q, {}, 4), r = a.room; a.open(); assert.ok(!/spot|correct|pins/.test(JSON.stringify(r.view('player', a.p[0]).q)));
  r.answer(a.p[0], { x: .55, y: .5 }); r.answer(a.p[1], { x: .5, y: .8 }); r.answer(a.p[2], { x: 0, y: 0 }); for (const v of [null, {}, { x: 2, y: 0 }, { x: '0', y: 0 }]) assert.throws(() => r.answer(a.p[3], v), /תמונה/); r.host('next');
  assert.deepEqual(a.p.map(p => r.players.get(p).score), [1000, 500, 0, 0]); assert.equal(r.view('host').q.pins.length, 3); assert.equal(r.view('player', a.p[0]).q.spot.x, .5);
  assert.throws(() => validateQuiz({ title: 'x', questions: [{ ...q, image: undefined }] }), /תמונה/); assert.throws(() => validateQuiz({ title: 'x', questions: [{ ...q, correct: null }] }), /סמנו/);
});
test('רענון באמצע כתיבה ובאמצע בחירה', () => {
  for (const more of [false, true]) { const a = just({ type: 'typed', text: 'x', options: ['אמת'] }, { mode: 'bluff' }, 2); toWrite(a); if (more) { a.room.write(a.p[0], 'שקר'); a.room.host('next'); } const r = Room.load(JSON.parse(JSON.stringify(a.room.dump())), { schedule: () => () => {} }); assert.equal(r.phase, 'ready'); assert.equal(r.picks, null); assert.equal(r.index, 0); }
});
test('מסע משותף: המהירות לא נחשבת גם אם נבחרה קודם', () => { const { room, p, tick, open } = setup({ quiz: many(1), mode: 'together', pace: 'fast' }); open(); tick(19000); room.answer(p[0], 2); tick(9000); assert.equal(room.players.get(p[0]).score, 1000); });
test('כתיבה: במילה קצרה לא סולחים על אות', () => { const { matches } = require('../public/engine.js'); assert.ok(!matches('מרים', ['מצרים'])); assert.ok(!matches('כינור', ['כיפור'])); assert.ok(matches('ירושלם', ['ירושלים'])); });
test('המנהל עוצר את השעון, ממשיך ומוסיף זמן', () => {
  const a = setup({ quiz: many(1), pace: 'fast' }, 2), r = a.room; r.host('pause'); r.host('more'); assert.equal(r.paused, null); a.open(); a.tick(5000); r.host('pause'); assert.equal(r.view('player', a.p[0]).paused, 15000); assert.equal(r.view('host').endsAt, 0);
  assert.throws(() => r.answer(a.p[0], 2), /עצור/); r.setConnected?.(a.p[0], false); a.tick(60000); assert.equal(r.phase, 'active'); r.host('more'); assert.equal(r.paused, 25000); r.host('pause'); assert.equal(r.paused, null);
  a.tick(10000); r.answer(a.p[0], 2); assert.equal(r.players.get(a.p[0]).took, 15000); a.tick(14900); assert.equal(r.phase, 'active'); a.tick(1500); assert.equal(r.phase, 'reveal'); assert.equal(r.players.get(a.p[0]).score, 750); // חצי מ-30 שניות
  const b = setup({ quiz: many(2) }, 2); b.open(); b.room.answer(b.p[0], 2); b.room.host('more'); b.tick(5000); assert.equal(b.room.phase, 'active'); b.room.host('pause'); b.room.host('next'); assert.equal(b.room.phase, 'reveal'); assert.equal(b.room.paused, null); b.room.host('next'); b.room.host('next'); b.tick(21000); assert.equal(b.room.phase, 'reveal');
  const c = setup({ quiz: many(1), pace: 'open' }, 1); c.open(); c.room.host('pause'); c.room.host('more'); assert.equal(c.room.paused, null); assert.equal(c.room.endsAt, 0);
});
test('זמן לשאלה: מ-5 שניות עד 10 דקות', () => { const q = { type: 'tf', text: 'x', options: [], correct: 0 }; assert.deepEqual([1, 5, 47, 600, 9999, 'x', undefined].map(seconds => validateQuiz({ title: 't', questions: [{ ...q, seconds }] }).questions[0].seconds), [5, 5, 47, 600, 600, 20, 20]); assert.match(fs.readFileSync(path.join(__dirname, '../docs/build.py'), 'utf8'), /'5 שניות עד 10 דקות לשאלה/); });
test('תוספת זמן אחרי שכולם ענו נשארת, ותשובה שהמארח קיבל מנוקדת לפי המהירות', () => {
  for (const held of [false, true]) { const a = setup({ quiz: many(1), mode: 'sure' }, 2), r = a.room; a.open(); a.p.forEach(i => r.answer(i, 2)); if (held) r.host('pause'); r.host('more'); if (held) r.host('pause'); r.answer(a.p[0], 1); a.tick(10000); assert.equal(r.phase, 'active'); a.tick(4000); assert.equal(r.phase, 'reveal'); }
  const c = just({ type: 'typed', text: 'x', options: ['לונדון'], seconds: 20 }, { pace: 'fast' }, 2); c.open(); c.tick(10000); c.room.answer(c.p[0], 'אנגליה'); c.room.host('next'); c.room.host('accept', { text: 'אנגליה' }); assert.equal(c.room.players.get(c.p[0]).score, 750);
  const get = accept => { const d = just({ type: 'typed', text: 'x', options: ['לונדון'], seconds: 20 }, { pace: 'fast', mode: 'sure' }, 1); d.open(); d.room.setSure(d.p[0], 2); d.tick(10000); d.room.answer(d.p[0], accept ? 'אנגליה' : 'לונדון'); d.room.host('next'); if (accept) d.room.host('accept', { text: 'אנגליה' }); return d.room.players.get(d.p[0]).score; }; assert.equal(get(true), get(false));
  const e = setup({ quiz: many(1) }, 2); e.open(); e.room.answer(e.p[0], 2); e.room.host('pause'); e.room.host('kick', { id: e.p[1] }); e.room.host('more'); e.room.host('pause'); e.tick(12000); assert.equal(e.room.phase, 'active');
});
const T = (name, n) => ({ title: name, questions: Array.from({ length: n }, (_, i) => ({ type: 'choice', text: name + i, options: ['1', '2'], correct: 0, seconds: 20 })) });
test('מעבר נושא באמצע שאלה: הניקוד והדוח נשמרים, והשאלה הפתוחה מתבטלת', () => {
  const { room, tick, p, open } = setup({ quiz: T('א', 5) }); open(); p.forEach(id => room.answer(id, 0)); tick(21000); assert.equal(room.phase, 'reveal');
  open(); room.answer(p[0], 0); room.host('swap', { quiz: T('ב', 3) });
  assert.equal(room.phase, 'ready'); assert.equal(room.q.text, 'ב0'); assert.equal(room.players.get(p[0]).score, 1000); assert.equal(room.players.get(p[0]).answer, null);
  const v = room.view('player', p[0]); assert.deepEqual([v.title, v.number, v.total], ['ב', 2, 4]);
  for (let i = 0; i < 3; i++) { tick(room.span); p.forEach(id => room.answer(id, 0)); tick(21000); room.host('next'); }
  assert.equal(room.phase, 'ended'); const h = room.view('host'); assert.deepEqual(h.report.map(r => r.text), ['א0', 'ב0', 'ב1', 'ב2']); assert.ok(h.results.every(r => r.score === 4000 && r.marks.length === 4));
  room.host('again'); assert.equal(room.queue.length, 3); open(); assert.equal(room.q.text, 'ב0'); // משחק נוסף: רק הנושא האחרון
});
test('מעבר נושא בלובי, בסיום ובכל שלב, כולל שעון עצור', () => {
  const a = setup({ quiz: T('א', 2) }); a.room.host('swap', { quiz: T('ב', 1) }); assert.equal(a.room.phase, 'lobby'); a.open(); assert.equal(a.room.q.text, 'ב0');
  a.room.host('pause'); a.room.host('swap', { quiz: T('ג', 1) }); assert.equal(a.room.paused, null); assert.equal(a.room.phase, 'ready'); assert.equal(a.room.q.text, 'ג0');
  a.room.host('end'); a.room.host('swap', { quiz: T('ד', 2) }); assert.equal(a.room.phase, 'lobby'); assert.equal(a.room.report.length, 0); assert.equal(a.room.quiz.questions.length, 2);
  assert.throws(() => a.room.host('swap', { quiz: { title: 'x', questions: [] } })); assert.equal(a.room.quiz.title, 'ד');
  /* כל מצב משחק × כל שלב: נוחתים על השאלה הראשונה של הנושא החדש, אף ניקוד לא יורד, ותיבה שלא נבחרה נפתחת */
  for (const mode of ['classic', 'survive', 'together', 'treasure', 'sure', 'bluff']) for (const shuffle of [false, true]) for (const at of ['write', 'active', 'reveal', 'board', 'second']) {
    const { room, tick, p } = setup({ quiz: T('א', 1), mode, shuffle, board: true }), right = () => room.shown.indexOf(0), name = [mode, shuffle, at].join();
    room.host('next'); for (let i = 0; i < 9 && room.phase !== at; i++) { if (room.phase === 'active' && !room.picks) room.answer(p[0], right()); room.host('next'); }
    if (room.phase !== at) continue; // אין שלב כזה במצב הזה
    const was = p.map(id => room.players.get(id).score); room.host('swap', { quiz: T('ב', 3) });
    assert.equal(room.phase, 'ready', name); assert.match(room.q.text, /^ב/, name); assert.ok(p.every((id, i) => room.players.get(id).score >= was[i] && room.players.get(id).chest === null), name); if (mode === 'treasure' && at === 'reveal') assert.ok(room.players.get(p[0]).score > was[0], name);
    for (let i = 0; i < 60 && room.phase !== 'ended'; i++) { tick(1000); room.host('next'); } assert.equal(room.phase, 'ended', name); assert.equal(room.report.filter(r => !r.second && r.text[0] === 'ב').length, 3, name);
  }
});
test('מעבר נושא אחרי סיבוב שני: שאלה שכבר חזרה לא חוזרת, והיעד סופר רק מה שנשאל', () => {
  const { room, tick, p, open } = setup({ quiz: T('א', 1), mode: 'together' }); open(); p.forEach(id => room.answer(id, 1)); tick(21000);
  room.host('next'); assert.equal(room.phase, 'second'); open(); p.forEach(id => room.answer(id, 1)); tick(21000);
  room.host('swap', { quiz: T('ב', 1) }); assert.equal(room.quest().all, 2); assert.equal(room.isSecond, false); tick(room.span); p.forEach(id => room.answer(id, 1)); tick(21000);
  room.host('next'); assert.equal(room.phase, 'second'); assert.deepEqual(room.view('host').again, ['ב0']);
});
test('חדר אחרי מעברי נושא נשמר ונטען, גם מעל המגבלה לחידון אחד', () => {
  const { room, tick, open } = setup({ quiz: T('א', 800) }); open(); room.host('swap', { quiz: T('ב', 600) });
  const r = Room.load(JSON.parse(JSON.stringify(room.dump())), { schedule: () => () => {} }); assert.equal(r.q.text, 'ב0'); assert.equal(r.base, 800);
  assert.throws(() => validateQuiz(T('ג', 801)), /עד 800/);
});
test('דוב מתוק ודוב חמוד משחקים יחד, ושני דובים עם אותו תואר לא', () => {
  const { room } = setup({}, 0), bear = 9, j = t => room.join({ fruit: bear, trait: TRAITS.indexOf(t) });
  assert.equal(j('מתוק').name, 'דוב מתוק'); assert.equal(j('חמוד').name, 'דוב חמוד'); assert.throws(() => j('חמוד'), /תפוס/); assert.equal(room.active().length, 2);
});
test('המארח לא ממשיך: אחרי דקה עוברים לבד, ואפשר לכבות, לעצור ולחדש', () => {
  const { room, tick, open } = setup({ quiz: T('א', 3), second: false }); open(); tick(21000); assert.equal(room.phase, 'reveal'); const left = room.view('host').autoAt - room.now(); assert.ok(left > 0 && left <= 60000);
  tick(left - 1); assert.equal(room.phase, 'reveal'); tick(1); assert.equal(room.phase, 'ready'); assert.equal(room.index, 1); assert.equal(room.autoAt, 0);
  tick(23000); room.host('hold', { on: true }); tick(300000); assert.equal(room.phase, 'reveal'); room.host('hold', { on: false }); tick(60000); assert.equal(room.index, 2);
  tick(23000); for (const p of room.players.values()) p.connected = false; tick(200000); assert.equal(room.phase, 'reveal'); for (const p of room.players.values()) p.connected = true; tick(60000); assert.equal(room.phase, 'ended');
  const off = setup({ quiz: T('א', 2), auto: false }); off.open(); off.tick(600000); assert.equal(off.room.phase, 'reveal');
});
test('המשך אוטומטי עובר גם בטבלה ובסיבוב השני, ולא מדלג פעמיים אחרי לחיצה', () => {
  const { room, tick, p, open } = setup({ quiz: T('א', 1), board: true }); open(); p.forEach(id => room.answer(id, 1)); tick(21000); tick(30000); assert.equal(room.phase, 'reveal'); room.host('next'); assert.equal(room.phase, 'board'); tick(20000); assert.equal(room.phase, 'board'); tick(40000); assert.equal(room.phase, 'second'); tick(60000); assert.equal(room.phase, 'ready'); tick(2000); assert.equal(room.phase, 'active');
  const r = Room.load(JSON.parse(JSON.stringify((() => { tick(24500); return room.dump(); })())), { schedule: () => () => {} }); assert.equal(r.phase, 'reveal'); assert.ok(r.autoAt > 0);
});
test('בחירת נושא פתוחה: שום שלב לא מתקדם, ביטול ממשיך מאותה נקודה, ובקשה כפולה לא הופכת', () => {
  const { room, tick, open } = setup({ quiz: T('א', 4) }), hold = on => { room.host('hold', { on }); room.host('hold', { on }); };
  room.host('next'); tick(1500); hold(true); assert.equal(room.view('host').holding, true); tick(600000); assert.equal(room.phase, 'ready'); hold(false); assert.equal(room.endsAt - room.now(), 500); tick(500); assert.equal(room.phase, 'active');
  tick(5000); hold(true); tick(600000); assert.equal(room.phase, 'active'); hold(false); assert.equal(room.paused, null); assert.equal(room.endsAt - room.now(), 15000); tick(17000); assert.equal(room.phase, 'reveal');
  hold(true); tick(600000); assert.equal(room.phase, 'reveal'); hold(false); tick(62000); assert.equal(room.phase, 'active');
  room.host('pause'); hold(true); hold(false); assert.notEqual(room.paused, null); room.host('pause'); // עצירה של המארח עצמו נשארת
  hold(true); room.host('swap', { quiz: T('ב', 1) }); assert.equal(room.holding, false); assert.equal(room.phase, 'ready');
  const o = setup({ quiz: T('א', 2), pace: 'open' }); o.open(); o.room.host('hold', { on: true }); o.room.host('next'); o.tick(600000); assert.equal(o.room.phase, 'reveal'); o.room.host('hold', { on: false }); o.tick(62000); assert.equal(o.room.phase, 'active');
});
test('שם לחדר: לא חובה, נקי ומוגבל, מגיע לכל הצדדים ונשמר ברענון', () => {
  const { room, p } = setup({ quiz: T('א', 1) }), name = n => { room.host('name', { name: n }); return room.view('player', p[0]).label; };
  assert.equal(room.view('host').label, ''); assert.equal(name('  החידון   של\nסבתא '), 'החידון של סבתא'); assert.equal(room.view('remote').label, 'החידון של סבתא');
  assert.equal(Room.load(JSON.parse(JSON.stringify(room.dump())), { schedule: () => () => {} }).label, 'החידון של סבתא');
  const old = JSON.parse(JSON.stringify(room.dump())); delete old.label; assert.equal(Room.load(old, { schedule: () => () => {} }).label, ''); // חדר שנשמר בגרסה קודמת
  assert.equal(name('\u202eאבג\u2066'), 'אבג'); assert.equal(name('😀'.repeat(40)), '😀'.repeat(30)); for (const bad of ['', '   ', null, 7, {}]) { name('שם'); assert.equal(name(bad), ''); }
});
