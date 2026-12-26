/* שרת היכרות מקומי לבדיקות, באותו פרוטוקול כמו PeerJS. שימוש: node broker.js <פורט> <index.html> */
const http = require('http'), crypto = require('crypto'), fs = require('fs'), [, , port, page] = process.argv, all = new Map();
const s = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(page)); });
s.on('upgrade', (q, sock) => {
  const u = new URL(q.url, 'http://x'), id = u.searchParams.get('id'), token = u.searchParams.get('token');
  sock.write('HTTP/1.1 101 x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  const send = o => { const b = Buffer.from(JSON.stringify(o)), h = b.length < 126 ? Buffer.from([129, b.length]) : Buffer.from([129, 126, b.length >> 8, b.length & 255]); sock.write(Buffer.concat([h, b])); };
  if (all.has(id) && all.get(id).token !== token) { send({ type: 'ID-TAKEN' }); return sock.end(); }
  const me = { token, send }; all.set(id, me); send({ type: 'OPEN' }); let buf = Buffer.alloc(0);
  sock.on('data', d => { buf = Buffer.concat([buf, d]); for (;;) { if (buf.length < 6) return; let n = buf[1] & 127, o = 2; if (n === 126) { n = buf.readUInt16BE(2); o = 4; } if (buf.length < o + 4 + n) return; const k = buf.subarray(o, o + 4), b = Buffer.from(buf.subarray(o + 4, o + 4 + n)).map((x, i) => x ^ k[i % 4]), op = buf[0] & 15; buf = buf.subarray(o + 4 + n); if (op === 8) return sock.end(); const m = JSON.parse(b); if (!m.dst) continue; const y = m.payload; if (!y || y.type !== 'data' || !y.connectionId || !(m.type === 'CANDIDATE' ? y.candidate?.candidate != null : y.sdp?.sdp && y.sdp.type === m.type.toLowerCase())) return sock.end(Buffer.from([136, 2, 3, 232])); // קפדן כמו השירות האמיתי
    const to = all.get(m.dst); to ? to.send({ ...m, src: id }) : setTimeout(() => send({ type: 'EXPIRE', src: m.dst, dst: id }), 300); } });
  const bye = () => { if (all.get(id) === me) all.delete(id); }; sock.on('close', bye); sock.on('error', bye);
}).listen(+port);
