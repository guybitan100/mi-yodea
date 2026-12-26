/* הדמויות: פירות, חיות ורובוט, עם צבע ותוספת לבחירה. ציור מקורי ב-SVG.
   דמות היא מספר אחד: סוג + 100 × צבע + 10000 × תוספת. כך היא עוברת בכל המשחק כמו קודם */
const Sprites = (() => {
  const K = '#2a1420', o = `stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const leaf = (x, y, r = 0) => `<path d="M${x} ${y}c4-14 18-18 28-14-2 12-14 20-28 14z" fill="#6f9a2a" ${o} transform="rotate(${r} ${x} ${y})"/>`;
  const shine = (x, y, a = 9, b = 14) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#fff" opacity=".35" transform="rotate(25 ${x} ${y})"/>`;
  const colors = [null, '#e8443f', '#f28a1e', '#f4d21f', '#5fae4b', '#2fa7c9', '#7a5cd0', '#ef7fb0'];
  /* לכל דמות: הצבע הטבעי, הציור, והמקום של ראש התוספת */
  const head = '<path d="M50 20c25 0 39 16 39 38S73 95 50 95 11 80 11 58s14-38 39-38z" fill="@" ' + o + '/>';
  const body = [
    ['#d3264a', `<path d="M50 24c26 0 38 18 38 36S72 94 50 94 12 80 12 60s12-36 38-36z" fill="@" ${o}/><path d="M38 27l-5-17 11 6 6-10 6 10 11-6-5 17c-8-4-16-4-24 0z" fill="@" ${o}/>${shine(28, 48)}`, 26],
    ['#9a5420', `<path d="M50 14c20 0 28 20 28 42S68 95 50 95 22 78 22 56s8-42 28-42z" fill="@" ${o}/><path d="M36 18c6-10 22-10 28 0-6 7-22 7-28 0z" fill="#d9a24a" ${o}/><path d="M30 78c5 7 9 10 13 11M70 78c-3 6-7 9-10 10" fill="none" stroke="${K}" stroke-width="2.5" opacity=".5"/>${shine(34, 44, 6, 14)}`, 20],
    ['#8aa53a', `${leaf(52, 20, -5)}<path d="M50 18c24 0 36 20 36 40S70 94 50 94 14 78 14 58s12-40 36-40z" fill="@" ${o}/>${shine(30, 44)}`, 21],
    ['#6b45b5', `<path d="M50 20V8" ${o}/>${leaf(50, 14, 10)}<g fill="@" ${o}><circle cx="24" cy="38" r="14"/><circle cx="76" cy="38" r="14"/><circle cx="50" cy="32" r="15"/><circle cx="34" cy="80" r="13"/><circle cx="66" cy="80" r="13"/><circle cx="50" cy="60" r="28"/></g>${shine(36, 48, 5, 8)}`, 21],
    ['#f4d21f', `<path d="M50 6c4 0 6 4 6 9 20 5 28 22 28 41 0 24-14 39-34 39S16 80 16 56c0-19 8-36 28-41 0-5 2-9 6-9z" fill="@" ${o}/><path d="M26 74l5-2M72 80l-4-3M74 40l-5 2" ${o} opacity=".35"/>${shine(30, 46)}`, 20],
    ['#ef4b3a', `<path d="M50 28V12" ${o}/>${leaf(52, 20, 0)}<path d="M50 30c10-8 38-6 38 26 0 24-16 40-28 40-5 0-6-2-10-2s-5 2-10 2C28 96 12 80 12 56c0-32 28-34 38-26z" fill="@" ${o}/>${shine(28, 50)}`, 28],
    ['#c98b4e', `<circle cx="50" cy="56" r="38" fill="@" ${o}/><path d="M50 18c-7 8-7 12 0 18M20 40c6 2 8 6 6 12M80 40c-6 2-8 6-6 12M30 84c4-4 8-4 11 0M70 84c-4-4-8-4-11 0" fill="none" stroke="${K}" stroke-width="3" opacity=".55"/>`, 21],
    ['#e3b277', `<path d="M50 8c22 18 32 34 32 52 0 22-14 35-32 35S18 82 18 60C18 42 28 26 50 8z" fill="@" ${o}/><path d="M50 20v14M38 32l-3 10M62 32l3 10" stroke="${K}" stroke-width="3" opacity=".4" stroke-linecap="round"/>${shine(32, 56, 6, 12)}`, 22],
    /* אריה */ ['#f2b63c', `<path d="M50 6l11 8 13-3 5 13 13 5-1 14 8 11-8 11 2 14-13 5-6 12-13-2-11 7-11-7-13 2-6-12-13-5 2-14-8-11 8-11-1-14 13-5 5-13 13 3z" fill="#b5651d" ${o}/><circle cx="50" cy="56" r="31" fill="@" ${o}/><path d="M45 63h10l-5 5z" fill="${K}"/>`, 22],
    /* דוב */ ['#a8703c', `<circle cx="22" cy="28" r="13" fill="@" ${o}/><circle cx="78" cy="28" r="13" fill="@" ${o}/><circle cx="22" cy="28" r="5" fill="#f3d3ae"/><circle cx="78" cy="28" r="5" fill="#f3d3ae"/>${head}<ellipse cx="50" cy="73" rx="19" ry="15" fill="#f3d3ae"/><path d="M44 63h12l-6 6z" fill="${K}"/>`, 21],
    /* שועל */ ['#f07a2b', `<path d="M14 50L12 8l28 18zM86 50L88 8 60 26z" fill="@" ${o}/><path d="M50 22c26 0 40 16 40 34 0 16-26 39-40 39S10 72 10 56c0-18 14-34 40-34z" fill="@" ${o}/><path d="M15 64c12-6 25 0 35 6 10-6 23-12 35-6-6 14-24 29-35 29S21 78 15 64z" fill="#fff"/><path d="M44 63h12l-6 6z" fill="${K}"/>`, 23],
    /* ארנב */ ['#d9d2e6', `<path d="M36 34C22 24 20-2 30-4s18 20 16 34zM64 34C78 24 80-2 70-4S52 16 54 30z" fill="@" ${o}/><path d="M36 24c-5-7-6-16-4-19M64 24c5-7 6-16 4-19" stroke="#ef9ab8" stroke-width="5" stroke-linecap="round" fill="none"/>${head}<circle cx="26" cy="70" r="6" fill="#ef9ab8" opacity=".7"/><circle cx="74" cy="70" r="6" fill="#ef9ab8" opacity=".7"/><path d="M46 63h8l-4 4z" fill="#d6587f"/>`, 22],
    /* חתול */ ['#8f97a8', `<path d="M15 46L16 10l25 14zM85 46L84 10 59 24z" fill="@" ${o}/>${head}<path d="M50 22v11M39 24l2 8M61 24l-2 8" stroke="${K}" stroke-width="4" opacity=".45" stroke-linecap="round"/><path d="M45 63h10l-5 5z" fill="#d6587f"/><path d="M6 62l15 3M6 74l15-3M94 62l-15 3M94 74l-15-3" ${o} stroke-width="2.5" opacity=".7"/>`, 21],
    /* ינשוף */ ['#7b6bb0', `<path d="M18 34L14 8l22 14zM82 34L86 8 64 22z" fill="@" ${o}/>${head}<circle cx="37" cy="57" r="16" fill="#fff" ${o} stroke-width="3"/><circle cx="63" cy="57" r="16" fill="#fff" ${o} stroke-width="3"/><path d="M36 84l5 4 5-4 5 4 5-4 5 4" fill="none" stroke="${K}" stroke-width="3" opacity=".5"/>`, 21],
    /* פינגווין */ ['#35507a', `<path d="M13 56c-10 8-10 22-5 28M87 56c10 8 10 22 5 28" stroke="@" stroke-width="12" stroke-linecap="round" fill="none"/>${head}<path d="M50 48c8-13 30-9 30 11 0 22-15 33-30 33S20 81 20 59c0-20 22-24 30-11z" fill="#fff"/>`, 21],
    /* רובוט */ ['#6fb7c4', `<path d="M50 22V8" ${o}/><circle cx="50" cy="6" r="6" fill="#ef4b3a" ${o} stroke-width="3"/><path d="M8 50v18M92 50v18" ${o} stroke-width="9"/><rect x="14" y="22" width="72" height="72" rx="16" fill="@" ${o}/><rect x="23" y="42" width="54" height="42" rx="12" fill="#eefafc" ${o} stroke-width="3"/><circle cx="24" cy="32" r="2.5" fill="${K}"/><circle cx="76" cy="32" r="2.5" fill="${K}"/>`, 24]
  ];
  /* תוספות. h הוא גובה ראש הדמות */
  const extras = [
    ['בלי', () => ''],
    ['כיפה', h => `<path d="M30 ${h + 6}c3-17 37-17 40 0-12 5-28 5-40 0z" fill="#2f5fb3" ${o}/><path d="M36 ${h + 3}c9 3 19 3 28 0" stroke="#fff" stroke-width="2.5" fill="none" stroke-dasharray="4 3"/>`],
    ['כתר', h => `<path d="M28 ${h + 6}l-4-25 14 10 12-15 12 15 14-10-4 25z" fill="#ffd54a" ${o}/><circle cx="50" cy="${h - 3}" r="4" fill="#d3264a"/>`],
    ['כובע', h => `<path d="M26 ${h + 6}c0-28 48-28 48 0z" fill="#d3264a" ${o}/><path d="M66 ${h + 6}c14-3 24 0 28 6-10 4-22 2-30-2z" fill="#a01b38" ${o}/>`],
    ['מסיבה', h => `<path d="M34 ${h + 6}L50 ${h - 32}l16 38c-10 4-22 4-32 0z" fill="#2fa7c9" ${o}/><path d="M41 ${h - 8}l15 6M38 ${h + 1}l12 5" stroke="#ffd54a" stroke-width="4"/><circle cx="50" cy="${h - 32}" r="6" fill="#ffd54a" ${o} stroke-width="3"/>`],
    ['משקפיים', () => `<g fill="#ffffff55" ${o}><circle cx="37" cy="57" r="12"/><circle cx="63" cy="57" r="12"/></g><path d="M49 56q1-2 2 0M25 54l-9-3M75 54l9-3" fill="none" ${o}/>`],
    ['משקפי שמש', () => `<path d="M22 49h26v7c0 14-24 14-26 0zM52 49h26v7c-2 14-26 14-26 0z" fill="${K}" ${o}/><path d="M46 51h8M27 53l6 7M58 53l6 7" stroke="#fff" stroke-width="2.5" opacity=".7"/><path d="M46 50h8" ${o}/>`],
    ['אוזניות', h => `<path d="M12 60C8 ${h - 22} 92 ${h - 22} 88 60" fill="none" ${o} stroke-width="8"/><rect x="4" y="50" width="15" height="25" rx="7" fill="#ef4b3a" ${o}/><rect x="81" y="50" width="15" height="25" rx="7" fill="#ef4b3a" ${o}/>`],
    ['פפיון', () => `<path d="M50 90l-20-9v18zM50 90l20-9v18z" fill="#d3264a" ${o}/><circle cx="50" cy="90" r="5" fill="#ffd54a" ${o} stroke-width="3"/>`]
  ];
  const faces = {
    happy: `<g class="eyes"><circle cx="38" cy="58" r="5" fill="${K}"/><circle cx="62" cy="58" r="5" fill="${K}"/><circle cx="40" cy="56" r="1.7" fill="#fff"/><circle cx="64" cy="56" r="1.7" fill="#fff"/></g><path d="M39 71c5 9 17 9 22 0z" fill="#fff" ${o} stroke-width="3"/>`,
    think: `<circle cx="38" cy="58" r="5" fill="${K}"/><circle cx="62" cy="58" r="5" fill="${K}"/><path d="M32 47l10 2M58 46l10-3M43 75h13" fill="none" ${o} stroke-width="3.5"/>`,
    wow: `<path d="M32 58q6-8 12 0M56 58q6-8 12 0" fill="none" ${o}/><path d="M37 70c4 14 22 14 26 0z" fill="#fff" ${o} stroke-width="3"/>`
  };
  const beak = `<path d="M43 67h14l-7 10z" fill="#f2a31e" ${o} stroke-width="3"/>`, BEAKS = [13, 14];
  const fruit = (n, mood = 'happy', cls = '') => {
    n = Number.isInteger(n) && n >= 0 ? n : 0; const i = n % 100, [own, art, top] = body[i] || body[0], color = colors[Math.floor(n / 100) % 100] || own, face = faces[mood] || faces.happy;
    return `<svg class="fruit ${cls}" viewBox="0 0 100 100" aria-hidden="true">${art.replaceAll('@', color)}${BEAKS.includes(i) ? face.replace(/<path d="M(39 71|43 75|37 70)[^>]*>/, '') + beak : face}${(extras[Math.floor(n / 10000)] || extras[0])[1](top)}</svg>`;
  };
  /* סימני התשובות: צללית לבנה על צבע */
  const W = 'fill="currentColor"';
  const marks = [
    `<path ${W} d="M38 28L33 10l11 6 6-10 6 10 11-6-5 18c16 5 24 17 24 32 0 21-15 34-36 34S14 81 14 60c0-15 8-27 24-32z"/>`,
    `<path ${W} d="M50 4L91 34 76 90 24 90 9 34z"/>`,
    `<path ${W} d="M12 88C10 40 40 10 90 10 92 60 62 90 12 88z"/>`,
    `<g ${W}><circle cx="22" cy="34" r="17"/><circle cx="50" cy="30" r="17"/><circle cx="78" cy="34" r="17"/><circle cx="36" cy="58" r="17"/><circle cx="64" cy="58" r="17"/><circle cx="50" cy="82" r="16"/></g>`
  ];
  const mark = i => `<svg class="mark" viewBox="0 0 100 100" aria-hidden="true">${marks[i]}</svg>`;
  return { fruit, mark, colors, extras: extras.map(x => x[0]) };
})();
