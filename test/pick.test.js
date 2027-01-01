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
test('perTopic: עד 100 שאלות מכל נושא במאגר האמיתי, קודם מהרמה שנבחרה', () => {
  const { perTopic, validateQuiz } = require('../public/engine.js'), bank = JSON.parse(fs.readFileSync(path.join(__dirname, '../bank.json'), 'utf8')), all = Array.isArray(bank) ? bank : bank.questions, subjects = ['parasha', 'math', 'geometry', 'english', 'science', 'geography', 'media', 'odd'];
  for (let grade = 1; grade <= 6; grade++) for (const n of [10, 50, 100]) {
    const got = perTopic(all, pick(grade, subjects), n); for (const s of subjects) { const l = got.filter(q => q.subject === s); assert.equal(l.length, n); if (s !== 'media') assert.deepEqual(far(l, grade), [...far(l, grade)].sort((a, b) => a - b)); }
    assert.deepEqual(got.slice(0, subjects.length).map(q => q.subject), subjects); assert.equal(validateQuiz({ title: 'x', questions: got }).questions.length, subjects.length * n);
  }
});
test('ספר שלם: רק מהספר. פרשה: קודם כל שאלותיה, ואז הפרשות הקרובות באותו ספר', () => {
  const { perTopic, BOOKS, bookOf } = require('../public/engine.js'), all = JSON.parse(fs.readFileSync(path.join(__dirname, '../bank.json'), 'utf8'));
  assert.deepEqual(Object.values(BOOKS).flat(), PARSHIOT); assert.deepEqual(Object.values(BOOKS).map(l => l[0]), ['בראשית', 'שמות', 'ויקרא', 'במדבר', 'דברים']); assert.equal(bookOf('נח'), 'ספר בראשית'); assert.equal(bookOf(''), '');
  for (const [book, l] of Object.entries(BOOKS)) { const got = perTopic(all, pick(3, ['parasha'], book), 100); assert.equal(got.length, 5 * l.length); assert.ok(got.every(q => l.includes(q.topic))); assert.deepEqual(far(got, 3), [...far(got, 3)].sort((a, b) => a - b)); assert.ok(fromBank(all, pick(3, ['parasha'], book), 10).every(q => l.includes(q.topic))); }
  for (const t of PARSHIOT) { const got = perTopic(all, pick(2, ['parasha'], t), 20), at = got.map(q => Math.abs(PARSHIOT.indexOf(q.topic) - PARSHIOT.indexOf(t))); assert.equal(got.length, 20); assert.ok(got.slice(0, 5).every(q => q.topic === t)); assert.deepEqual(at, [...at].sort((a, b) => a - b)); assert.ok(got.every(q => bookOf(q.topic) === bookOf(t))); }
});
test('סדרה במדיה: רק השאלות שלה, מכל הרמות יחד, ושאר הנושאים נשארים ברמה שנבחרה', () => {
  const { perTopic, SHOWS, validateQuiz } = require('../public/engine.js'), all = JSON.parse(fs.readFileSync(path.join(__dirname, '../bank.json'), 'utf8')), media = all.filter(q => q.subject === 'media');
  assert.deepEqual([...new Set(media.map(q => q.topic).filter(Boolean))].sort(), [...SHOWS].sort());
  for (const show of SHOWS) {
    const own = media.filter(q => q.topic === show), got = perTopic(all, { ...pick(3, ['media', 'math']), show }, 100), l = got.filter(q => q.subject === 'media');
    if (show === 'בני מצווה') { assert.equal(own.length, 100); assert.equal(new Set(own.map(q => q.text)).size, 100); assert.deepEqual([...new Set(own.map(q => q.grade))].sort(), [1, 2, 3, 4, 5, 6]); }
    assert.equal(l.length, Math.min(100, own.length)); assert.ok(l.every(q => q.topic === show)); validateQuiz({ title: 'x', questions: got });
    const some = fromBank(all, { ...pick(2, ['media', 'math']), show }, 10); assert.equal(some.length, 10); assert.ok(some.every(q => q.subject === 'media' ? q.topic === show : q.grade === 2)); assert.equal(some.filter(q => q.subject === 'media').length, 5);
  }
  /* הרמה לא משפיעה על מדיה: אותה הגרלה נותנת אותן שאלות בכל רמה, ובלי סדרה מגיעות שאלות מכל הרמות */
  const seeded = () => { let x = 7; return () => (x = x * 16807 % 2147483647) / 2147483647; }, texts = (f, grade, show) => f(all, { ...pick(grade, ['media']), show }, 30, ...(f === fromBank ? [false] : []), seeded()).map(q => q.text);
  for (const f of [perTopic, fromBank]) for (const show of ['', 'כראמל']) { assert.deepEqual(texts(f, 1, show), texts(f, 6, show)); assert.ok(new Set(texts(f, 1, show).map(t => all.find(q => q.text === t).grade)).size > 2); }
  /* מדיה בלי סדרה לא דוחקת נושא אחר, שנשאר ברמה שלו */
  const both = fromBank(all, pick(2, ['media', 'math']), 10); assert.equal(both.filter(q => q.subject === 'math' && q.grade === 2).length, 5);
  /* סדרה שנשארה מבחירה קודמת לא משפיעה על נושאים אחרים */
  assert.ok(perTopic(all, { ...pick(1, ['math']), show: 'כראמל' }, 10).every(q => q.subject === 'math'));
});
test('שאלות הסדרות: ארבע תשובות שונות, ניסוח לנכון או לא נכון, והתשובה לא כתובה בשאלה', () => {
  const all = JSON.parse(fs.readFileSync(path.join(__dirname, '../bank.json'), 'utf8')).filter(q => q.subject === 'media' && q.topic);
  /* שם הסדרה מופיע במירכאות בכל שאלה, ולכן רק מה שמחוץ למירכאות נבדק, במילים שלמות */
  const words = t => ' ' + t.replace(/"[^"]*"/g, ' ').replace(/[?,.:!]/g, ' ').replace(/\s+/g, ' ') + ' ';
  for (const q of all) { assert.equal(new Set(q.options).size, 4, q.text); assert.ok(q.tf.includes('{}'), q.text); assert.ok(!/undefined|\$/.test(q.text + q.tf), q.text); assert.ok(!words(q.text).includes(` ${q.options[q.correct]} `), 'התשובה כתובה בשאלה: ' + q.text); }
});
test('practice עם סדרה מחזיר רק שאלות שלה, וערך לא תקין לא מפיל את השרת', () => {
  const b = new Bank({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'mi-')) }), of = (show, o = {}) => b.practice({ grade: 1, subjects: ['media'], show, count: 20, ...o }).questions, all = new Map(b.live.filter(q => q.subject === 'media').map(q => [q.text, q]));
  const got = of('כראמל').map(q => all.get(q.text)); assert.equal(got.length, 20); assert.ok(got.every(q => q.topic === 'כראמל'));
  assert.ok(of('כן, הסגנית').every(q => all.get(q.text).topic === 'כן, הסגנית')); assert.equal(of('', { grade: 2 }).length, 20);
  for (const bad of ['אין כזאת', '<b>', 7, {}, [], ['כראמל'], true]) assert.deepEqual(of(bad), []);
});
