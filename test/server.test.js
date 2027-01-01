const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { createServer } = require('../server.js');
const quiz = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/quiz.json')));
async function up(opts) {
  const s = createServer({ password: 'סוד', ...opts }); await new Promise(r => s.listen(0, r)); const base = 'http://127.0.0.1:' + s.address().port;
  const post = async (p, b) => { const r = await fetch(base + '/api/' + p, { method: 'POST', body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
  const listen = (pin, t) => { const c = new AbortController(), o = { views: [], stop: () => c.abort() }; (async () => { try { const r = await fetch(`${base}/api/rooms/${pin}/events?t=${t}`, { signal: c.signal }); let buf = ''; for await (const x of r.body.pipeThrough(new TextDecoderStream())) { buf += x; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i).match(/^data: (.*)$/m); buf = buf.slice(i + 2); if (m) { o.last = JSON.parse(m[1]); o.at = Date.now(); o.views.push(m[1]); } } } } catch { } })(); return o; };
  return { s, base, post, listen, down: () => { s.closeAllConnections(); return new Promise(r => s.close(r)); } };
}
const until = async (f, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout ' + f); await new Promise(r => setTimeout(r, 10)); } };
test('100 משתתפים משחקים שאלה מלאה', async () => {
  const a = await up(); const room = await a.post('rooms', { password: 'סוד', quiz, settings: { approve: true } }); assert.equal(room.status, 201);
  const host = a.listen(room.pin, room.token), act = (token, action, data) => a.post(`rooms/${room.pin}/act`, { token, action, data });
  const ps = []; for (let i = 0; i < 100; i++) { const r = await a.post(`rooms/${room.pin}/join`, { fruit: i % 8, trait: Math.floor(i / 8) }); assert.equal(r.status, 201); ps.push({ t: r.token, l: a.listen(room.pin, r.token) }); }
  await until(() => host.last?.players?.length === 100 && ps.every(p => p.l.last)); assert.ok(!ps[0].l.views.join('').includes('players'));
  await act(room.token, 'approveAll'); await act(room.token, 'next'); await until(() => ps.every(p => p.l.last.phase === 'active'));
  assert.ok(!ps.some(p => p.l.views.join('').includes('"correct"')));
  const spread = Math.max(...ps.map(p => p.l.at)) - Math.min(...ps.map(p => p.l.at)); console.log('הפרש הגעה בין 100 מכשירים (ms):', spread);
  assert.equal((await act(ps[0].t, 'next')).status, 403);
  await Promise.all(ps.map((p, i) => act(p.t, 'answer', i % 2 ? 2 : 0))); await until(() => ps.every(p => p.l.last.phase === 'reveal'));
  assert.deepEqual(host.last.q.counts, [50, 0, 50, 0]); assert.equal(ps[1].l.last.me.last.ok, true); assert.equal(ps[0].l.last.me.last.ok, false);
  ps[3].l.stop(); await until(() => host.last.players.some(p => !p.connected)); const back = a.listen(room.pin, ps[3].t); await until(() => back.last?.me?.score === 1000);
  await act(room.token, 'close'); assert.equal(a.s.rooms.size, 0); await a.down();
});
test('סיסמה, קודים שגויים וקבצים', async () => {
  const a = await up({ missLimit: 5 }); assert.equal((await a.post('host', { password: 'x' })).status, 401); assert.equal((await a.post('rooms', { quiz })).status, 401);
  const st = []; for (let i = 0; i < 7; i++) st.push((await fetch(a.base + '/api/rooms/99999' + i)).status); assert.deepEqual(st, [404, 404, 404, 404, 404, 429, 429]);
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/bank.json', '/server.js']) assert.equal((await fetch(a.base + p)).status, 404);
  const logo = await fetch(a.base + '/logo.jpeg'); assert.equal(logo.status, 200); assert.equal(logo.headers.get('content-type'), 'image/jpeg'); assert.ok((await logo.arrayBuffer()).byteLength > 100000);
  await a.down();
});
test('השרת אינו פותח גישת CORS למקורות זרים', async () => {
  const a = await up(), get = o => fetch(a.base + '/healthz', { headers: { origin: o } }).then(r => r.headers.get('access-control-allow-origin'));
  assert.equal(await get('http://other.example'), null); assert.equal(await get('https://evil.example'), null); await a.down();
});
test('שלט: חזרה למשחק פתוח עם סיסמה, והתשובה נשלחת רק אליו', async () => {
  const a = await up(), room = await a.post('rooms', { password: 'סוד', quiz, settings: { approve: false } }), act = (token, action, data) => a.post(`rooms/${room.pin}/act`, { token, action, data });
  assert.equal((await a.post(`rooms/${room.pin}/host`, { password: 'לא' })).status, 401); assert.equal((await a.post('host', { password: 'סוד' })).rooms[0].pin, room.pin);
  const r = await a.post(`rooms/${room.pin}/host`, { password: 'סוד' }); assert.equal(r.token, room.token); assert.equal(r.join, room.join);
  const p = await a.post(`rooms/${room.pin}/join`, { fruit: 1, trait: 1 }), wall = a.listen(room.pin, room.token), pad = a.listen(room.pin, room.token + '&remote=1'), kid = a.listen(room.pin, p.token + '&remote=1');
  await until(() => wall.last && pad.last && kid.last); await act(room.token, 'next'); await until(() => pad.last.phase === 'active' && kid.last.phase === 'active');
  assert.ok(pad.last.key); assert.ok(!wall.views.join('').includes('"key"') && !kid.views.join('').includes('"key"')); assert.equal(kid.last.role, 'player'); assert.equal((await act(p.token, 'accept', { text: 'x' })).status, 403);
  await a.down();
});
test('התרגול סגור בזמן משחק', async () => {
  const { Bank } = require('../bank.js'), a = await up({ bank: new Bank({ dir: fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pb-')) }) }), go = () => a.post('practice', { grade: 1, subjects: ['math'], count: 5 }); assert.equal((await go()).questions.length, 5);
  const room = await a.post('rooms', { password: 'סוד', quiz, settings: { approve: false } }); await a.post(`rooms/${room.pin}/join`, { fruit: 1, trait: 1 }); await a.post(`rooms/${room.pin}/act`, { token: room.token, action: 'next' }); assert.equal((await go()).status, 409); await a.down();
});
test('לקוח שלא קורא ועזב לא מפיל את השרת', async () => {
  const net = require('node:net'), a = await up({ ping: 40 }), long = { title: 't', questions: [{ type: 'order', text: 'w'.repeat(160), options: ['a', 'b', 'c', 'd'].map(x => x.repeat(70)) }] };
  const room = await a.post('rooms', { password: 'סוד', quiz: long, settings: { approve: false, pace: 'open' } }), act = (token, action, data) => a.post(`rooms/${room.pin}/act`, { token, action, data });
  const p = await a.post(`rooms/${room.pin}/join`, { fruit: 0, trait: 0 }); await a.post(`rooms/${room.pin}/join`, { fruit: 1, trait: 1 });
  const s = net.connect(a.s.address().port, '127.0.0.1'); s.on('error', () => {}); s.pause(); s.write(`GET /api/rooms/${room.pin}/events?t=${p.token} HTTP/1.1\r\nHost: x\r\n\r\n`); const e = a.s.rooms.get(room.pin); await until(() => e.streams.size === 1);
  const st = [...e.streams][0]; st.res.write(':' + 'x'.repeat(9e5) + '\n\n'); await act(p.token, 'leave'); await until(() => e.streams.size === 0); await new Promise(r => setTimeout(r, 200));
  assert.equal((await fetch(a.base + '/healthz')).status, 200); s.destroy(); await a.down();
});
test('קודים שגויים מאותה כתובת לא עוצרים את מי שכבר בפנים', async () => {
  const a = await up({ missLimit: 3 }), room = await a.post('rooms', { password: 'סוד', quiz, settings: { approve: false } }), p = await a.post(`rooms/${room.pin}/join`, { fruit: 1, trait: 1 });
  for (let i = 0; i < 5; i++) await fetch(a.base + '/api/rooms/00000' + i); assert.equal((await fetch(`${a.base}/api/rooms/${room.pin}`)).status, 429); // מי שמנחש קודים לא מגלה איזה קוד קיים
  assert.equal((await a.post(`rooms/${room.pin}/act`, { token: room.token, action: 'next' })).status, 200); const l = a.listen(room.pin, p.token); await until(() => l.last); assert.equal((await a.post(`rooms/${room.pin}/act`, { token: 'x', action: 'next' })).status, 429);
  assert.equal((await fetch(a.base, { method: 'HEAD' })).status, 200); await a.down();
});
test('קבצים סטטיים: הקלטות מוגשות, ותיקייה או נתיב עוקף לא מפילים את השרת', async () => {
  const a = await up(), get = async p => { const r = await fetch(a.base + p); await r.arrayBuffer(); return [r.status, r.headers.get('content-type')]; };
  assert.deepEqual(await get('/words/went.mp3'), [200, 'audio/mpeg']); assert.deepEqual(await get('/favicon.ico'), [200, 'image/x-icon']);
  const page = await (await fetch(a.base + '/')).text(), list = [...page.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"/g)].map(m => m[1]); assert.equal(list.length, 4);
  for (const f of [...list, ...JSON.parse(fs.readFileSync(path.join(__dirname, '../public/app.webmanifest'), 'utf8')).icons.map(i => i.src)]) assert.equal((await get('/' + f))[0], 200, f); // כל אייקון שמוזכר קיים
  for (const p of ['/words', '/words/', '/words/x.mp3', '/words/..%2f..%2fserver.js', '/words/%2e%2e/app.js%00']) assert.equal((await get(p))[0], 404, p);
  assert.equal((await get('/'))[0], 200); await a.down();
});
test('מעבר נושא דרך השרת: רק המארח מקבל את המאגר, וגם 800 שאלות עוברות', async () => {
  const live = JSON.parse(fs.readFileSync(path.join(__dirname, '../bank.json'), 'utf8')), all = Array.isArray(live) ? live : live.questions, a = await up({ bank: { live: all, learn() {} } });
  const room = await a.post('rooms', { password: 'סוד', quiz, settings: { approve: false } }), kid = await a.post(`rooms/${room.pin}/join`, { fruit: 9, trait: 14 }), act = (token, action, data) => a.post(`rooms/${room.pin}/act`, { token, action, data });
  assert.equal((await act(room.token, 'bank')).questions.length, all.length); for (const [name, data] of [['bank'], ['swap', { quiz }]]) assert.equal((await act(kid.token, name, data)).status, 403);
  const { perTopic } = require('../public/engine.js'), big = { title: 'גדול', questions: perTopic(all, { grade: 6, subjects: ['parasha', 'math', 'geometry', 'english', 'science', 'geography', 'media', 'odd'], topic: '' }, 100) };
  await act(room.token, 'next'); assert.equal((await act(room.token, 'swap', { quiz: big })).status, 200); assert.equal(a.s.rooms.get(room.pin).room.queue.length, 800); assert.equal(a.s.rooms.get(room.pin).room.quiz.title, 'גדול');
  await a.down();
});
