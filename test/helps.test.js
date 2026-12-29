const test = require('node:test'), assert = require('node:assert/strict');
const { Room } = require('../public/engine.js');
const C = (n = 4) => ({ type: 'choice', text: 'שאלה ' + n, options: ['1', '2', '3', '4'].slice(0, n), correct: 1, seconds: 20 });
const QUIZ = { title: 'עזרות', questions: [C(), C(3), { type: 'tf', text: 'ת', options: ['נכון', 'לא נכון'], correct: 0, seconds: 20 }, { type: 'typed', text: 'כ', options: ['אבא'], seconds: 20 }, { type: 'poll', text: 'ס', options: ['x', 'y', 'z'], seconds: 20 }] };
function setup(opts = {}, quiz = QUIZ) {
  let t = 1000, timer = null;
  const base = { now: () => t, schedule: (fn, ms) => { const me = timer = { fn, at: t + ms }; return () => { if (timer === me) timer = null; }; } };
  const room = new Room({ quiz, pin: '1', approve: false, second: false, auto: false, helps: true, ...base, ...opts });
  const tick = ms => { const end = t + ms; while (timer && timer.at <= end) { const x = timer; timer = null; t = x.at; x.fn(); } t = end; };
  const p = [0, 1].map(i => room.join({ fruit: 0, trait: i }).id), P = i => room.players.get(p[i]);
  const open = () => { room.host('next'); tick(room.span); assert.equal(room.phase, 'active'); }, me = i => room.view('player', p[i]).me;
  return { room, tick, p, P, open, me, base };
}
test('חצי-חצי: יורדות 2 תשובות שגויות, רק אצל מי שביקש, ופעם אחת במשחק', () => {
  const { room, tick, p, open, me } = setup(); open(); assert.deepEqual(me(0).helps, { half: true, boost: true, on: false });
  room.help(p[0], 'half'); const off = me(0).off; assert.equal(off.length, 2); assert.ok(!off.includes(1)); assert.equal(me(1).off, undefined);
  assert.ok(!JSON.stringify(room.view('host')).includes('"off"')); assert.ok(!JSON.stringify(room.view('player', p[0])).includes('correct'));
  assert.throws(() => room.answer(p[0], off[0]), /לא תקינה/); assert.throws(() => room.help(p[0], 'half')); room.answer(p[0], 1); tick(21000); assert.equal(room.players.get(p[0]).score, 1000);
  open(); assert.equal(me(0).helps.half, false); assert.equal(me(0).off, undefined); assert.throws(() => room.help(p[0], 'half')); room.help(p[1], 'half'); assert.equal(me(1).off.length, 1);
});
test('חצי-חצי לא אפשרי אחרי שענו, בנכון או לא נכון, בכתיבה, בסקר או כשהאפשרות כבויה', () => {
  const { room, tick, p, open, me } = setup(); open(); room.answer(p[0], 0); assert.throws(() => room.help(p[0], 'half')); tick(21000); open(); tick(21000);
  open(); assert.throws(() => room.help(p[0], 'half')); tick(21000); open(); assert.throws(() => room.help(p[0], 'half')); assert.equal(me(0).helps.boost, true); tick(21000);
  open(); assert.throws(() => room.help(p[0], 'boost')); for (const bad of ['x', 'constructor', null, 3]) assert.throws(() => room.help(p[0], bad));
  const b = setup({ helps: false }); b.open(); assert.throws(() => b.room.help(b.p[0], 'half')); assert.equal(b.me(0).helps, undefined);
});
test('ניקוד כפול: רק על תשובה נכונה, ונגמר אחרי שימוש אחד', () => {
  const { room, tick, p, P, open } = setup(); open(); assert.throws(() => room.help(p[0], ['half'])); assert.throws(() => room.help(p[0], ['boost'])); room.help(p[0], 'boost'); room.help(p[1], 'boost'); room.answer(p[0], 1); room.answer(p[1], 0); tick(21000);
  assert.equal(P(0).score, 2000); assert.equal(P(0).last.twice, true); assert.equal(P(1).score, 0); open(); assert.throws(() => room.help(p[1], 'boost')); room.answer(p[0], 1); tick(21000); assert.equal(P(0).score, 3000);
});
test('ניקוד כפול נשמר גם כשהמארח מקבל תשובה כתובה', () => {
  const { room, tick, p, P, open } = setup({}, { title: 'x', questions: [QUIZ.questions[3]] }); open(); room.help(p[0], 'boost'); room.answer(p[0], 'אבאל'); tick(21000);
  if (!P(0).last.ok) room.host('accept', { text: 'אבאל' }); assert.equal(P(0).score, 2000);
});
test('בהישרדות ההכפלה היא הגנה על הלב, ובמסע משותף אין הכפלה', () => {
  const { room, tick, p, P, open } = setup({ mode: 'survive' }); open(); room.help(p[0], 'boost'); room.answer(p[0], 0); room.answer(p[1], 0); tick(21000);
  assert.equal(P(0).lives, 3); assert.equal(P(0).last.saved, true); assert.equal(P(1).lives, 2);
  P(1).lives = 0; open(); assert.equal(room.view('player', p[1]).me.helps.boost, false); assert.throws(() => room.help(p[1], 'boost')); // אין לב להגן עליו
  const t = setup({ mode: 'together' }); t.open(); assert.throws(() => t.room.help(t.p[0], 'boost')); t.room.help(t.p[0], 'half');
  assert.equal(setup({ mode: 'bluff' }).room.settings.helps, false);
});
test('עזרה למשתתף: תמיד פחות תשובות, בלי להפסיד על מהירות, גם כשגלגלי ההצלה כבויים', () => {
  const { room, tick, p, P, open, me } = setup({ helps: false, pace: 'fast' }); room.host('easy', { id: p[0] }); assert.equal(room.view('host').players[0].easy, true); open();
  assert.equal(me(0).off.length, 2); assert.equal(me(1).off, undefined); tick(10000); room.answer(p[0], 1); room.answer(p[1], 1); tick(21000);
  assert.equal(P(0).score, 1000); assert.equal(P(1).score, 750); assert.ok(!JSON.stringify(room.view('player', p[1])).includes('easy')); assert.equal(me(0).easy, undefined);
  open(); assert.equal(me(0).off.length, 1); room.host('easy', { id: p[0] }); tick(21000); open(); assert.equal(me(0).off, undefined);
});
test('גלגל הצלה חוזר כשהשאלה מתבטלת: מעבר נושא או רענון של המארח, ובמשחק נוסף', () => {
  const a = setup(); a.open(); a.room.help(a.p[0], 'half'); a.room.help(a.p[0], 'boost'); const r = Room.load(JSON.parse(JSON.stringify(a.room.dump())), a.base);
  assert.deepEqual(r.players.get(a.p[0]).helps, { half: 1, boost: 1 }); assert.deepEqual(r.players.get(a.p[0]).off, []);
  a.room.host('swap', { quiz: QUIZ }); assert.deepEqual(a.P(0).helps, { half: 1, boost: 1 }); a.tick(a.room.span); a.room.help(a.p[0], 'half'); a.tick(21000); a.room.host('swap', { quiz: QUIZ }); assert.equal(a.P(0).helps.half, 0);
  a.room.host('end'); a.room.host('again'); assert.equal(a.P(0).helps.half, 1);
  const old = JSON.parse(JSON.stringify(a.room.dump())); for (const x of old.players) for (const k of ['helps', 'off', 'boost', 'used', 'easy']) delete x[k]; assert.deepEqual(Room.load(old, a.base).players.get(a.p[0]).helps, { half: 1, boost: 1 }); // משחק שנשמר בגרסה קודמת
});
