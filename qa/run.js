'use strict';
/* שער השחרור: npm run qa. מריץ את כל הבדיקות, כותב דוח ל-qa/report.md, ויוצא עם שגיאה אם משהו נכשל.
   בדיקות הדפדפן רצות במקביל, QA_JOBS קובע כמה (1 = אחת אחרי השנייה). לכל תסריט e2e פורט וקבצים זמניים משלו
   npm run qa -- --quick מדלג על הדפדפנים, וזה לא מספיק לשחרור */
const { spawn, spawnSync } = require('child_process'), net = require('net'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), quick = process.argv.includes('--quick'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-')), demo = path.join(tmp, 'demo.html');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout;
const JOBS = Math.min(8, Math.max(1, Math.floor(+process.env.QA_JOBS) || 3)); // 1 עד 8, וכל ערך לא מספרי נותן 3
// התהליכים רצים detached, ולכן Ctrl-C לא מגיע אליהם. Chromium פותח קבוצה משלו, ולכן עוברים על כל העץ.
// קודם מקפיאים, כדי ששום תהליך לא ייוולד או יאבד את ההורה תוך כדי, ורק אז הורגים
const live = new Set(), signal = (pid, s) => { try { process.kill(pid, s); } catch { } };
const killTree = roots => {
  if (!roots.length) return; const found = new Set(); roots.forEach(p => signal(-p, 'SIGSTOP'));
  for (let grew = true; grew;) { grew = false; for (const [pid, ppid, pgid] of String(spawnSync('ps', ['-A', '-o', 'pid=,ppid=,pgid='], { encoding: 'utf8' }).stdout).trim().split('\n').map(l => l.trim().split(/\s+/).map(Number))) if (!found.has(pid) && (roots.includes(pgid) || roots.includes(ppid) || found.has(ppid))) { found.add(pid); signal(pid, 'SIGSTOP'); grew = true; } }
  found.forEach(p => signal(p, 'SIGKILL')); roots.forEach(p => signal(-p, 'SIGKILL'));
};
// npm run מריץ דרך sh, ו-SIGTERM ל-npm הורג את sh בלי להגיע אלינו. כשההורה נעלם יוצאים
if (process.env.npm_lifecycle_event) { const parent = process.ppid; setInterval(() => { if (process.ppid !== parent) process.exit(143); }, 500).unref(); }
process.on('exit', () => { killTree([...live]); fs.rmSync(tmp, { recursive: true, force: true }); });
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(128 + os.constants.signals[s]));
const sh = (cmd, args, limit = 300e3) => new Promise(done => {
  const p = spawn(cmd, args, { cwd: ROOT, detached: true }); let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  if (p.pid) live.add(p.pid); const end = r => { clearTimeout(t); live.delete(p.pid); done(r); };
  const t = setTimeout(() => { out += '\nחריגה מהזמן'; killTree([p.pid]); }, limit); p.on('error', e => end({ code: 1, out: e.message })); p.on('close', code => end({ code, out }));
});
// שרת שנשאר מריצה קודמת על פורט של e2e היה גורם לתסריט לבדוק בשקט קוד ישן
const busy = port => new Promise(done => { const s = net.connect({ port, host: 'localhost' }), end = v => { s.destroy(); done(v); }; s.setTimeout(2000, () => end(true)); s.on('connect', () => end(true)); s.on('error', () => end(false)); });
process.env.MI_CLOUD = '{"url":"","key":""}'; // הבדיקות לא פונות למסד האמיתי. e2e_cloud מגדיר מסד מדומה, ו"האתר החי" בודק את האמיתי
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const results = [];
let shown = 0; // תמיד מדפיסים לפי סדר הרשימה, גם כשבדיקה מאוחרת מסתיימת קודם
const flush = () => { for (let r; (r = results[shown])?.done; shown++) console.log(`${r.ok ? '✓' : '✗'} ${r.name} (${r.s} שניות)${r.note ? ': ' + r.note : ''}`); };
const run = async (r, f) => { const t = Date.now(); let ok = true, note = ''; try { note = await f() || ''; } catch (e) { ok = false; note = e.message; } Object.assign(r, { ok, note, s: ((Date.now() - t) / 1000).toFixed(0), done: true }); flush(); };
const step = (name, f) => { const r = { name }; results.push(r); return run(r, f); };
const browser = (file, args, pass) => async () => { const r = await sh('python3', ['-u', path.join('e2e', file), ...args]); const at = (r.out.match(/File ".*e2e_\w+\.py", line \d+/g) || []).pop() || ''; need(r.code === 0 && pass.test(r.out), 'נכשל. ' + at + '\nסוף הפלט:\n' + r.out.trim().split('\n').slice(-12).join('\n')); };

