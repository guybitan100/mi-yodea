const r = () => Math.random().toString(36).slice(2, 12), wait = ms => new Promise(f => setTimeout(f, ms)), t0 = Date.now(), log = (...a) => console.log('PROBE', ((Date.now() - t0) / 1000).toFixed(1), ...a);
const sdp = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n';
async function peerjs(name, ids, payload, q = '&version=1.5.5') {
  const open = (id, who) => new Promise(f => { const w = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${id}&token=${r()}${q}`); w.onmessage = e => { log(name, who, '<', String(e.data).slice(0, 160)); if (/OPEN/.test(e.data)) f(w); }; w.onclose = e => log(name, who, 'close', e.code, e.reason); setTimeout(() => f(w), 6000); });
  const a = await open(ids[0], 'host'), b = await open(ids[1], 'guest'); await wait(300); b.send(JSON.stringify({ type: 'OFFER', dst: ids[0], payload })); await wait(300); b.send(JSON.stringify({ type: 'CANDIDATE', dst: ids[0], payload })); await wait(8000); a.close(); b.close(); await wait(300);
}
async function nostr(url) {
  const kind = 20000 + Math.floor(Math.random() * 9999); // רק בודקים שהשרת עונה להרשמה
  await new Promise(f => { const w = new WebSocket(url); w.onopen = () => w.send(JSON.stringify(['REQ', 'x', { kinds: [kind], limit: 1 }])); w.onmessage = e => { log('nostr', url, e.data.slice(0, 80)); w.close(); f(); }; w.onerror = () => { log('nostr', url, 'error'); f(); }; setTimeout(f, 6000); });
}
/* MQTT 3.1.1 מינימלי */
async function mqtt(url) {
  const s = x => { const b = Buffer.from(x); return Buffer.concat([Buffer.from([b.length >> 8, b.length & 255]), b]); }, pkt = (h, body) => { const l = []; let n = body.length; do { let d = n % 128; n = n >> 7; if (n) d |= 128; l.push(d); } while (n); return Buffer.concat([Buffer.from([h, ...l]), body]); };
  const topic = 'mi-yodea/' + r(), t = Date.now(), con = () => new Promise(f => { const w = new WebSocket(url, 'mqtt'); w.binaryType = 'arraybuffer'; w.onopen = () => w.send(pkt(0x10, Buffer.concat([s('MQTT'), Buffer.from([4, 2, 0, 60]), s('my' + r())]))); w.onmessage = e => { const b = Buffer.from(e.data); if (b[0] === 0x20) f(w); else if (b[0] >> 4 === 3) log('mqtt', url, 'קיבל', b.length, 'בתים אחרי', Date.now() - t, 'ms'); }; w.onerror = () => { log('mqtt', url, 'error'); f(null); }; setTimeout(() => f(null), 7000); });
  const a = await con(), b = await con(); if (!a || !b) return log('mqtt', url, 'אין חיבור'); a.send(pkt(0x82, Buffer.concat([Buffer.from([0, 1]), s(topic), Buffer.from([0])]))); await wait(800); b.send(pkt(0x30, Buffer.concat([s(topic), Buffer.from('x'.repeat(4000))]))); await wait(2000); a.close(); b.close();
}
(async () => {
  const p = 'mi-yodea-2-';
  await Promise.all([
    peerjs('שלנו', [p + '111' + r(), p + 'p-' + r()], { d: { type: 'offer', sdp } }),
    peerjs('רשמי', [r() + r(), r() + r()], { sdp: { type: 'offer', sdp }, type: 'data', connectionId: 'dc_' + r(), browser: 'chrome', label: 'dc_x', reliable: true, serialization: 'json' }),
    peerjs('רשמי+מזהה שלנו', [p + '222' + r(), p + 'p-' + r()], { sdp: { type: 'offer', sdp }, type: 'data', connectionId: 'dc_' + r(), browser: 'chrome', label: 'dc_x', reliable: true, serialization: 'json' }),
    ...['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'].map(mqtt),
    ...['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'].map(nostr)]);
  process.exit();
})();
