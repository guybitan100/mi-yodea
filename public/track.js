'use strict';
/* מדידת שימוש אנונימית באתר. נשלחים רק: באיזה מסך היו, כמה זמן, סוג המכשיר, מהירויות וסוג המשחק.
   לא נשלחים: שמות, אימייל, שאלות, תשובות, קוד חדר או מזהה של מכשיר. מספר הביקור אקראי ונמחק כשהלשונית נסגרת.
   "חוזרים" מחושבים מכמה דקות עברו מהביקור הקודם, שנשמר רק בדפדפן. הצד של המסד: cloud/stats.sql */
const Track = (() => {
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : [8, 4, 4, 4, 12].map(n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => (x % 16).toString(16)).join('')).join('-');
  const agent = (ua, touch) => { const os = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && touch > 1 ? 'ios' : /Android/.test(ua) ? 'android' : /Windows/.test(ua) ? 'windows' : /CrOS/.test(ua) ? 'chromeos' : /Mac OS X/.test(ua) ? 'macos' : /Linux/.test(ua) ? 'linux' : 'other';
    return { os, browser: /Edg/.test(ua) ? 'edge' : /SamsungBrowser/.test(ua) ? 'samsung' : /OPR\//.test(ua) ? 'opera' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Chrome|CriOS/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other', device: /TV|Tizen|Web0S/.test(ua) ? 'tv' : /iPad|Tablet/.test(ua) || os === 'android' && !/Mobile/.test(ua) || os === 'ios' && /Macintosh/.test(ua) ? 'tablet' : /Mobi|iPhone|Android/.test(ua) ? 'phone' : 'desktop' }; };
  const from = (ref, here, hash) => { const utm = new URL(here).searchParams.get('utm_source'); if (utm) return utm.replace(/[^\w.-]/g, '').slice(0, 60); if (/^#\d{6}/.test(hash)) return 'qr'; if (hash.length > 20) return 'challenge'; try { const h = new URL(ref).hostname.replace(/^(www|m|l|lm)\./, ''), own = new URL(here).hostname.replace(/^(www|m|l|lm)\./, ''); return h === own ? '' : h; } catch { return ''; } };
  /* post שולח למסד. held: אחסון של הלשונית. store: אחסון של הדפדפן */
  const start = ({ post, store, held, now = Date.now }) => {
    const nav = navigator, off = () => store.get('nostat', false) || nav.globalPrivacyControl === true || nav.doNotTrack === '1' || nav.webdriver && !window.MI_TRACK, old = held.get(), fresh = !old || now() - old.last > 30 * 60e3;
    const v = fresh ? { id: uuid(), secs: 0, role: 'visitor', steps: [], step: '', fail: 0, source: from(document.referrer, location.href, location.hash), game: null, live: false } : old;
    if (fresh && !off()) { const p = store.get('seen', 0); if (p) v.gap = Math.max(0, Math.floor((now() - p) / 6e4)); }
    let timer, sent = ''; const who = agent(nav.userAgent, nav.maxTouchPoints);
    const send = (force = false) => {
      clearTimeout(timer); timer = 0; if (off()) return; const { last, live, step, game, ...rest } = v, g = game && { ...game, at: undefined, end: undefined, secs: Math.round((( game.end || now()) - game.at) / 1000) };
      const p = { ...rest, ...who, lang: (nav.language || '').slice(0, 2), last: step, ...(g && { game: g }) }, s = JSON.stringify(p); if (s === sent && !force) return; sent = s; store.set('seen', now()); post(p).catch(() => { sent = ''; });
    };
    const save = () => { v.last = now(); held.set(v); }, soon = (ms = 1500) => { save(); if (!timer) timer = setTimeout(send, ms); };
    const add = s => { if (!v.steps.includes(s) && v.steps.length < 40) v.steps.push(s); };
    const api = {
      /* הדפדפן עצמו ביקש לא לעקוב */
      get blocked() { return nav.globalPrivacyControl === true || nav.doNotTrack === '1'; }, get off() { return !!store.get('nostat', false); }, set off(x) { store.set('nostat', x ? true : null); if (x) { clearTimeout(timer); timer = 0; store.set('seen', null); } },
      step(s) { if (v.step === s) return; v.step = s; add(s); soon(); }, mark(s) { add(s); soon(); }, role(r) { if (v.role !== 'host') v.role = r; soon(); },
      room(ms) { v.room = Math.round(ms); v.role = 'host'; add('open'); soon(); }, join(ms) { v.join = Math.round(ms); v.role = v.role === 'host' ? 'host' : 'player'; soon(); }, fail() { v.fail++; soon(); },
      /* חותכים בציטוט הראשון, כי ציטוט יכול להכיל מה שהקלידו, גם עם גרש באמצע. הגרש של can't נשאר */
      error(m) { if (!v.error && m) { v.error = String(m).replace(/["`][\s\S]*$/, '').replace(/(^|[^a-z])'[\s\S]*$/i, '$1').replace(/[^\x20-\x7e]/g, '').slice(0, 100); soon(); } },
      begin(g) { if (v.game) send(); v.game = { ...g, id: uuid(), at: now(), played: 0, players: 0 }; v.live = true; add('play'); soon(300); },
      update(g) { if (!v.game || !v.live) return; Object.assign(v.game, { played: Math.max(v.game.played, g.played || 0), players: Math.max(v.game.players, g.players || 0) }); save(); },
      end(g) { if (!v.game || !v.live) return; api.update(g); Object.assign(v.game, { done: true, end: now(), ...(g.pct != null && { pct: Math.round(g.pct) }) }); v.live = false; add('done'); soon(300); },
      /* מסך אחד שיצאו ממנו באמצע וחזרו. אם זה כבר לא אותו משחק, מתחילים רישום חדש */
      resume(g) { if (v.live) return; if (v.game && !v.game.done && v.game.place === g.place) { if (v.game.end) v.game.at += now() - v.game.end; delete v.game.end; v.live = true; } else api.begin(g); },
      drop() { if (v.live) { v.game.end = now(); v.live = false; soon(300); } }, get live() { return v.live; }, send
    };
    let n = 0; setInterval(() => { if (document.visibilityState !== 'visible') return; v.secs += 5; save(); if (++n % 6 === 0) send(); }, 5000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { save(); send(); } }); addEventListener('pagehide', () => { save(); send(); });
    addEventListener('storage', e => { if (e.key === 'mi:cloud') send(true); });
    addEventListener('error', e => api.error(e.message)); addEventListener('unhandledrejection', e => { if (!/[א-ת]/.test(e.reason?.message || '')) api.error(e.reason?.message); });
    const loaded = () => { const t = performance.getEntriesByType?.('navigation')[0]; if (fresh && t?.domContentLoadedEventEnd > 0) v.load = Math.round(t.domContentLoadedEventEnd); soon(1000); }; document.readyState === 'complete' ? loaded() : addEventListener('load', () => setTimeout(loaded));
    return api;
  };
  const none = new Proxy({}, { get: (_, k) => k === 'off' || k === 'live' ? false : () => {}, set: () => true });
  return { start, none, agent, from };
})();
if (typeof module !== 'undefined') module.exports = Track;
