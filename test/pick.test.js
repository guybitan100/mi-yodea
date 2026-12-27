const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { fromBank, nearest, inPick, PARSHIOT } = require('../public/engine.js'), { Bank } = require('../bank.js');
const Q = (text, grade, subject = 'parasha', topic = 'נח') => ({ text, grade, subject, topic: subject === 'parasha' ? topic : '' });
const list = [1, 2, 3, 4, 5, 6].flatMap(g => [Q('נח' + g, g), Q('וירא' + g, g, 'parasha', 'וירא'), Q('חשבון' + g, g, 'math'), Q('חשבון נוסף' + g, g, 'math')]);
const pick = (grade, subjects = ['parasha'], topic = '') => ({ grade, subjects, topic });
const far = (l, grade) => l.map(q => Math.abs(q.grade - grade));

test('עם פרשה: כל שאלות הפרשה מתאימות, מהכיתה הקרובה לרחוקה', () => {
  for (let i = 0; i < 30; i++) {
    const got = fromBank(list, pick(3, ['parasha'], 'נח'), 20);
    assert.equal(got.length, 6); assert.ok(got.every(q => q.topic === 'נח')); assert.deepEqual(far(got, 3), [0, 1, 1, 2, 2, 3]);
  }
  assert.deepEqual(far(fromBank(list, pick(3, ['parasha'], 'נח'), 3), 3), [0, 1, 1]);
  assert.deepEqual(far(fromBank(list, pick(6, ['parasha'], 'נח'), 3), 6), [0, 1, 2]);
});
test('בתוך אותו מרחק הסדר אקראי', () => {
  const seen = new Set(); for (let i = 0; i < 100; i++) seen.add(fromBank(list, pick(3, ['parasha'], 'נח'), 2)[1].grade);
  assert.deepEqual([...seen].sort(), [2, 4]);
  assert.deepEqual(nearest([Q('a', 2), Q('b', 1), Q('c', 1)], 1).map(q => q.text), ['b', 'c', 'a']); // בלי rand הסדר בתוך אותו מרחק נשמר
});
test('בלי פרשה: רק הכיתה והנושאים שנבחרו, כמו קודם', () => {
  const got = fromBank(list, pick(2, ['parasha', 'math']), 20); assert.equal(got.length, 4); assert.ok(got.every(q => q.grade === 2));
  assert.ok(!inPick(Q('x', 3), pick(2))); assert.ok(inPick(Q('x', 3), pick(2, ['parasha'], 'נח')));
});
test('עם פרשה ונושא נוסף: מחלקים שווה, והנושא הנוסף נשאר בכיתה שנבחרה', () => {
  const got = fromBank(list, pick(1, ['parasha', 'math', 'math'], 'נח'), 4);
  assert.deepEqual(got.map(q => q.subject), ['parasha', 'math', 'parasha', 'math']); assert.ok(got.filter(q => q.subject === 'math').every(q => q.grade === 1));
  assert.equal(new Set(got.map(q => q.text)).size, 4);
});
test('even בלי פרשה: מחלקים שווה בין כמה נושאים, ורק בכיתה שנבחרה', () => {
  const l = [...list, ...[1, 2, 3, 4, 5, 6].map(i => Q('אנגלית' + i, 2, 'english'))];
  for (let i = 0; i < 20; i++) {
    const got = fromBank(l, pick(2, ['math', 'english']), 4, true);
    assert.deepEqual(got.map(q => q.subject), ['math', 'english', 'math', 'english']); assert.ok(got.every(q => q.grade === 2)); assert.equal(new Set(got.map(q => q.text)).size, 4);
  }
  /* נושא שנגמר לא עוצר את האחרים */
  assert.deepEqual(fromBank(l, pick(2, ['math', 'english']), 7, true).map(q => q.subject), ['math', 'english', 'math', 'english', 'english', 'english', 'english']);
});
test('even עם פרשה וכמה נושאים: הפרשה מהקרובה לרחוקה, והשאר בכיתה שנבחרה', () => {
  const l = [...list, ...[1, 2, 3, 4].map(i => Q('אנגלית' + i, 3, 'english'))];
  for (let i = 0; i < 20; i++) {
    const got = fromBank(l, pick(3, ['parasha', 'math', 'english'], 'נח'), 9, true), of = s => got.filter(q => q.subject === s);
    assert.deepEqual(got.slice(0, 3).map(q => q.subject), ['parasha', 'math', 'english']);
    assert.deepEqual(far(of('parasha'), 3), [0, 1, 1, 2]); assert.ok(of('parasha').every(q => q.topic === 'נח'));
    assert.equal(of('math').length, 2); assert.equal(of('english').length, 3); assert.ok([...of('math'), ...of('english')].every(q => q.grade === 3));
  }
  assert.deepEqual(far(fromBank(list, pick(3, ['parasha'], 'נח'), 4, true), 3), [0, 1, 1, 2]);
});
test('practice עם פרשה מחזיר שאלות מכל הכיתות, עד הכמות שביקשו', () => {
  const b = new Bank({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'mi-')) }), parasha = b.live.filter(q => q.subject === 'parasha'), topic = parasha.find(q => q.grade !== 1 && parasha.some(x => x.topic === q.topic && x.grade !== q.grade)).topic, all = parasha.filter(q => q.topic === topic);
  assert.ok(all.length > all.filter(q => q.grade === 1).length);
  const got = b.practice({ grade: 1, subjects: ['parasha'], topic, count: 20 }).questions;
  assert.equal(got.length, Math.min(20, all.length));
  const dist = got.map(q => Math.abs(all.find(x => x.text === q.text).grade - 1)); assert.deepEqual(dist, [...dist].sort((x, y) => x - y));
  assert.equal(b.practice({ grade: 1, subjects: ['parasha'], topic, count: 2 }).questions.length, 2);
  assert.deepEqual(b.practice({ grade: 1, subjects: ['parasha'], topic: 'אין כזאת', count: 5 }).questions, []);
});
test('כל פרשה שבמאגר מופיעה ברשימה לפי סדר התורה', () => {
  assert.equal(new Set(PARSHIOT).size, 54);
  const b = new Bank({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'mi-')) }); assert.deepEqual(b.live.filter(q => q.subject === 'parasha' && !PARSHIOT.includes(q.topic)).map(q => q.topic), []);
});
