const test = require('node:test'), assert = require('node:assert/strict'), Cloud = require('../public/cloud.js');
const U = n => `10000000-0000-0000-0000-00000000000${n}`, J = (status, d) => new Response(d === undefined ? null : JSON.stringify(d), { status });
const ok = (n, user = 'u1') => J(200, { access_token: 'a' + n, refresh_token: 'r' + n, expires_in: 3600, user: { id: user, email: 'x@y.z' } });
/* f מקבל את הבקשה ומחזיר תשובה. log שומר מה נשלח */
function make(f, seat = { v: null }) {
  const log = [], t = { now: 1e6 }; let chain = Promise.resolve();
  const lock = g => { const p = chain.then(g); chain = p.catch(() => {}); return p; };
  const c = Cloud({ url: 'https://db.test', key: 'sb_publishable_x', now: () => t.now, lock, seat: { get: () => seat.v, set: v => { seat.v = v; } }, fetch: async (url, o) => { const r = { path: url.slice(15), method: o.method, auth: o.headers.authorization, key: o.headers.apikey, body: o.body && JSON.parse(o.body) }; log.push(r); return f(r, log); } });
  return { c, log, seat, t };
}
const inside = () => ({ v: { access: 'a1', refresh: 'r1', until: 1e9, id: 'u1', email: 'x@y.z' } });

