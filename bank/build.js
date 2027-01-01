'use strict';
/* בונה את bank.json. שאלות החשבון נוצרות ומחושבות כאן, והשאר נקראות מקובצי הטקסט. הרצה: node bank/build.js */
const fs = require('fs'), path = require('path'), { validateQuiz } = require('../public/engine.js');
let seed = 5787; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = l => l[int(0, l.length - 1)];
const shuffle = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = int(0, i); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/* סדר התשובות בשאלה כתובה תלוי רק בנוסח שלה, ולכן הוספת שאלה לא משנה שאלות אחרות */
const seedOf = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return (h ^ h >>> 13) >>> 0; };
const bank = [], phrased = new Map(); // phrased: ניסוח לנכון או לא נכון, מהשדה השמיני או מ-tf.txt
function add(grade, subject, topic, text, right, wrong, explain = '', source = '') {
  const options = shuffle([right, ...wrong].map(String));
  bank.push({ grade, subject, topic, type: 'choice', text, options, correct: options.indexOf(String(right)), seconds: subject === 'math' ? [30, 30, 30, 40, 45, 60][grade - 1] : grade < 3 ? 30 : 25, explain, source });
}
const read = list => { for (const item of list) { const [file, subject] = Array.isArray(item) ? item : [item, item]; for (const line of fs.readFileSync(path.join(__dirname, file + '.txt'), 'utf8').split('\n')) {
  if (!line.trim() || line[0] === '#') continue;
  const f = line.split('|'); if (f.length !== 7 && f.length !== 8) throw new Error('שורה לא תקינה: ' + line);
  seed = seedOf(f[2]);
  add(+f[0], subject, f[1], f[2], f[3], f[4].split(';'), f[5], f[6]);
  if (f[7]) { if (!f[7].includes('{}')) throw new Error('ניסוח בלי {}: ' + line); phrased.set(f[2], f[7]); }
} } };
read(['parasha', 'english']);
/* שלוש תשובות שגויות וקרובות, שונות זו מזו ולא שליליות */
const near = (n, tricks = [], step = 1) => { const s = new Set(tricks.filter(x => x !== n && x > 0 && Number.isInteger(x))); while (s.size < 3) { const x = n + step * pick([-3, -2, -1, 1, 2, 3]); if (x !== n && x > 0) s.add(x); } return [...s].slice(0, 3); };
const frac = (a, b) => { const g = (x, y) => y ? g(y, x % y) : x, d = g(a, b); return b === d ? String(a / d) : `${a / d}/${b / d}`; };
const LTR = s => '\u2066' + s + '\u2069';
const M = {
  1: [() => { const a = int(2, 10), b = int(2, 9), n = a + b; return [`כמה זה ${LTR(`${a} + ${b}`)}?`, n, near(n), LTR(`${a} + ${b} = ${n}`)]; },
    () => { const n = int(2, 10), b = int(2, 8), a = n + b; return [`כמה זה ${LTR(`${a} - ${b}`)}?`, n, near(n), LTR(`${a} - ${b} = ${n}`)]; },
    () => { const a = int(3, 9), b = int(2, 6), n = a + b; return [`לנועה ${a} מדבקות, והיא קיבלה עוד ${b}. כמה יש לה עכשיו?`, n, near(n, [a - b]), LTR(`${a} + ${b} = ${n}`)]; }],
  2: [() => { const a = int(15, 60), b = int(12, 39), n = a + b; return [`כמה זה ${LTR(`${a} + ${b}`)}?`, n, near(n, [n - 10, n + 10]), LTR(`${a} + ${b} = ${n}`)]; },
    () => { const n = int(12, 60), b = int(12, 38), a = n + b; return [`כמה זה ${LTR(`${a} - ${b}`)}?`, n, near(n, [n + 10, n - 10]), LTR(`${a} - ${b} = ${n}`)]; },
    () => { const a = int(2, 5), b = int(3, 10), n = a * b; return [`כמה זה ${LTR(`${a} × ${b}`)}?`, n, near(n, [a + b, n + a]), LTR(`${a} × ${b} = ${n}`)]; }],
  3: [() => { const a = int(4, 9), b = int(6, 10), n = a * b; return [`כמה זה ${LTR(`${a} × ${b}`)}?`, n, near(n, [n + a, n - a, n + b]), LTR(`${a} × ${b} = ${n}`)]; },
    () => { const n = int(3, 10), b = int(3, 9), a = n * b; return [`כמה זה ${LTR(`${a} : ${b}`)}?`, n, near(n), `כי ${LTR(`${n} × ${b} = ${a}`)}`]; },
    () => { const a = int(120, 560), b = int(110, 390), n = a + b; return [`כמה זה ${LTR(`${a} + ${b}`)}?`, n, near(n, [n - 100, n + 10, n - 10]), LTR(`${a} + ${b} = ${n}`)]; },
    () => { const b = int(3, 8), k = int(3, 9), n = b * k; return [`בכל שקית ${k} סוכריות. כמה סוכריות יש ב-${b} שקיות?`, n, near(n, [b + k, n - k]), LTR(`${b} × ${k} = ${n}`)]; }],
  4: [() => { const a = int(12, 48), b = int(3, 9), n = a * b; return [`כמה זה ${LTR(`${a} × ${b}`)}?`, n, near(n, [n - 10, n + b, n + 10]), LTR(`${a} × ${b} = ${n}`)]; },
    () => { const n = int(12, 45), b = int(3, 8), a = n * b; return [`כמה זה ${LTR(`${a} : ${b}`)}?`, n, near(n, [n + 10, n - 1]), `כי ${LTR(`${n} × ${b} = ${a}`)}`]; },
    () => { const a = int(5, 14), b = int(3, 9), n = 2 * (a + b); return [`מה ההיקף של מלבן שצלעותיו ${a} ס"מ ו-${b} ס"מ?`, n + ' ס"מ', near(n, [a + b, a * b]).map(x => x + ' ס"מ'), LTR(`2 × (${a} + ${b}) = ${n}`)]; },
    () => { const d = pick([2, 3, 4, 5]), n = int(4, 12), a = d * n; return [`כמה זה ${LTR('1/' + d)} של ${a}?`, n, near(n, [a - d]), `מחלקים ב-${d}: ${LTR(`${a} : ${d} = ${n}`)}`]; }],
  5: [() => { const d = int(5, 12), a = int(1, d - 3), b = int(1, d - a - 1), r = frac(a + b, d); return [`כמה זה ${LTR(`${a}/${d} + ${b}/${d}`)}?`, LTR(r), [frac(a + b, 2 * d), frac(a + b + 1, d), frac(a * b, d), frac(a + b, d + 1), frac(a + b, d + 2)].filter((x, i, l) => x !== r && l.indexOf(x) === i).slice(0, 3).map(LTR), 'המכנה נשאר, ומחברים רק את המונים.' + (r === `${a + b}/${d}` ? '' : ` אחר כך מצמצמים: ${LTR(`${a + b}/${d} = ${r}`)}`)]; },
    () => { const a = int(6, 15), b = int(4, 12), n = a * b; return [`מה השטח של מלבן שצלעותיו ${a} ס"מ ו-${b} ס"מ?`, n + ' סמ"ר', near(n, [2 * (a + b), n + a]).map(x => x + ' סמ"ר'), LTR(`${a} × ${b} = ${n}`)]; },
    () => { const a = int(11, 69), b = int(11, 69), n = a + b, f = x => LTR((x / 10).toFixed(1)); return [`כמה זה ${LTR(`${(a / 10).toFixed(1)} + ${(b / 10).toFixed(1)}`)}?`, f(n), near(n, [n + 10, n - 10, n + 1]).map(f), 'מחברים עשיריות עם עשיריות ושלמים עם שלמים.']; },
    () => { const d = pick([3, 4, 5, 6, 8]), k = int(2, d - 1), m = int(3, 9), n = k * m, a = d * m; return [`כמה זה ${LTR(`${k}/${d}`)} של ${a}?`, n, near(n, [m, a - k]), `${LTR(`${a} : ${d} = ${m}`)}, ואז ${LTR(`${m} × ${k} = ${n}`)}`]; }],
  6: [() => { const p = pick([10, 20, 25, 50, 75]), a = 20 * int(2, 15), n = a * p / 100; return [`כמה הם ${p}% מ-${a}?`, n, near(n, [a - n, n * 2], 5), LTR(`${a} × ${p} : 100 = ${n}`)]; },
    () => { const a = int(3, 12), b = int(2, 9), c = int(2, 9), n = a + b * c; return [`כמה זה ${LTR(`${a} + ${b} × ${c}`)}?`, n, near(n, [(a + b) * c, a * b + c]), 'קודם כופלים ואחר כך מחברים.']; },
    () => { const m = int(70, 90), d = int(2, 8), e = int(1, 6); return [`מה הממוצע של ${m - d}, ${m + d + e} ו-${m - e}?`, m, near(m, [m + 1, m - 2]), `הסכום הוא ${3 * m}, ומחלקים ב-3.`]; },
    () => { const p = pick([10, 20, 25, 50]), a = 20 * int(3, 15), n = a - a * p / 100; return [`משחק עלה ${a} שקלים וקיבל הנחה של ${p}%. מה המחיר החדש?`, n + ' שקלים', near(n, [a * p / 100, a - p], 5).map(x => x + ' שקלים'), `ההנחה היא ${a - n} שקלים.`]; },
    () => { const x = int(3, 12), a = int(2, 6), b = int(2, 15), c = a * x + b; return [`מה ערכו של x? ${LTR(`${a}x + ${b} = ${c}`)}`, x, near(x, [c - b]), `מחסרים ${b} ומחלקים ב-${a}.`]; }]
};
seed = 2767980456; // קבוע, כדי ששאלות החשבון הקיימות לא ישתנו
const PER = 30;
for (const g of [1, 2, 3, 4, 5, 6]) { const seen = new Set(); let i = 0; while (seen.size < PER) { const q = M[g][i++ % M[g].length](); if (seen.has(q[0]) || q[2].length !== 3) continue; seen.add(q[0]); add(g, 'math', '', ...q); } }
read(['science', 'media', 'odd', ['odd_math', 'math']]);
for (const q of require('./odd_visual.js').visualOdd()) { seed = seedOf(q.text); add(q.grade, 'odd', '', q.text, q.right, q.wrong, q.explain); }
for (const [grade, show, text, right, wrong, tf] of require('./shows.js').shows(fs.readFileSync(path.join(__dirname, 'shows.txt'), 'utf8'), (text, list, n) => { seed = seedOf(text); if (list.length < n) throw new Error('חסרות תשובות שגויות: ' + text); return shuffle(list).slice(0, n); })) {
  seed = seedOf(text); if (wrong.includes(right)) throw new Error('התשובה הנכונה גם שגויה: ' + text); add(grade, 'media', show, text, right, wrong); phrased.set(text, tf);
}
read(['geography', 'geometry']);
for (const q of bank) validateQuiz({ title: 'x', questions: [q] });
/* נוסחים שמתקבלים בסגנון "כתיבת תשובה" */
for (const line of fs.readFileSync(path.join(__dirname, 'typed.txt'), 'utf8').split('\n')) {
  if (!line.trim() || line[0] === '#') continue;
  const [text, ...typed] = line.split('|'), q = bank.find(q => q.text === text);
  if (!q) throw new Error('typed.txt: אין במאגר שאלה כזאת: ' + text); if (!typed.includes(q.options[q.correct])) throw new Error('typed.txt: חסרה התשובה מהמאגר: ' + text);
  validateQuiz({ title: 'x', questions: [{ type: 'typed', text, options: typed }] }); q.typed = typed;
}
/* ניסוח לסגנון "נכון או לא נכון": כללים לשאלות שבנויות בתבנית, ו-tf.txt לכל השאר */
const RULES = [
  [/^כמה זה (.+)\?$/, 'האם $1 שווה {}?'], [/^כמה הם (.+)\?$/, 'האם $1 הם {}?'], [/^(לנועה .+)\. כמה יש לה עכשיו\?$/, '$1. האם יש לה עכשיו {}?'], [/^(בכל שקית .+)\. כמה סוכריות יש ב-(\d+) שקיות\?$/, '$1. האם יש {} סוכריות ב-$2 שקיות?'],
  [/^מה (ההיקף|השטח|הממוצע) של (.+)\?$/, 'האם $1 של $2 הוא {}?'], [/^(משחק עלה .+)\. מה המחיר החדש\?$/, '$1. האם המחיר החדש הוא {}?'], [/^מה ערכו של x\? (.+)$/, 'האם x שווה {}?\n$1'],
  [/^השלימו: ([^"]*[A-Za-z][^"]*___.*|___.*)$/, 'האם נכון להשלים כאן {}?\n$1'], [/^מה זה (.+)\?$/, 'האם $1 זה {}?'], [/^איזה (?:צבע|מספר) הוא (.+)\?$/, 'האם $1 זה {}?'],
  [/^מה ההפך של (.+)\?$/, 'האם {} הוא ההפך של $1?'], [/^מה צורת (הרבים|העבר) של (.+)\?$/, 'האם צורת $1 של $2 היא {}?'], [/^מה פירוש (.+)\?$/, 'האם הפירוש של $1 הוא {}?']
];
for (const line of fs.readFileSync(path.join(__dirname, 'tf.txt'), 'utf8').split('\n')) {
  if (!line.trim() || line[0] === '#') continue; const f = line.split('|'); if (f.length !== 2 || !f[1].includes('{}') || phrased.has(f[0])) throw new Error('tf.txt: שורה לא תקינה: ' + line);
  if (!bank.some(q => q.text === f[0])) throw new Error('tf.txt: אין במאגר שאלה כזאת: ' + f[0]); phrased.set(...f);
}
for (const q of bank) {
  if (q.subject === 'odd' || q.topic === 'מה שונה מספרית') continue; // שאלות "מה שונה" מציגות את כל ארבע האפשרויות יחד
  const rule = q.subject === 'math' || q.subject === 'english' ? RULES.find(([r]) => r.test(q.text)) : null, tf = phrased.get(q.text) || rule && q.text.replace(...rule);
  if (!tf) { console.warn('אין ניסוח נכון או לא נכון: ' + q.text); continue; }
  for (const o of q.options) if (tf.replaceAll('{}', o).length > 160) throw new Error('ניסוח ארוך מדי: ' + tf); q.tf = tf;
}
/* שאלות אנגלית מרמה ד' ומעלה, שכל התשובות שלהן באנגלית, מקבלות קריינות מוקלטת. הקבצים: public/words/ */
const spoken = bank.filter(q => q.subject === 'english' && q.grade >= 4 && q.options.every(o => /^[A-Za-z]|^\d+:\d+$/.test(o))).map(q => q.text);
fs.writeFileSync(path.join(__dirname, '../public/words.js'), `/* נוצר ב-bank/build.js. שאלות שיש קריינות לתשובות שלהן, ושם הקובץ של כל תשובה */\nconst Words = { ask: ${JSON.stringify(spoken)}, file: w => w.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') };\nif (typeof module === 'object') module.exports = Words;\n`);
const texts = new Set(bank.map(q => q.grade + q.text)); if (texts.size !== bank.length) throw new Error('יש שאלה כפולה');
fs.writeFileSync(path.join(__dirname, '../bank.json'), '[\n' + bank.map(q => JSON.stringify(q)).join(',\n') + '\n]\n');
const n = {}; for (const q of bank) (n[q.subject] ??= [0, 0, 0, 0, 0, 0])[q.grade - 1]++; console.log(n, bank.length, 'פרשות:', new Set(bank.filter(q => q.subject === 'parasha').map(q => q.topic).filter(Boolean)).size);
const per = {}; for (const q of bank) if (q.subject === 'media' && q.topic) per[q.topic] = (per[q.topic] || 0) + 1; console.log('סדרות:', per);
