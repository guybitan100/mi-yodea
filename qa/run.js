'use strict';
/* שער השחרור: npm run qa. מריץ את כל הבדיקות, כותב דוח ל-qa/report.md, ויוצא עם שגיאה אם משהו נכשל.
   npm run qa -- --quick מדלג על הדפדפנים, וזה לא מספיק לשחרור */
const { spawn, spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), quick = process.argv.includes('--quick'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-')), demo = path.join(tmp, 'demo.html');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout;
const sh = (cmd, args, limit = 300e3) => new Promise(done => {
  const p = spawn(cmd, args, { cwd: ROOT, detached: true }); let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  const t = setTimeout(() => { out += '\nחריגה מהזמן'; try { process.kill(-p.pid, 'SIGKILL'); } catch { } }, limit); p.on('error', e => { clearTimeout(t); done({ code: 1, out: e.message }); }); p.on('close', code => { clearTimeout(t); done({ code, out }); });
});
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const results = [];
const step = async (name, f) => { const t = Date.now(); let ok = true, note = ''; try { note = await f() || ''; } catch (e) { ok = false; note = e.message; } results.push({ name, ok, note, s: ((Date.now() - t) / 1000).toFixed(0) }); console.log(`${ok ? '✓' : '✗'} ${name} (${results.at(-1).s} שניות)${note ? ': ' + note : ''}`); };
const browser = (file, args, pass) => async () => { const r = await sh('python3', ['-u', path.join('e2e', file), ...args]); const at = (r.out.match(/File ".*e2e_\w+\.py", line \d+/g) || []).pop() || ''; need(r.code === 0 && pass.test(r.out), 'נכשל. ' + at + '\nסוף הפלט:\n' + r.out.trim().split('\n').slice(-12).join('\n')); };

(async () => {
  await step('תחביר', async () => { for (const f of git('ls-files', '*.js').trim().split('\n').filter(f => fs.existsSync(path.join(ROOT, f)))) { const r = await sh('node', ['--check', f]); need(r.code === 0, f + '\n' + r.out); } });
  await step('בדיקות יחידה וכיסוי', async () => {
    const r = await sh('node', ['--test', '--test-reporter=tap', '--test-timeout=60000', '--experimental-test-coverage', '--test-coverage-include=public/engine.js', '--test-coverage-include=server.js', '--test-coverage-include=bank.js', '--test-coverage-include=library.js', '--test-coverage-lines=90', 'test/engine.test.js', 'test/fuzz.test.js', 'test/server.test.js', 'test/bank.test.js', 'test/library.test.js']);
    const n = +(/^# pass (\d+)/m.exec(r.out) || [])[1]; need(r.code === 0, r.out.split('\n').filter(l => /^not ok|expected|actual|coverage/.test(l)).join('\n')); need(read('README.md').includes(`# ${n} בדיקות`) && read('docs/guide.html').includes(`${n} בדיקות`), `יש ${n} בדיקות, אבל ב-README או במדריך כתוב מספר אחר`); return `${n} עברו, כיסוי ${(/all files\s*\|\s*([\d.]+)/.exec(r.out) || [])[1]}%`; });
  await step('המאגר תואם למקור', async () => { const before = read('bank.json'), r = await sh('node', ['bank/build.js']); need(r.code === 0, r.out); need(read('bank.json') === before, 'bank.json לא מעודכן. הריצו npm run bank ושמרו'); const n = JSON.parse(before).length; need(read('README.md').includes(n + ' שאלות'), `במאגר ${n} שאלות, וב-README כתוב מספר אחר`); return n + ' שאלות'; });
  await step('גרסה ומדריך', async () => { const v = JSON.parse(read('package.json')).version, [a, b] = v.split('.'); need(read('docs/guide.html').includes(`גרסה ${a}.${b}`), `המדריך לא מציין גרסה ${a}.${b}`); need(fs.statSync(path.join(ROOT, 'docs/mi-yodea-guide.pdf')).size > 1e5, 'ה-PDF חסר'); return v; });
  await step('אין סודות במאגר', async () => { const bad = git('grep', '-nIE', 'sk-ant-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|BEGIN [A-Z ]*PRIVATE KEY').trim(); need(!bad, 'נראה כמו מפתח:\n' + bad.split('\n').map(l => l.split(':').slice(0, 2).join(':')).join('\n')); need(!git('ls-files', 'home/.env', '.env', 'data').trim(), 'קובץ פרטי נמצא ב-git'); });
  await step('בניית האתר', async () => { const r = await sh('node', ['build-demo.js', demo]); need(r.code === 0, r.out); const h = fs.readFileSync(demo, 'utf8'); need(!/<script src=/.test(h) && h.includes('DEMO_BANK'), 'הדף לא ארוז כמו שצריך'); return Math.round(h.length / 1024) + 'KB'; });
  if (quick) results.push({ name: 'דפדפנים', ok: false, note: 'דולגו (--quick). אי אפשר לשחרר כך', s: 0 });
  else {
    await step('משחק בלי שרת, כל המצבים', browser('e2e_net.py', ['.'], /errors set\(\)/));
    await step('מקרי קצה בחיבור הישיר', browser('e2e_net_edge.py', ['.'], /failed \[\]/));
    await step('משחק מלא מול השרת', browser('e2e_game.py', ['.', demo], /\d+ \[\]\s*$/));
    await step('בניית חידון', browser('e2e_builder.py', ['.', demo], /err \[\]/));
    await step('גרסה 3: המצאות, הצבעה, סימון, מסך אחד ואתגר', browser('e2e_v3.py', ['.'], /errors set\(\)/));
    await step('סוגי שאלות, קבוצות, שלט, דוח ותרגול', browser('e2e_v2.py', ['.', demo], /errors set\(\)/));
  }
  const failed = results.filter(r => !r.ok), cell = s => String(s).split('\n')[0].replace(/\|/g, '/');
  fs.writeFileSync(path.join(__dirname, 'report.md'), `# דוח QA, גרסה ${JSON.parse(read('package.json')).version}\n\n**${failed.length ? 'לא מוכן לשחרור' : 'מוכן לשחרור'}** · ${git('rev-parse', '--short', 'HEAD').trim()}${git('status', '--porcelain').trim() ? ' עם שינויים שלא נשמרו' : ''}\n\n| בדיקה | תוצאה | פרטים |\n| --- | --- | --- |\n${results.map(r => `| ${r.name} | ${r.ok ? 'עבר' : 'נכשל'} | ${cell(r.note)} |`).join('\n')}\n`);
  console.log(failed.length ? `\nלא מוכן לשחרור. נכשלו: ${failed.map(r => r.name).join(', ')}` : '\nמוכן לשחרור'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(failed.length ? 1 : 0);
})();
