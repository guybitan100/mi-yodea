/* אלפי פעולות אקראיות על כל מצבי המשחק, כולל קלט משובש. בודקים כללים שאסור שיישברו אף פעם */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { Room, GameError, MODES } = require('../public/engine.js');
const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/all-types.json'))), PIC = 'data:image/png;base64,iVBORw0KGgo=', quiz = { title: base.title, questions: [...base.questions, { type: 'open', text: 'מה מצחיק?', options: [] }, { type: 'pin', text: 'איפה?', options: [], image: PIC, correct: { x: .5, y: .45 }, r: .1, ratio: .6 }].map((q, i) => ({ ...q, explain: 'סוד-' + i })) };
const JUNK = [null, undefined, '', 'א', '<b>x</b>', '😀', -1, 0, 1, 3, 99, 1e300, NaN, Infinity, 2.5, [], [0], [0, 2], [2, 0], [0, 0], [0, 1, 2, 3], [3, 1, 0, 2], ['0'], {}, { length: 2 }, '366', 366, 360, 'כנרת', 'ים כנרת', '__proto__', true, { x: .5, y: .5 }, { x: 0, y: 1 }, { x: NaN, y: 2 }, 'שקר יפה', 'עוד אחד'];
function game(mode, seed) {
  let n = seed, t = 1e6, job = null; const rand = () => (n = (n * 16807) % 2147483647) / 2147483647, pick = l => l[Math.floor(rand() * l.length)];
  const hooks = { now: () => t, rand, schedule: (fn, ms) => { const me = job = { fn, at: t + ms }; return () => { if (job === me) job = null; }; } };
  let room = new Room({ quiz, pin: '1', mode, approve: rand() < .3, teams: pick([0, 2, 3]), shuffle: rand() < .5, board: rand() < .5, pace: pick(['calm', 'fast', 'open']), names: 'list', ...hooks });
  const safe = f => { try { f(); } catch (e) { assert.ok(e instanceof GameError, `קריסה: ${e.stack}`); } };
  const check = () => {
    const ids = [...room.players.keys()], open = ['ready', 'write', 'active'].includes(room.phase), secret = open && room.q.explain;
    for (const v of [room.view('host'), room.view('remote'), ...ids.map(i => room.view('player', i))]) {
      const s = JSON.stringify(v); assert.ok(!s.includes('NaN') && !/"(score|place|gain|lost|got)":(null|-)/.test(s), 'מספר לא תקין: ' + s);
      if (v.phase === 'out') continue; if (open && !v.remote) { assert.ok(!('correct' in v.q) && !('spot' in v.q) && !('by' in v.q) && !('solution' in v.q) && !('key' in v), 'התשובה דלפה'); assert.ok(!s.includes(secret), 'ההסבר דלף'); }
      if (v.me?.chest && v.me.chest.pick === null) assert.ok(!('box' in v.me.chest), 'תוכן התיבה דלף');
    }
    for (const p of room.players.values()) { assert.ok(p.score >= 0 && Number.isInteger(p.score), 'ניקוד: ' + p.score); assert.ok(p.lives >= 0 && p.lives <= 3); assert.ok(p.streak >= 0); }
    if (room.phase === 'ended') assert.equal(room.view('host').results.length, room.active().length);
  };
  for (let i = 0; i < 220; i++) {
    const id = pick([...room.players.keys(), 'nobody']), r = rand();
    safe(() => {
      if (r < .1) room.join({ fruit: pick([0, 1, 2, 9, 'x']), trait: pick([0, 1, 2, 3, 50]) });
      else if (r < .45) room.answer(id, pick(JUNK)); else if (r < .48 || room.phase === 'write' && r < .6) room.write(id, pick(JUNK)); else if (r < .52) room.setSure(id, pick(JUNK)); else if (r < .59) room.pickChest(id, pick(JUNK)); else if (r < .62) room.emote(id, pick(JUNK));
      else if (r < .65) room.setConnected(id, rand() < .5); else if (r < .665) room.leave(id);
      else if (r < .7) room.host(pick(['approveAll', 'drop', 'pause', 'pause', 'more', 'lock', 'team', 'accept', 'kick', 'approve', 'nonsense']), { id, i: pick(JUNK), text: pick(JUNK), on: rand() < .3 });
      else if (r < .84) room.host('next', rand() < .5 ? {} : { from: room.phase + room.index }); else if (r < .845) room.host('end'); else if (r < .87) room.host('again');
      else if (r < .885) room = Room.load(JSON.parse(JSON.stringify(room.dump())), hooks);
      else { t += rand() * 9000; if (job && job.at <= t) { const j = job; job = null; j.fn(); } }
    });
    check();
  }
}
for (const mode of MODES) test(`2,500 מהלכים אקראיים בערך ב-${mode}`, () => { for (let s = 1; s <= 12; s++) game(mode, s * 7919); });
