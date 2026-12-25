/* הדמויות: שמונה פירות עם פנים. ציור מקורי ב-SVG. */
const Sprites = (() => {
  const K = '#2a1420', o = `stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const leaf = (x, y, r = 0) => `<path d="M${x} ${y}c4-14 18-18 28-14-2 12-14 20-28 14z" fill="#6f9a2a" ${o} transform="rotate(${r} ${x} ${y})"/>`;
  const shine = (x, y, a = 9, b = 14) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#fff" opacity=".35" transform="rotate(25 ${x} ${y})"/>`;
  const body = [
    `<path d="M50 24c26 0 38 18 38 36S72 94 50 94 12 80 12 60s12-36 38-36z" fill="#d3264a" ${o}/><path d="M38 27l-5-17 11 6 6-10 6 10 11-6-5 17c-8-4-16-4-24 0z" fill="#e8526f" ${o}/>${shine(28, 48)}`,
    `<path d="M50 14c20 0 28 20 28 42S68 95 50 95 22 78 22 56s8-42 28-42z" fill="#9a5420" ${o}/><path d="M36 18c6-10 22-10 28 0-6 7-22 7-28 0z" fill="#d9a24a" ${o}/><path d="M30 78c5 7 9 10 13 11M70 78c-3 6-7 9-10 10" fill="none" stroke="${K}" stroke-width="2.5" opacity=".5"/>${shine(34, 44, 6, 14)}`,
    `${leaf(52, 20, -5)}<path d="M50 18c24 0 36 20 36 40S70 94 50 94 14 78 14 58s12-40 36-40z" fill="#8aa53a" ${o}/>${shine(30, 44)}`,
    `<path d="M50 20V8" ${o}/>${leaf(50, 14, 10)}<g fill="#6b45b5" ${o}><circle cx="24" cy="38" r="14"/><circle cx="76" cy="38" r="14"/><circle cx="50" cy="32" r="15"/><circle cx="34" cy="80" r="13"/><circle cx="66" cy="80" r="13"/><circle cx="50" cy="60" r="28"/></g>${shine(36, 48, 5, 8)}`,
    `<path d="M50 6c4 0 6 4 6 9 20 5 28 22 28 41 0 24-14 39-34 39S16 80 16 56c0-19 8-36 28-41 0-5 2-9 6-9z" fill="#f4d21f" ${o}/><path d="M26 74l5-2M72 80l-4-3M74 40l-5 2" ${o} opacity=".35"/>${shine(30, 46)}`,
    `<path d="M50 28V12" ${o}/>${leaf(52, 20, 0)}<path d="M50 30c10-8 38-6 38 26 0 24-16 40-28 40-5 0-6-2-10-2s-5 2-10 2C28 96 12 80 12 56c0-32 28-34 38-26z" fill="#ef4b3a" ${o}/>${shine(28, 50)}`,
    `<circle cx="50" cy="56" r="38" fill="#c98b4e" ${o}/><path d="M50 18c-7 8-7 12 0 18M20 40c6 2 8 6 6 12M80 40c-6 2-8 6-6 12M30 84c4-4 8-4 11 0M70 84c-4-4-8-4-11 0" fill="none" stroke="${K}" stroke-width="3" opacity=".55"/>`,
    `<path d="M50 8c22 18 32 34 32 52 0 22-14 35-32 35S18 82 18 60C18 42 28 26 50 8z" fill="#e3b277" ${o}/><path d="M50 20v14M38 32l-3 10M62 32l3 10" stroke="${K}" stroke-width="3" opacity=".4" stroke-linecap="round"/>${shine(32, 56, 6, 12)}`
  ];
  const faces = {
    happy: `<g class="eyes"><circle cx="38" cy="58" r="5" fill="${K}"/><circle cx="62" cy="58" r="5" fill="${K}"/><circle cx="40" cy="56" r="1.7" fill="#fff"/><circle cx="64" cy="56" r="1.7" fill="#fff"/></g><path d="M39 69c5 9 17 9 22 0z" fill="#fff" ${o} stroke-width="3"/>`,
    think: `<circle cx="38" cy="58" r="5" fill="${K}"/><circle cx="62" cy="58" r="5" fill="${K}"/><path d="M32 47l10 2M58 46l10-3M43 73h13" fill="none" ${o} stroke-width="3.5"/>`,
    wow: `<path d="M32 58q6-8 12 0M56 58q6-8 12 0" fill="none" ${o}/><path d="M37 66c4 16 22 16 26 0z" fill="#fff" ${o} stroke-width="3"/>`
  };
  const fruit = (i, mood = 'happy', cls = '') => `<svg class="fruit ${cls}" viewBox="0 0 100 100" aria-hidden="true">${body[i] || body[0]}${faces[mood]}</svg>`;
  /* סימני התשובות: צללית לבנה על צבע */
  const W = 'fill="currentColor"';
  const marks = [
    `<path ${W} d="M38 28L33 10l11 6 6-10 6 10 11-6-5 18c16 5 24 17 24 32 0 21-15 34-36 34S14 81 14 60c0-15 8-27 24-32z"/>`,
    `<path ${W} d="M50 4L91 34 76 90 24 90 9 34z"/>`,
    `<path ${W} d="M12 88C10 40 40 10 90 10 92 60 62 90 12 88z"/>`,
    `<g ${W}><circle cx="22" cy="34" r="17"/><circle cx="50" cy="30" r="17"/><circle cx="78" cy="34" r="17"/><circle cx="36" cy="58" r="17"/><circle cx="64" cy="58" r="17"/><circle cx="50" cy="82" r="16"/></g>`
  ];
  const mark = i => `<svg class="mark" viewBox="0 0 100 100" aria-hidden="true">${marks[i]}</svg>`;
  return { fruit, mark };
})();
