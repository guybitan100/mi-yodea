/* מקודד QR קטן: מצב בתים, תיקון שגיאות M, גרסאות 1 עד 10. מחזיר מטריצה של true/false. */
(function (root) {
  const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLK = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const raw = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  const gen = d => { const r = Array(d).fill(0); r[d - 1] = 1; let k = 1; for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = mul(r[j], k); if (j + 1 < d) r[j] ^= r[j + 1]; } k = mul(k, 2); } return r; };
  const rem = (data, g) => { const r = g.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
  function qr(text) {
    const bytes = [...new TextEncoder().encode(text)]; let v = 1, cap;
    for (; ; v++) { if (v > 10) throw new Error('ארוך מדי ל-QR'); cap = Math.floor(raw(v) / 8) - ECC[v - 1] * BLK[v - 1]; if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cap * 8) break; }
    const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    for (let p = 0xec; bits.length < cap * 8; p ^= 0xec ^ 0x11) put(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    const nb = BLK[v - 1], el = ECC[v - 1], all = Math.floor(raw(v) / 8), short = nb - all % nb, sl = Math.floor(all / nb), g = gen(el), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + sl - el + (i < short ? 0 : 1)); k += d.length; blocks.push([d, rem(d, g)]); }
    const cw = []; for (let i = 0; i <= sl - el; i++) for (const b of blocks) if (i < b[0].length) cw.push(b[0][i]); for (let i = 0; i < el; i++) for (const b of blocks) cw.push(b[1][i]);
    const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fn = Array.from({ length: n }, () => Array(n).fill(false));
    const set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!d; fn[y][x] = true; } };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
    const al = []; if (v > 1) { const c = Math.floor(v / 7) + 2, st = Math.ceil((v * 4 + 4) / (c * 2 - 2)) * 2; for (let i = 0, p = n - 7; i < c - 1; i++, p -= st) al.unshift(p); al.unshift(6); }
    al.forEach((x, i) => al.forEach((y, j) => { const e = al.length - 1; if ((i === 0 && j === 0) || (i === 0 && j === e) || (i === e && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    const fmt = k => { let r = k; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((k << 10) | r) ^ 0x5412, t = i => (b >>> i) & 1; for (let i = 0; i <= 5; i++) set(8, i, t(i)); set(8, 7, t(6)); set(8, 8, t(7)); set(7, 8, t(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, t(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, t(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, t(i)); set(8, n - 8, 1); };
    fmt(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const d = (b >>> i) & 1, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, d); set(c, a, d); } }
    let i = 0; for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - k : k; if (!fn[y][x] && i < cw.length * 8) { m[y][x] = !!((cw[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && (x + y) % 2 === 0) m[y][x] = !m[y][x];
    return m;
  }
  qr.svg = text => { const m = qr(text), n = m.length; let d = ''; m.forEach((row, y) => row.forEach((on, x) => { if (on) d += 'M' + x + ' ' + y + 'h1v1h-1z'; })); return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="קוד QR להצטרפות"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#2a1420" d="${d}"/></svg>`; };
  if (typeof module === 'object' && module.exports) module.exports = qr; else root.qr = qr;
})(typeof self !== 'undefined' ? self : this);
