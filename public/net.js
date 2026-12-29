/* משחק בלי שרת: הדפדפן של המארח מריץ את המשחק, והטלפונים מתחברים אליו ישירות ב-WebRTC מוצפן.
   שרת ההיכרות (PeerJS) רואה רק מספר חדר וכתובות רשת. שאלות, כינויים ותשובות לא עוברים דרכו. */
const Net = (() => {
  const HOST = window.MI_BROKER || 'wss://0.peerjs.com/peerjs', PREFIX = 'mi-yodea-2-', PART = 15000, MAX_IN = 60000;
  /* STUN מוצא את הכתובת של כל מכשיר. אין שרת ממסר, ולכן ברשת שחוסמת חיבור ישיר צריך רשת אחרת */
  const ICE = window.MI_ICE || { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
  const code = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => 'abcdefghijklmnopqrstuvwxyz234567'[x % 32]).join('');

  /* שירות ההיכרות מעביר רק הודעות במבנה המדויק של ספריית PeerJS, ומנתק מי ששולח מבנה אחר */
  const wrap = (type, d, id) => type === 'CANDIDATE' ? { candidate: d, type: 'data', connectionId: id } : { sdp: { type: d.type, sdp: d.sdp }, type: 'data', connectionId: id, browser: 'chrome', ...(type === 'OFFER' && { label: id, reliable: true, serialization: 'json' }) };

  /* קו להיכרות, שמתחבר מחדש לבד */
  function line(id, token, on) {
    let ws, beat, over = false, tries = 0, wait, slow, up = false; const queue = [];
    const open = () => {
      ws = new WebSocket(`${HOST}?key=peerjs&id=${id}&token=${token}&version=1.5.5`); const mine = ws;
      clearTimeout(slow); slow = setTimeout(() => !up && ws === mine && ws.close(), 8000); // שירות שלא עונה לא תוקע את המסך: סוגרים, מנסים שוב, ואחרי שלושה ניסיונות מודיעים
      ws.onmessage = e => {
        if (ws !== mine) return; let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.type === 'OPEN') { tries = 0; up = true; clearTimeout(slow); clearInterval(beat); beat = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); while (queue.length) ws.send(queue.shift()); on.open?.(); }
        else if (m.type === 'ID-TAKEN') { close(); on.taken?.(); } else on.msg(m);
      };
      ws.onclose = () => { if (ws !== mine) return; up = false; // חיבור ישן שנסגר באיחור לא נוגע בחדש
        clearTimeout(slow); clearInterval(beat); if (over) return; on.down?.(++tries); if (!over) wait = setTimeout(open, Math.min(15000, 800 * 2 ** Math.min(tries, 5))); };
    };
    /* טלפון שחזר מנעילת מסך לא מחכה לתור */
    const wake = () => { if (document.visibilityState === 'visible' && !over && ws.readyState > 1) { clearTimeout(wait); open(); } }; document.addEventListener('visibilitychange', wake);
    const close = () => { over = true; document.removeEventListener('visibilitychange', wake); clearTimeout(wait); clearTimeout(slow); clearInterval(beat); ws.close(); };
    open();
    return { send(type, dst, payload) { const s = JSON.stringify({ type, dst, payload }); ws.readyState === 1 ? ws.send(s) : queue.push(s); }, close, up: () => up };
  }
  /* הודעות JSON על ערוץ מסודר. הודעה ארוכה, כמו תמונה, נשלחת בחלקים */
  function pipe(ch, onMsg, limit) {
    let buf = '';
    ch.onmessage = e => { if (typeof e.data !== 'string') return; buf += e.data.slice(1); if (limit && buf.length > limit) { buf = ''; return ch.close(); } if (e.data[0] === '0') { const s = buf; buf = ''; let m; try { m = JSON.parse(s); } catch { return; } if (m && typeof m === 'object') onMsg(m); } };
    /* אצל המארח הודעה ראשונה יכולה להגיע רגע לפני שהערוץ מוכן לשליחה. התשובה מחכה ולא נזרקת */
    const later = []; ch.addEventListener('open', () => { for (const m of later.splice(0)) send(m); });
    const send = m => { if (ch.readyState === 'connecting') return later.push(m); if (ch.readyState !== 'open') return; const s = JSON.stringify(m); try { for (let i = 0; i < s.length; i += PART) ch.send((i + PART < s.length ? '1' : '0') + s.slice(i, i + PART)); } catch { } };
    return send;
  }
  /* מועמדי רשת שהגיעו לפני התיאור מחכים בתור */
  function peer(send) {
    const pc = new RTCPeerConnection(ICE), early = []; let ready = false;
    pc.onicecandidate = e => e.candidate && send('CANDIDATE', e.candidate.toJSON());
    return { pc, async remote(d) { await pc.setRemoteDescription(d); ready = true; for (const c of early.splice(0)) pc.addIceCandidate(c).catch(() => {}); }, ice(c) { ready ? pc.addIceCandidate(c).catch(() => {}) : early.length < 60 && early.push(c); } };
  }

  /* on: peer(link) לכל מכשיר חדש. ל-link יש send, close, ומאפיינים onMsg ו-onClose */
  function host(pin, token, on) {
    const peers = new Map();
    return new Promise((done, fail) => {
      let settled = false; const drop = src => { const x = peers.get(src); if (!x) return; peers.delete(src); clearTimeout(x.t); x.pc.close(); x.link?.onClose?.(); };
      on.stop = () => { if (settled) return; settled = true; l.close(); fail(new Error('בוטל')); };
      const l = line(PREFIX + pin, token, {
        open() { if (!settled) { settled = true; done({ up: l.up, close() { l.close(); for (const s of [...peers.keys()]) drop(s); } }); } },
        taken() { settled ? on.lost?.() : fail(Object.assign(new Error('taken'), { taken: true })); },
        down(n) { if (!settled && n > 2) { settled = true; l.close(); fail(new Error('אין חיבור לשירות ההיכרות. בדקו את האינטרנט ונסו שוב')); } },
        async msg(m) {
          const { type, src, payload } = m; if (typeof src !== 'string' || !payload) return; const id = String(payload.connectionId);
          if (type === 'OFFER') {
            drop(src); if (peers.size >= 80) return;
            const x = peer((t, d) => l.send(t, src, wrap(t, d, id))); peers.set(src, x); x.t = setTimeout(() => drop(src), 30000);
            x.pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(x.pc.connectionState) && peers.get(src) === x) drop(src); };
            x.pc.ondatachannel = e => { const ch = e.channel; if (x.link) return ch.close(); x.link = { close: () => drop(src) }; x.link.send = pipe(ch, m => x.link.onMsg?.(m), MAX_IN); clearTimeout(x.t); on.peer(x.link); x.link.send({ hi: 1 }); ch.onclose = () => peers.get(src) === x && drop(src); };
            try { await x.remote(payload.sdp); await x.pc.setLocalDescription(await x.pc.createAnswer()); l.send('ANSWER', src, wrap('ANSWER', x.pc.localDescription, id)); } catch { drop(src); }
          } else if (type === 'CANDIDATE') peers.get(src)?.ice(payload.candidate);
        }
      });
    });
  }
  /* לחיצת היד של WebRTC נתקעת לפעמים בלי שגיאה. לכן כל ניסיון קצר, והוא נחשב רק כשהמארח אישר שהערוץ חי */
  async function join(pin) { for (let i = 1; ; i++) try { return await once(pin, [0, 4000, 7000, 9000][i]); } catch (e) { if (!e.retry || i === 3) throw e; } }
  /* נכשל עם none=true כשאין משחק בקוד הזה */
  function once(pin, ms) {
    return new Promise((done, fail) => {
      let ok = false, dead = false; const dst = PREFIX + pin, me = PREFIX + 'p-' + code(16), cid = 'dc_' + code(11);
      const end = (msg, none, retry) => { if (dead) return; dead = true; clearTimeout(t); l.close(); x.pc.close(); ok ? link.onClose?.() : fail(Object.assign(new Error(msg), { none, retry })); };
      const t = setTimeout(() => end('לא הצלחנו להתחבר לטלפון או למחשב של המארח. נסו להיות באותה רשת Wi-Fi', false, true), ms), link = { close: () => { link.onClose = null; end(); } };
      const l = line(me, code(12), {
        async open() { if (ok || x.pc.localDescription) return; try { await x.pc.setLocalDescription(await x.pc.createOffer()); l.send('OFFER', dst, wrap('OFFER', x.pc.localDescription, cid)); offered = true; for (const f of held.splice(0)) f(); } catch { end('החיבור נכשל'); } },
        down(n) { if (!ok && n > 2) end('אין חיבור לאינטרנט'); },
        async msg(m) { if (m.type === 'EXPIRE') return ok || end('לא מצאנו משחק עם הקוד הזה', true); if (m.src !== dst || !m.payload) return; if (m.type === 'ANSWER') x.remote(m.payload.sdp).catch(() => end('החיבור נכשל')); else if (m.type === 'CANDIDATE') x.ice(m.payload.candidate); }
      });
      /* המארח מתעלם מנתיבים שמגיעים לפני ההצעה, ולכן הם מחכים לה */
      let offered = false; const held = [], x = peer((type, d) => { const f = () => l.send(type, dst, wrap(type, d, cid)); offered ? f() : held.push(f); }), ch = x.pc.createDataChannel('game');
      link.send = pipe(ch, m => { if (!m.hi) return link.onMsg?.(m); if (ok) return; ok = true; clearTimeout(t); done(link); setTimeout(() => l.close(), 8000); });
      ch.onclose = () => end('החיבור נסגר', false, true);
      x.pc.onconnectionstatechange = () => { if (x.pc.connectionState === 'failed') end('לא הצלחנו להתחבר למארח. נסו להיות באותה רשת Wi-Fi', false, true); };
    });
  }
  return { host, join, code };
})();
