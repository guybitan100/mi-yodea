'use strict';
/* מכין את www: index.html הוא המשחק בלי שרת, כמו באתר. server.html מתחבר לשרת ביתי.
   APP_SERVER=https://... קובע כתובת שרת קבועה, ואז המשתמש לא נדרש לכתוב אותה */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(path.join(root, 'public'), out, { recursive: true }); fs.renameSync(path.join(out, 'index.html'), path.join(out, 'server.html'));
const SITE = 'https://guybitan100.github.io/mi-yodea/'; // הכתובת שמופיעה ב-QR כשהאפליקציה מארחת
execFileSync('node', [path.join(root, 'build-demo.js'), path.join(out, 'index.html'), SITE]);
/* הגופנים נארזים בתוך האפליקציה */
fs.mkdirSync(path.join(out, 'fonts')); let css = '';
for (const [family, name, weights] of [['Karantina', 'karantina', [700]], ['Rubik', 'rubik', [400, 600, 800]]]) for (const w of weights) for (const [set, range] of [['latin', ''], ['hebrew', 'unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F;']]) {
  const file = `${name}-${set}-${w}-normal.woff2`; fs.copyFileSync(path.join(__dirname, 'node_modules/@fontsource', name, 'files', file), path.join(out, 'fonts', file));
  css += `@font-face{font-family:${family};font-weight:${w};font-display:swap;src:url(fonts/${file}) format("woff2");${range}}\n`;
}
fs.writeFileSync(path.join(out, 'fonts.css'), css);
const server = process.env.APP_SERVER || ''; if (server && !/^https?:\/\/[^/]+$/.test(server)) throw new Error('APP_SERVER צריך להיות כתובת בלי נתיב, כמו https://quiz.example.co.il');
for (const f of ['index.html', 'server.html']) {
  const file = path.join(out, f), before = fs.readFileSync(file, 'utf8');
  const html = before.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>/, '<link rel="stylesheet" href="fonts.css">').replace('initial-scale=1"', 'initial-scale=1,viewport-fit=cover"')
    .replace('<body>', () => `<body>\n<script>window.APP=true;window.APP_SERVER=${JSON.stringify(server)}</script>`);
  if (html.includes('googleapis') || !html.includes('window.APP=true') || !html.includes('viewport-fit')) throw new Error('המבנה של ' + f + ' השתנה. עדכנו את build-www.js');
  fs.writeFileSync(file, html);
}
console.log('www מוכן');
