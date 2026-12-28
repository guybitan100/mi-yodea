'use strict';
/* הופך את העובדות שב-shows.txt לשאלות. מבנה הקובץ מוסבר בראשו. מחזיר [רמה, סדרה, שאלה, נכונה, שגויות, ניסוח לנכון או לא נכון] */
const FULL = 100; // עד כאן משלימים בשאלות הפוכות: "מה נכון על...?"
function shows(text, pickN) {
  const all = new Map(); let s;
  for (const line of text.split('\n')) {
    if (!line.trim() || /^#(?!#)/.test(line)) continue; const bad = () => { throw new Error('shows.txt: שורה לא תקינה: ' + line); };
    let m;
    if ((m = line.match(/^## (.+)$/))) { if (!all.has(m[1])) all.set(m[1], { at: `ב"${m[1]}"`, groups: {}, facts: [], plain: [], cast: [] }); s = all.get(m[1]); continue; }
    if ((m = line.match(/^= (.+)$/))) { s.at = m[1]; continue; }
    if ((m = line.match(/^@(\w): (.+)$/))) { s.groups[m[1]] = [...new Set([...(s.groups[m[1]] || []), ...m[2].split(',')])]; continue; }
    if ((m = line.match(/^\*([fm]): (.+)$/))) { s.cast.push(...m[2].split(';').map(x => { const [who, actor, ...more] = x.trim().split('='); if (!actor || more.length) bad(); return { f: m[1] === 'f', who, actor }; })); continue; }
    const f = line.split('|'); if (!(+f[0] >= 1 && +f[0] <= 6)) bad();
    if (f[1] === '?') { if (f.length !== 6 || f[4].split(';').length !== 3 || !f[5].includes('{}')) bad(); s.plain.push([+f[0], f[2], f[3], f[4].split(';'), f[5]]); }
    else { if (f.length < 4 || f.length > 5) bad(); s.facts.push({ grade: +f[0], g: f[1], clue: f[2], who: f[3], also: (f[4] || '').split(',').filter(Boolean) }); }
  }
  const out = [];
  for (const [name, s] of all) {
    const q = s.plain.map(([g, ...x]) => [g, name, ...x]);
    for (const { grade, g, clue, who, also } of s.facts) {
      s.groups[g] ||= []; if (!s.groups[g].includes(who)) s.groups[g].push(who);
      const text = `מי ${s.at} ${clue}?`, no = s.groups[g].filter(x => x !== who && !also.includes(x) && !clue.includes(x));
      q.push([grade, name, text, who, pickN(text, no, 3), `${s.at}: האם {} ${clue}?`]);
    }
    for (const c of s.cast) {
      const text = `${c.f ? 'מי השחקנית שמשחקת' : 'מי השחקן שמשחק'} את ${c.who} ${s.at}?`, no = s.cast.filter(x => x.f === c.f && x.actor !== c.actor).map(x => x.actor);
      q.push([no.length > 7 ? 5 : 6, name, text, c.actor, pickN(text, no, 3), `האם {} ${c.f ? 'משחקת' : 'משחק'} את ${c.who} ${s.at}?`]);
    }
    const used = new Set(); // לכל דמות עד שתי שאלות הפוכות, כל אחת על עובדה אחרת
    for (const ask of ['מה נכון על $?', 'איזה משפט מתאר את $?']) { const back = new Set(); for (const f of s.facts) {
      if (q.length >= FULL) break; if (back.has(f.who) || used.has(f) || f.clue.length > 65) continue; back.add(f.who); used.add(f);
      const text = ask.replace('$', `${f.who} ${s.at}`), no = s.facts.filter(x => x.g === f.g && x.who !== f.who && !x.also.includes(f.who) && !x.clue.includes(f.who) && x.clue.length <= 65), by = new Map(no.map(x => [x.who, x.clue]));
      if (by.size < 3) continue; q.push([Math.min(6, f.grade + 1), name, text, f.clue, pickN(text, [...by.values()], 3), `האם זה נכון על ${f.who} ${s.at}: {}?`]);
    } }
    out.push(...q);
  }
  return out;
}
module.exports = { shows };
