const test = require('node:test'), assert = require('node:assert/strict'), Track = require('../public/track.js');
test('מדידה: זיהוי מכשיר ודפדפן בלי לשמור את המחרוזת המלאה', () => {
  const a = (ua, t = 0) => Object.values(Track.agent(ua, t)).join(' ');
  assert.equal(a('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605 Version/19 Mobile/15E Safari/604'), 'ios safari phone');
  assert.equal(a('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605 Version/19 Safari/605', 5), 'ios safari tablet');
  assert.equal(a('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537 Chrome/140 Safari/537'), 'macos chrome desktop');
  assert.equal(a('Mozilla/5.0 (Linux; Android 16; SM-S938B) AppleWebKit/537 SamsungBrowser/29 Chrome/136 Mobile Safari/537'), 'android samsung phone');
  assert.equal(a('Mozilla/5.0 (Linux; Android 15; SM-X710) AppleWebKit/537 Chrome/140 Safari/537'), 'android chrome tablet');
  assert.equal(a('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537 Chrome/140 Safari/537 Edg/140'), 'windows edge desktop');
});
test('מדידה: מאיפה הגיעו, בלי הכתובת המלאה', () => {
  const U = 'https://www.quizzo.co.il/'; assert.equal(Track.from('https://www.google.com/search?q=secret', U, ''), 'google.com'); assert.equal(Track.from(U, U, ''), ''); assert.equal(Track.from('https://quizzo.co.il/', U, ''), ''); assert.equal(Track.from('', U, ''), ''); assert.equal(Track.from('לא כתובת', U, ''), '');
  assert.equal(Track.from('', U, '#123456'), 'qr'); assert.equal(Track.from('', U, '#' + 'x'.repeat(200)), 'challenge'); assert.equal(Track.from('', U + '?utm_source=what<s>app', ''), 'whatsapp'); assert.equal(Track.from('', U, '', true), 'app');
  Track.none.step('x'); Track.none.begin({}); Track.none.off = true; assert.equal(Track.none.off, false);
});

test('שרת ביתי: המדידה כבויה, והתרגול סגור אלא אם ביקשו', () => {
  const fs = require('node:fs'), path = require('node:path'), app = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8'), server = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
  assert.match(app, /const track = cloud && P2P \? Track\.start\(/); assert.match(server, /practice: process\.env\.PRACTICE === '1'/);
  for (const l of app.split('\n')) if (/tagOf\(|couchTag\(/.test(l) && !/^const (tagOf|couchTag|watch)|safely\(|track\.begin\(\{ place: 'room'/.test(l)) assert.fail('מדידה בלי safely יכולה לעצור משחק: ' + l.slice(0, 120));
});

test('מדידה: שגיאה נחתכת בציטוט הראשון, וזמן ההפסקה במסך אחד לא נספר', async () => {
  const keep = {}, G = { window: {}, screen: {}, navigator: { userAgent: '', language: 'he', maxTouchPoints: 0 }, // ב-Node 20 אין navigator
    document: { referrer: '', visibilityState: 'visible', readyState: 'loading', addEventListener() {} }, location: { href: 'https://x.test/', hash: '' }, addEventListener() {}, setInterval() {} };
  for (const k in G) { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: G[k], configurable: true, writable: true }); }
  try {
    let t = 1e6, last; const box = () => { const m = {}; return { get: (k, d) => m[k] ?? d ?? null, set: (k, v) => { m[k] = v; } }; }, held = { v: null, get() { return this.v; }, set(v) { this.v = v; } };
    const k = Track.start({ post: async p => { last = p; }, store: box(), held, app: false, now: () => t });
    k.error(`Failed at "O'Hara's secret" near 'Dan's quiz'`); k.send(); assert.equal(last.error, 'Failed at ');
    const e = async m => { let q; const x = Track.start({ post: async p => { q = p; }, store: box(), held: { v: null, get() { return this.v; }, set(v) { this.v = v; } }, app: false, now: () => t }); x.error(m); x.send(); return q.error; };
    assert.equal(await e("Can't find variable: foo"), "Can't find variable: foo"); assert.equal(await e("can't read 'Dan's quiz'"), "can't read ");
    k.begin({ place: 'couch' }); t += 60e3; k.drop(); k.send(); assert.equal(last.game.secs, 60);
    t += 600e3; k.resume({ place: 'couch' }); t += 30e3; k.end({ played: 1, players: 2 }); k.send(); assert.equal(last.game.secs, 90);
  } finally { for (const k in keep) keep[k] ? Object.defineProperty(globalThis, k, keep[k]) : delete globalThis[k]; }
});
