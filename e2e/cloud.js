'use strict';
/* Supabase מדומה לבדיקות, וגם מגיש את הדף. node cloud.js <פורט> <דף>. אותם נתיבים ואותן תשובות, בלי Postgres. ההרשאות האמיתיות נבדקות ב-cloud/test.sql */
const http = require('http'), fs = require('fs'), { randomUUID } = require('crypto');
const users = new Map(), tokens = new Map(), refresh = new Map(), rows = new Map(); let down = false, refuse = '', slow = 0, n = 0; const log = [], seen = []; let admin = '';
const seat = u => { const a = 'a' + ++n, r = 'r' + n; tokens.set(a, u.id); refresh.set(r, u.id); return { access_token: a, refresh_token: r, expires_in: 3600, user: { id: u.id, email: u.email } }; };
http.createServer((q, s) => {
  let b = ''; q.on('data', d => { b += d; }); q.on('end', () => {
    const u = new URL(q.url, 'http://x'), p = u.pathname, body = b ? JSON.parse(b) : {}, late = slow && p.startsWith('/rest/v1/quizzes') && q.method !== 'GET' ? slow : 0, out = (c, d) => late ? setTimeout(() => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(d === undefined ? '' : JSON.stringify(d)); }, late) : (s.writeHead(c, { 'content-type': 'application/json' }), s.end(d === undefined ? '' : JSON.stringify(d)));
    if (p === '/') { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return s.end(fs.readFileSync(process.argv[3])); }
    if (p === '/admin.html') { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return s.end(fs.readFileSync(process.argv[4])); }
    if (p === '/seen') { if (body.admin) admin = body.admin; return out(200, seen); }
    if (p === '/test') { if (body.down !== undefined) down = body.down; if (body.refuse !== undefined) refuse = body.refuse; if (body.slow !== undefined) slow = body.slow; if (body.expire) tokens.clear(); if (body.kill) { tokens.clear(); refresh.clear(); } return out(200, { users: [...users.keys()], rows: [...rows.values()].map(r => ({ owner: r.owner, title: r.data.title })), log }); }
    if (!p.startsWith('/auth/') && !p.startsWith('/rest/')) return out(404, {});
    log.push(`${q.method} ${p}`); if (down) return out(503, {}); if (q.headers.apikey !== 'sb_publishable_test') return out(401, {});
    if (p === '/auth/v1/signup') { if (users.has(body.email)) return out(422, { error_code: 'user_already_exists' }); const at = new Date().toISOString(), x = { id: randomUUID(), email: body.email, password: body.password, created_at: at, last_sign_in_at: at }; users.set(x.email, x); return out(200, seat(x)); }
    if (p === '/auth/v1/token') { if (u.searchParams.get('grant_type') === 'password') { const x = users.get(body.email); if (x?.password === body.password) { x.last_sign_in_at = new Date().toISOString(); return out(200, seat(x)); } return out(400, { error_code: 'invalid_credentials' }); } const id = refresh.get(body.refresh_token), x = [...users.values()].find(v => v.id === id); refresh.delete(body.refresh_token); return x ? out(200, seat(x)) : out(400, { error_code: 'refresh_token_not_found' }); }
    if (p === '/rest/v1/questions') { if (q.method !== 'GET') return out(401, {}); const at = +u.searchParams.get('offset'), one = (id, more) => ({ id, subject: 'math', grade: 1, topic: '', text: 'שאלה מהמסד ' + id, options: ['1', '2', '3'], correct: 0, explain: '', source: '', seconds: 20, tf: '', typed: null, ...more }); return out(200, [one('1'), one('2'), one('3', { text: 'פגומה', correct: 9 }), one('4', { text: 'פגומה', subject: 'x' }), one('old-odd', { subject: 'odd', grade: 2, text: 'איזה מספר שונה לפי זוגיות?' })].slice(at, at + 3)); }
    if (p === '/rest/v1/rpc/track') { const who = tokens.get((q.headers.authorization || '').slice(7)); if (q.headers.authorization && !who) return out(401, {}); if ([...users.values()].some(x => x.id === who && x.email === admin)) { for (let i = seen.length - 1; i >= 0; i--) if (seen[i].id === body.p.id) seen.splice(i, 1); return out(204); } seen.push({ ...body.p, signed: !!who }); return out(204); }
    const me = tokens.get((q.headers.authorization || '').slice(7)); if (!me) return out(401, { code: 'PGRST301', message: 'JWT expired' });
    if (p === '/auth/v1/logout') { tokens.delete(q.headers.authorization.slice(7)); return out(204); }
    if (p === '/rest/v1/rpc/delete_account') { for (const [k, x] of users) if (x.id === me) users.delete(k); for (const [k, r] of rows) if (r.owner === me) rows.delete(k); return out(204); }
    if (p === '/rest/v1/rpc/stats') { const x = [...users.values()].find(x => x.id === me); if (!x || x.email !== admin) return out(403, { code: '42501', message: 'not_admin' }); globalThis.window ??= {}; require('../cloud/admin-demo.js'); const d = window.MI_STATS({ days: body.days, device: body.in_device }); return out(200, { ...d, by: { ...d.by, source: [['<img src=x onerror=alert(1)>', 9]] }, now: 3 }); }
    if (p === '/rest/v1/rpc/stats_accounts') { const x = [...users.values()].find(x => x.id === me); if (!x || x.email !== admin) return out(403, { code: '42501', message: 'not_admin' }); const all = [...users.values()].filter(y => y.email && y.email !== admin).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)); return out(200, { total: all.length, rows: all.slice(Math.max(0, body.p_offset || 0), Math.max(0, body.p_offset || 0) + Math.min(100, body.p_limit || 25)).map(y => ({ email: y.email, created_at: y.created_at, last_sign_in_at: y.last_sign_in_at })) }); }
    if (p !== '/rest/v1/quizzes') return out(404, {});
    const eq = /^eq\.(.+)$/.exec(u.searchParams.get('id') || '')?.[1], only = /^in\.\((.*)\)$/.exec(u.searchParams.get('id') || '')?.[1].split(','), full = (u.searchParams.get('select') || '').includes('data');
    const mine = [...rows.values()].filter(r => r.owner === me && (!eq || r.id === eq) && (!only || only.includes(r.id))), show = r => ({ id: r.id, updated_at: r.updated_at, ...(full && { data: r.data }) });
    if (q.method === 'GET') return out(200, mine.reverse().map(show));
    if (q.method === 'POST') { if (refuse && body.data.title === refuse) return out(400, { code: 'P0001', message: 'quiz_space' }); if (rows.size >= 300) return out(400, { code: 'P0001', message: 'quiz_count' }); const r = { id: randomUUID(), owner: me, data: body.data, updated_at: 't' + ++n }; rows.set(r.id, r); return out(201, [show(r)]); }
    if (q.method === 'PATCH') { mine.forEach(r => { r.data = body.data; r.updated_at = 't' + ++n; }); return out(200, mine.map(show)); }
    if (q.method === 'DELETE') { mine.forEach(r => rows.delete(r.id)); return out(204); }
    out(405, {});
  });
}).listen(+process.argv[2]);
