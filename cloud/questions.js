'use strict';
/* כותב את cloud/questions.csv מתוך bank.json, לייבוא לטבלה questions ב-Supabase. --check רק בודק שהוא מעודכן */
const fs = require('fs'), path = require('path'), idOf = q => require('crypto').createHash('sha256').update([q.grade, q.subject, q.text].join('|')).digest('hex').slice(0, 12);
const cell = v => v === undefined ? '' : `"${String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/"/g, '""')}"`, cols = ['subject', 'grade', 'topic', 'text', 'options', 'correct', 'explain', 'source', 'seconds', 'tf', 'typed'];
const list = JSON.parse(fs.readFileSync(path.join(__dirname, '../bank.json'), 'utf8')), file = path.join(__dirname, 'questions.csv');
if (new Set(list.map(idOf)).size !== list.length) throw new Error('שתי שאלות עם אותו מזהה');
const csv = [['id', ...cols].join(','), ...list.map(q => [cell(idOf(q)), ...cols.map(c => cell(c === 'tf' ? q.tf ?? '' : q[c]))].join(','))].join('\n') + '\n';
if (!process.argv.includes('--check')) fs.writeFileSync(file, csv); else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== csv) { console.error('cloud/questions.csv לא מעודכן. הריצו node cloud/questions.js ושמרו'); process.exit(1); }