test('חשבון: כניסה, פתיחה עם ובלי אישור אימייל, והודעות בעברית', async () => {
  const a = make(r => r.path.startsWith('/auth/v1/token') ? r.body.password === 'good' ? ok(1) : J(400, { error_code: 'invalid_credentials', msg: 'Invalid' }) : r.body.email === 'wait@y.z' ? J(200, { id: 'u2', email: 'wait@y.z' }) : ok(2));
  await assert.rejects(a.c.signIn('x@y.z', 'bad'), /לא נכונים/); assert.equal(a.c.me, null); await a.c.signIn('x@y.z', 'good'); assert.deepEqual(a.c.me, { id: 'u1', email: 'x@y.z' });
  assert.ok(a.log.every(r => r.key === 'sb_publishable_x' && r.auth === undefined)); assert.ok(!JSON.stringify(a.seat.v).includes('good')); // הסיסמה לא נשמרת
  assert.equal(await a.c.signUp('n@y.z', '12345678'), true); a.seat.v = null; assert.equal(await a.c.signUp('wait@y.z', '12345678'), false); assert.equal(a.c.me, null);
  await assert.rejects(make(() => { throw new TypeError('x'); }).c.signIn('a', 'b'), e => e.offline && /אין חיבור/.test(e.message));
  await assert.rejects(make(() => J(500)).c.signIn('a', 'b'), /לא זמין/); await assert.rejects(make(() => J(200, {})).c.signIn('a', 'b'), /לא צפויה/);
});
test('חשבון: חידוש התחברות פעם אחת גם כששתי פעולות מגיעות יחד, ושמירה על ההתחברות כשאין רשת', async () => {
  const s = inside(); s.v.until = 0; let down = true;
  const a = make(r => r.path.includes('refresh_token') ? down ? J(503) : ok(2) : r.auth === 'Bearer a2' ? J(200, []) : J(401, {}), s), b = make((r, l) => a.log.push(r) && J(200, []), s);
  await assert.rejects(a.c.list(), /לא זמין/); assert.ok(a.c.me); // תקלה זמנית לא מוציאה מהחשבון
  down = false; await Promise.all([a.c.list(), a.c.list()]); assert.equal(a.log.filter(r => r.path.includes('refresh_token')).length, 2); assert.equal(s.v.refresh, 'r2'); await b.c.list(); assert.equal(a.log.at(-1).auth, 'Bearer a2');
  const e = make(r => r.path.includes('refresh_token') ? J(400, { error_code: 'refresh_token_not_found' }) : J(401, {}), inside());
  await assert.rejects(e.c.list(), x => x.signedOut && /להיכנס שוב/.test(x.message)); assert.equal(e.c.me, null); await assert.rejects(e.c.list(), x => x.signedOut);
});
test('חידונים בחשבון: רק מה שהשתנה יורד שוב, ושמירה של חידון שנמחק יוצרת חדש', async () => {
  const db = new Map([[U(1), { at: '1', d: { title: 'א' } }], [U(2), { at: '1', d: { title: 'ב' } }]]); let n = 2;
  const a = make(r => {
    const id = /id=eq\.([\w-]+)/.exec(r.path)?.[1];
    if (r.method === 'GET') { const only = /id=in\.\(([^)]*)\)/.exec(r.path)?.[1].split(','); return J(200, [...db].filter(([k]) => !only || only.includes(k)).reverse().map(([k, v]) => ({ id: k, updated_at: v.at, ...(only && { data: v.d }) }))); }
    if (r.method === 'PATCH') { if (!db.has(id)) return J(200, []); db.set(id, { at: 'p' + ++n, d: r.body.data }); return J(200, [{ id, updated_at: db.get(id).at }]); }
    if (r.method === 'POST') { const k = U(++n); db.set(k, { at: 'n', d: r.body.data }); return J(201, [{ id: k, updated_at: 'n' }]); }
    db.delete(id); return J(204);
  }, inside());
  assert.deepEqual(await a.c.list(), [{ title: 'ב', id: U(2) }, { title: 'א', id: U(1) }]); let at = a.log.length; await a.c.list(); assert.equal(a.log.length - at, 1); // רק מזהים
  db.set(U(1), { at: '2', d: { title: 'א2' } }); at = a.log.length; assert.equal((await a.c.list())[1].title, 'א2'); assert.ok(a.log.at(-1).path.includes(U(1)) && !a.log.at(-1).path.includes(U(2)));
  assert.equal(await a.c.save({ id: U(1), title: 'א3' }), U(1)); assert.deepEqual(a.log.at(-1).body, { data: { title: 'א3' } }); at = a.log.length; await a.c.list(); assert.equal(a.log.length - at, 1);
  db.delete(U(1)); const id = await a.c.save({ id: U(1), title: 'א4' }); assert.notEqual(id, U(1)); assert.equal((await a.c.list())[0].title, 'א4');
  at = a.log.length; await a.c.save({ id: 'l17-1', title: 'מהדפדפן' }); assert.equal(a.log.length - at, 1); assert.equal(a.log.at(-1).method, 'POST'); // מזהה ישן לא נשלח
  await a.c.drop(U(2)); assert.ok(!(await a.c.list()).some(q => q.id === U(2))); at = a.log.length; await a.c.drop('x)&owner=neq.1'); assert.equal(a.log.length, at);
});
test('חידונים בחשבון: רשימה שנקראת בזמן שמירה לא דורסת אותה, והחלפת חשבון לא מערבבת', async () => {
  let title = 'ישן', hold; const s = inside(), a = make(async r => { if (r.method === 'PATCH') { await new Promise(f => { hold = f; }); title = r.body.data.title; return J(200, [{ id: U(1), updated_at: title }]); } return J(200, r.auth === 'Bearer a1' ? [{ id: U(1), updated_at: title, data: { title } }] : []); }, s);
  const save = a.c.save({ id: U(1), title: 'חדש' }), list = a.c.list(); await new Promise(f => setTimeout(f, 5)); hold(); await save; assert.equal((await list)[0].title, 'חדש');
  s.v = { ...s.v, access: 'a9', id: 'u9' }; assert.deepEqual(await a.c.list(), []);
});
test('מאגר השאלות: כל העמודים, בלי התחברות, ועמוד שנכשל מבטל הכול', async () => {
  const all = Array.from({ length: 2300 }, (_, i) => ({ id: i })), page = r => { const at = +/offset=(\d+)/.exec(r.path)[1]; return J(200, all.slice(at, at + 1000)); };
  const a = make(page, inside()); assert.equal((await a.c.questions()).length, 2300); assert.ok(a.log.every(r => r.auth === undefined));
  await assert.rejects(make(r => r.path.includes('offset=1000') ? J(500) : page(r)).c.questions());
});
test('מדידה: התחברות נשלחת רק לזיהוי מנהל במסד, מבקר נשאר אנונימי', async () => {
  const guest = make(() => J(204)); await guest.c.track({ id: U(1) }); assert.equal(guest.log.at(-1).auth, undefined);
  const signed = make(() => J(204), inside()); await signed.c.track({ id: U(2) }); assert.equal(signed.log.at(-1).auth, 'Bearer a1');
  assert.deepEqual(signed.log.at(-1).body, { p: { id: U(2) } });
});
test('דשבורד: רשימת חשבונות אימייל נשלחת עם טוקן ועמוד נבחר', async () => {
  const a = make(r => r.path === '/rest/v1/rpc/stats_accounts' ? J(200, { total: 1, rows: [{ email: 'user@example.com' }] }) : J(404), inside());
  assert.deepEqual(await a.c.accounts({ p_offset: 25, p_limit: 25 }), { total: 1, rows: [{ email: 'user@example.com' }] });
  assert.deepEqual(a.log.at(-1), { path: '/rest/v1/rpc/stats_accounts', method: 'POST', auth: 'Bearer a1', key: 'sb_publishable_x', body: { p_offset: 25, p_limit: 25 } });
});
test('חשבון: יציאה ומחיקה, וחשבון מלא', async () => {
  const a = make(r => r.path.includes('/quizzes') ? J(400, { code: 'P0001', message: 'quiz_count' }) : J(204), inside()); await assert.rejects(a.c.save({ title: 'x' }), /300/);
  await a.c.remove(); assert.equal(a.log.at(-1).path, '/rest/v1/rpc/delete_account'); assert.equal(a.log.at(-1).auth, 'Bearer a1'); assert.equal(a.c.me, null);
  const b = make(() => { throw new TypeError(); }, inside()); await b.c.signOut(); assert.equal(b.c.me, null); // יוצאים גם בלי רשת
  const c = make(() => J(500), inside()); await assert.rejects(c.c.remove()); assert.ok(c.c.me); // מחיקה שנכשלה לא נראית כאילו הצליחה
});