(async () => {
  await step('תחביר', async () => { for (const f of git('ls-files', '*.js').trim().split('\n').filter(f => fs.existsSync(path.join(ROOT, f)))) { const r = await sh('node', ['--check', f]); need(r.code === 0, f + '\n' + r.out); } });
  await step('בדיקות יחידה וכיסוי', async () => {
    const r = await sh('node', ['--test', '--test-reporter=tap', '--test-timeout=60000', '--experimental-test-coverage', '--test-coverage-include=public/engine.js', '--test-coverage-include=server.js', '--test-coverage-include=bank.js', '--test-coverage-include=library.js', '--test-coverage-lines=90', ...fs.readdirSync(path.join(ROOT, 'test')).filter(f => f.endsWith('.test.js')).sort().map(f => 'test/' + f)]);
    const n = +(/^# pass (\d+)/m.exec(r.out) || [])[1]; need(r.code === 0, r.out.split('\n').filter(l => /^not ok|expected|actual|coverage/.test(l)).join('\n')); need(read('README.md').includes(`# ${n} בדיקות`) && read('docs/guide.html').includes(`${n} בדיקות`), `יש ${n} בדיקות, אבל ב-README או במדריך כתוב מספר אחר`); return `${n} עברו, כיסוי ${(/all files\s*\|\s*([\d.]+)/.exec(r.out) || [])[1]}%`; });
  await step('המאגר תואם למקור', async () => { const before = read('bank.json'), r = await sh('node', ['bank/build.js']); need(r.code === 0, r.out); need(read('bank.json') === before, 'bank.json לא מעודכן. הריצו npm run bank ושמרו'); const c = await sh('node', ['cloud/questions.js', '--check']); need(c.code === 0, c.out); const n = JSON.parse(before).length; need(read('README.md').includes(n + ' שאלות'), `במאגר ${n} שאלות, וב-README כתוב מספר אחר`); return n + ' שאלות'; });
  await step('גרסה ומדריך', async () => { const v = JSON.parse(read('package.json')).version, [a, b] = v.split('.'); need(read('docs/guide.html').includes(`גרסה ${a}.${b}`), `המדריך לא מציין גרסה ${a}.${b}`); need(fs.statSync(path.join(ROOT, 'docs/quizzo-guide.pdf')).size > 1e5, 'ה-PDF חסר'); return v; });
  await step('אין סודות במאגר', async () => { const bad = git('grep', '-nIE', 'sk-ant-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sb_secret_[A-Za-z0-9_-]{12,}|BEGIN [A-Z ]*PRIVATE KEY').trim(); need(!bad, 'נראה כמו מפתח:\n' + bad.split('\n').map(l => l.split(':').slice(0, 2).join(':')).join('\n')); need(!git('ls-files', 'home/.env', '.env', 'data').trim(), 'קובץ פרטי נמצא ב-git'); });
  await step('הרשאות החידונים בחשבונות', async () => { const r = await sh('sh', ['cloud/test.sh'], 120e3); if (r.code === 77 && !process.env.CI) return 'דולג: אין Postgres במחשב הזה. ב-GitHub זה נבדק'; need(r.code === 0 && r.out.includes('permissions ok'), r.code === 77 ? 'אין Postgres' : r.out); return 'מול Postgres אמיתי'; });
  await step('בניית האתר', async () => { const { MI_CLOUD, ...real } = process.env, site = spawnSync('node', ['build-demo.js', path.join(tmp, 'site.html'), 'https://example.com/'], { cwd: ROOT, env: real, encoding: 'utf8' }); need(site.status === 0, site.stderr); const r = await sh('node', ['build-demo.js', demo]); need(r.code === 0, r.out); const h = fs.readFileSync(demo, 'utf8'); need(!/<script src=/.test(h) && h.includes('DEMO_BANK'), 'הדף לא ארוז כמו שצריך'); return Math.round(h.length / 1024) + 'KB'; });
  if (quick) results.push({ name: 'דפדפנים', ok: false, note: 'דולגו (--quick). אי אפשר לשחרר כך', s: 0 });
  else {
    // בסדר הדוח. לכל תסריט: הפורט שלו (חייב להיות זהה למה שכתוב בו), וזמן ריצה בשניות בערך, כי במקביל מתחילים מהארוכות
    const list = [
      ['משחק בלי שרת, כל המצבים', 'e2e_net.py', ['.'], /errors set\(\)/, 3333, 180],
      ['מקרי קצה בחיבור הישיר', 'e2e_net_edge.py', ['.'], /failed \[\]/, 3335, 175],
      ['משחק מלא מול השרת', 'e2e_game.py', ['.', demo], /\d+ \[\]\s*$/, 3111, 165],
      ['בניית חידון', 'e2e_builder.py', ['.', demo], /err \[\]/, 3336, 30],
      ['גרסה 3: המצאות, הצבעה, סימון, מסך אחד ואתגר', 'e2e_v3.py', ['.'], /errors set\(\)/, 3334, 130],
      ['סוגי שאלות, קבוצות, שלט, דוח ותרגול', 'e2e_v2.py', ['.', demo], /errors set\(\)/, 3222, 150],
      ['מעבר נושא, כמות לנושא ומסך בלי ריצוד', 'e2e_swap.py', ['.'], /errors set\(\)/, 3337, 45],
      ['גיבוי, שחזור ובחירת פרשה', 'e2e_backup.py', ['.'], /errors set\(\)/, 3444, 60],
      ['לוח נושאים, גלגלי הצלה, עזרה והקראה', 'e2e_party.py', ['.'], /errors set\(\)/, 3445, 45],
      ['קריינות לתשובות באנגלית', 'e2e_words.py', ['.'], /words ok/, 3493, 45],
      ['חשבון מנהל וחידונים במסד הנתונים', 'e2e_cloud.py', ['.'], /errors set\(\)/, 3446, 30],
      ['מדידה אנונימית ודשבורד', 'e2e_stats.py', ['.'], /errors set\(\)/, 3447, 40],
      ['מסכים מותאמים וקוד QR', 'e2e_responsive.py', ['.'], /responsive ok/, 3449, 20],
    ];
    const taken = await Promise.all(list.map(x => busy(x[4]))); // לפני שמשהו עולה
    const queue = list.map(([name, file, args, pass, port, secs], i) => { const r = { name }; results.push(r); return { r, secs, f: taken[i] ? async () => need(false, `פורט ${port} תפוס, ולכן ${file} לא הורץ. סגרו את התהליך שמאזין לו (lsof -i :${port}) והריצו שוב`) : browser(file, args, pass) }; });
    if (JOBS > 1) queue.sort((a, b) => b.secs - a.secs);
    await Promise.all(Array.from({ length: JOBS }, async () => { for (let x; (x = queue.shift());) await run(x.r, x.f); }));
  }
  const failed = results.filter(r => !r.ok), cell = s => String(s).split('\n')[0].replace(/\|/g, '/');
  fs.writeFileSync(path.join(__dirname, 'report.md'), `# דוח QA, גרסה ${JSON.parse(read('package.json')).version}\n\n**${failed.length ? 'לא מוכן לשחרור' : 'מוכן לשחרור'}** · ${git('rev-parse', '--short', 'HEAD').trim()}${git('status', '--porcelain').trim() ? ' עם שינויים שלא נשמרו' : ''}\n\n| בדיקה | תוצאה | פרטים |\n| --- | --- | --- |\n${results.map(r => `| ${r.name} | ${r.ok ? 'עבר' : 'נכשל'} | ${cell(r.note)} |`).join('\n')}\n`);
  console.log(failed.length ? `\nלא מוכן לשחרור. נכשלו: ${failed.map(r => r.name).join(', ')}` : '\nמוכן לשחרור'); process.exit(failed.length ? 1 : 0);
})();
