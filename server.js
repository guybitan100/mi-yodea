'use strict';
/* שרת "מי יודע?". בלי תלויות: Node 20 ומעלה, ותו לא. עדכונים חיים עוברים ב-Server-Sent Events. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const { Room, GameError } = require('./public/engine.js');
const { Bank } = require('./bank.js'), { createAI } = require('./ai.js'), { Library } = require('./library.js');

const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const FILES = new Set(fs.readdirSync(PUB));
const VERSION = require('./package.json').version, HOUR = 3600e3, APP_ORIGINS = new Set(['capacitor://localhost', 'http://localhost', 'https://localhost']);

function lanAddress() {
  const all = Object.values(os.networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal).map(n => n.address);
  return all.find(a => a.startsWith('192.168.')) || all.find(a => /^(10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)) || all[0] || 'localhost';
}

function createServer(opts = {}) {
  const password = opts.password, publicUrl = opts.publicUrl, trustProxy = !!opts.trustProxy;
  const bank = opts.bank, library = opts.library;
  const rooms = new Map();  // pin -> {room, hostToken, tokens: Map(token -> playerId), streams: Set}
  const misses = new Map(); // ip -> {n, until}. נספרים רק כישלונות, כי כיתה שלמה יוצאת מאותה כתובת

  const token = () => crypto.randomBytes(24).toString('base64url');
  const same = (a, b) => { const h = x => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };
  const ipOf = req => (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress || '';
  const blocked = (ip, limit) => { const m = misses.get(ip); if (m && m.until < Date.now()) { misses.delete(ip); return false; } return !!m && m.n >= limit; };
  const miss = ip => { const m = misses.get(ip); if (m && m.until > Date.now()) m.n++; else misses.set(ip, { n: 1, until: Date.now() + 60e3 }); };
  const LIMIT = opts.missLimit || 120;
  /* כל כתיבה לזרם עוברת כאן. זרם שנסגר, או לקוח שלא קורא ומצטבר לו תור, מוצא מהרשימה ולא מפיל את השרת */
  const put = (s, text) => { const r = s.res; if (r.writableEnded || r.destroyed) return s.entry.streams.delete(s); if (r.writableLength > 2e6) { s.entry.streams.delete(s); return r.destroy(); } r.write(text); };

  const send = (s, room) => {
    const view = room.view(s.remote ? 'remote' : s.role, s.pid);
    put(s, 'data: ' + JSON.stringify(view) + '\n\n');
    if (view.phase === 'out') { s.entry.streams.delete(s); s.res.end(); }
  };
  const dirty = new Map(); // איחוד עדכונים צפופים לשידור אחד
  function broadcast(entry, only) {
    const d = dirty.get(entry);
    if (d) { if (!only) d.all = true; else d.ids.add(only); return; }
    const mark = { all: !only, ids: new Set(only ? [only] : []) }; dirty.set(entry, mark);
    setTimeout(() => {
      dirty.delete(entry);
      for (const s of entry.streams) if (mark.all || s.role === 'host' || mark.ids.has(s.pid)) send(s, entry.room);
    }, 30);
  }
  function closeRoom(pin) {
    const e = rooms.get(pin); if (!e) return;
    e.room.stop(); rooms.delete(pin);
    for (const s of e.streams) { put(s, 'event: gone\ndata: {}\n\n'); s.res.end(); }
  }
  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [pin, e] of rooms) if (now - e.room.touched > (e.room.phase === 'ended' ? 10 * 60e3 : 2 * HOUR)) closeRoom(pin);
    for (const [ip, m] of misses) if (m.until < now) misses.delete(ip);
    for (const e of rooms.values()) for (const s of e.streams) put(s, ': ping\n\n');
  }, opts.ping || 20e3); sweeper.unref();

  const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const refuse = (code, msg, status) => Object.assign(new GameError(code, msg), { status });
  async function body(req, max = 200e3) {
    let size = 0; const parts = [];
    for await (const c of req) { size += c.length; if (size > max) throw refuse('too_big', 'החידון גדול מדי. נסו פחות תמונות', 413); parts.push(c); }
    try { const v = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); if (v && typeof v === 'object') return v; } catch { }
    throw refuse('bad_json', 'בקשה לא תקינה', 400);
  }
  function checkHost(req, ip, given) {
    if (blocked('h' + ip, 10)) throw refuse('slow_down', 'יותר מדי ניסיונות. נסו שוב בעוד דקה', 429);
    if (!same(given || '', password)) { miss('h' + ip); throw refuse('bad_password', 'סיסמת המארח שגויה', 401); }
  }

  async function api(req, res, url) {
    const ip = ipOf(req), parts = url.pathname.split('/').slice(2);
    if (req.method === 'POST' && parts[0] === 'host') { const b = await body(req); checkHost(req, ip, b.password); return json(res, 200, { mine: library ? library.list : null, rooms: [...rooms].map(([pin, e]) => ({ pin, title: e.room.quiz.title, players: e.room.active().length, phase: e.room.phase })) }); }
    /* תרגול לבד: שאלות מהמאגר בלבד, בלי סיסמה. חידונים שהמנהל בנה לא נחשפים כאן */
    if (req.method === 'POST' && parts[0] === 'practice' && bank && opts.practice !== false) {
      if ([...rooms.values()].some(e => !['lobby', 'ended'].includes(e.room.phase))) throw refuse('busy', 'יש משחק באמצע. אפשר לתרגל אחרי שהוא נגמר', 409);
      return json(res, 200, bank.practice(await body(req)));
    }
    if (req.method === 'POST' && parts[0] === 'quizzes' && library) {
      const b = await body(req, 9e6); checkHost(req, ip, b.password);
      if (b.op === 'save') return json(res, 200, library.save(b.quiz || {}));
      if (b.op === 'drop') { library.drop(b.id); return json(res, 200, { ok: true }); }
      throw refuse('bad_action', 'פעולה לא מוכרת', 400);
    }
    if (req.method === 'POST' && parts[0] === 'bank' && bank) {
      const b = await body(req); checkHost(req, ip, b.password);
      const ids = Array.isArray(b.ids) ? b.ids.filter(x => typeof x === 'string').slice(0, 200) : [];
      try {
        if (b.op === 'generate') bank.start(b); else if (b.op === 'approve') bank.approve(ids); else if (b.op === 'reject') bank.reject(ids);
        else if (b.op === 'hide') bank.hide(ids[0]); else if (b.op !== 'list') throw new Error('פעולה לא מוכרת');
      } catch (e) { throw refuse('bank', /[\u05d0-\u05ea]/.test(e.message) ? e.message : 'שמירת המאגר נכשלה', 400); }
      return json(res, 200, bank.view());
    }
    if (parts[0] !== 'rooms') throw refuse('not_found', 'לא נמצא', 404);
    if (req.method === 'POST' && parts.length === 1) {
      const b = await body(req, 9e6); checkHost(req, ip, b.password);
      if (rooms.size >= 500) throw refuse('busy', 'השרת מלא כרגע', 503);
      let pin; do pin = String(crypto.randomInt(100000, 1000000)); while (rooms.has(pin));
      const entry = { hostToken: token(), tokens: new Map(), streams: new Set() };
      const { approve, names, pace, time, board, second, teams, shuffle, emotes, theme, mode } = b.settings || {};
      entry.room = new Room({ quiz: b.quiz, pin, imageUrl: i => `/api/rooms/${pin}/img/${i}`, approve, names, pace, time, board, second, teams, shuffle, emotes, theme, mode,
        onEmote: e => { const m = 'event: emote\ndata: ' + JSON.stringify(e) + '\n\n'; for (const s of entry.streams) if (s.role === 'host' && !s.remote) put(s, m); }, rand: () => crypto.randomInt(2 ** 32) / 2 ** 32, onChange: (r, only) => { if (r.phase === 'lobby') entry.learned = false; if (r.phase === 'ended' && !entry.learned) { entry.learned = true; try { bank?.learn(r.report); } catch (e) { console.error('שמירת הסיכום נכשלה:', e.message); } } broadcast(entry, only); } });
      rooms.set(pin, entry);
      const port = req.socket.localPort, host = req.headers.host || '';
      const join = publicUrl || (/^(localhost|127\.|\[::1\])/.test(host) ? `http://${lanAddress()}:${port}` : `${trustProxy && req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${host}`);
      entry.join = join; return json(res, 201, { pin, token: entry.hostToken, join });
    }
    const entry = rooms.get(parts[1]);
    /* מי שכבר בפנים מזדהה באסימון, ולכן קודים שגויים של אחרים מאותה כתובת לא עוצרים אותו */
    const slow = () => { if (blocked(ip, LIMIT)) throw refuse('slow_down', 'יותר מדי ניסיונות. נסו שוב בעוד דקה', 429); }, inside = req.method === 'GET' ? parts[2] === 'events' : parts[2] === 'act';
    if (!entry || !inside) slow();
    if (!entry) { miss(ip); throw refuse('no_room', 'לא מצאנו חדר עם הקוד הזה', 404); }
    const { room } = entry;
    if (req.method === 'GET' && parts.length === 2) return json(res, 200, { names: room.settings.names, taken: room.settings.names === 'list' ? [...room.players.values()].filter(p => p.status !== 'out').map(p => p.name) : [] });
    if (req.method === 'GET' && parts[2] === 'img') {
      const m = /^data:(image\/\w+);base64,(.+)$/.exec(room.image(Number(parts[3])) || ''); if (!m) throw refuse('not_found', 'לא נמצא', 404);
      res.writeHead(200, { 'content-type': m[1], 'cache-control': 'private, max-age=600' }); return res.end(Buffer.from(m[2], 'base64'));
    }
    /* חזרה למשחק פתוח ממכשיר אחר, למשל שלט בטלפון */
    if (req.method === 'POST' && parts[2] === 'host') { checkHost(req, ip, (await body(req)).password); return json(res, 200, { pin: parts[1], token: entry.hostToken, join: entry.join }); }
    if (req.method === 'POST' && parts[2] === 'join') {
      const p = room.join(await body(req)), t = token(); entry.tokens.set(t, p.id);
      return json(res, 201, { token: t });
    }
    const who = t => { if (t && same(t, entry.hostToken)) return { role: 'host' }; const pid = entry.tokens.get(t); if (pid) return { role: 'player', pid }; slow(); miss(ip); throw refuse('bad_token', 'החיבור פג. הצטרפו מחדש', 401); };
    if (req.method === 'GET' && parts[2] === 'events') {
      const s = { ...who(url.searchParams.get('t')), res, entry }; res.on('error', () => entry.streams.delete(s)); if (s.role === 'host' && url.searchParams.get('remote') === '1') s.remote = true;
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      res.write('retry: 1000\n\n'); entry.streams.add(s); send(s, room);
      if (s.pid) room.setConnected(s.pid, true);
      req.on('close', () => { entry.streams.delete(s); if (s.pid && ![...entry.streams].some(x => x.pid === s.pid)) room.setConnected(s.pid, false); });
      return;
    }
    if (req.method === 'POST' && parts[2] === 'act') {
      const b = await body(req), w = who(b.token);
      if (w.role === 'host') { if (b.action === 'close') closeRoom(parts[1]); else room.host(b.action, b.data || {}); }
      else if (b.action === 'answer') room.answer(w.pid, b.data);
      else if (b.action === 'leave') room.leave(w.pid);
      else if (b.action === 'emote') room.emote(w.pid, b.data);
      else if (b.action === 'lie') room.write(w.pid, b.data);
      else if (b.action === 'sure') room.setSure(w.pid, b.data);
      else if (b.action === 'chest') room.pickChest(w.pid, b.data);
      else throw refuse('forbidden', 'רק המארח יכול לעשות את זה', 403);
      return json(res, 200, { ok: true });
    }
    throw refuse('not_found', 'לא נמצא', 404);
  }

  const server = http.createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer'); res.setHeader('x-frame-options', 'DENY');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    /* האפליקציות לטלפון פונות מכתובת פנימית קבועה. אין עוגיות, ולכל פעולה נדרש אסימון או סיסמה */
    if (APP_ORIGINS.has(req.headers.origin)) { res.setHeader('access-control-allow-origin', req.headers.origin); res.setHeader('vary', 'origin'); }
    try {
      let url; try { url = new URL(req.url, 'http://x'); } catch { throw refuse('bad_url', 'כתובת לא תקינה', 400); }
      if (url.pathname === '/healthz') return json(res, 200, { ok: true, rooms: rooms.size, version: VERSION });
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (!['GET', 'HEAD'].includes(req.method) || !FILES.has(name)) throw refuse('not_found', 'לא נמצא', 404);
      res.writeHead(200, { 'content-type': MIME[path.extname(name)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(path.join(PUB, name)).pipe(res);
    } catch (e) {
      if (!(e instanceof GameError)) console.error(e);
      if (!res.headersSent) json(res, e.status || (e instanceof GameError ? 400 : 500), { code: e.code || 'error', error: e instanceof GameError ? e.message : 'משהו השתבש בשרת' });
      else res.end();
    }
  });
  server.on('close', () => { clearInterval(sweeper); for (const pin of [...rooms.keys()]) closeRoom(pin); });
  server.rooms = rooms;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000, own = process.env.HOST_PASSWORD, password = own || String(crypto.randomInt(100000, 1000000));
  const key = process.env.ANTHROPIC_API_KEY, ai = key ? createAI({ key, model: process.env.AI_MODEL || undefined }) : null;
  const dir = process.env.DATA_DIR || path.join(__dirname, 'data'), library = new Library(dir);
  const bank = new Bank({ dir, ai, dailyLimit: Number(process.env.AI_DAILY_LIMIT) || 100 });
  const every = Number(process.env.AI_REFILL_HOURS) || 0;
  if (ai && every > 0) { const go = () => { try { bank.refill(); } catch (e) { console.error(e.message); } }; setTimeout(go, 10e3); setInterval(go, every * HOUR); }
  createServer({ bank, library, password, practice: process.env.PRACTICE !== '0', publicUrl: (process.env.PUBLIC_URL || '').replace(/\/$/, ''), trustProxy: process.env.TRUST_PROXY === '1' }).listen(port, () => {
    console.log(`\nמי יודע? פועל\n  מארח:     http://localhost:${port}/#host\n  משתתפים:  ${process.env.PUBLIC_URL || `http://${lanAddress()}:${port}`}\n  סיסמת מארח: ${own ? '(מ-HOST_PASSWORD)' : password}\n  מאגר: ${bank.live.length} שאלות, AI ${ai ? 'פועל (' + ai.model + ')' + (every ? `, מילוי כל ${every} שעות` : '') : 'כבוי (חסר ANTHROPIC_API_KEY)'}\n`);
  });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
}
module.exports = { createServer };
