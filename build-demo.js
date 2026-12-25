/* אורז את אותם קבצים לדף אחד שרץ בלי שרת, עם משתתפים ממוחשבים. שימוש: node build-demo.js out.html [כתובת האתר]
   עם כתובת נוספים גם תגיות לתצוגה מקדימה בוואטסאפ וברשתות */
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const quizzes = fs.readdirSync(__dirname + '/quizzes').sort().reverse().map(f => JSON.parse(r('quizzes/' + f)));
const js = s => '<script>' + s.replace(/<\/script/g, '<\\/script') + '</script>';
let h = r('public/index.html').replace('<title>מי יודע?</title>', '<title>מי יודע?</title>\n<meta name="claude:search" content="משחק חידון חי בעברית לכיתה ולמשפחה, בסגנון חידון עם קוד חדר. בהדגמה עוברים בין מסך המארח לטלפון של המשתתף ומשחקים מול משתתפים ממוחשבים. עיצוב צהוב עם דמויות פירות מצוירות. Hebrew live quiz game, trivia, buzzer.">')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + r('public/style.css') + '</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g, (_, f) => (f === 'app.js' ? js('window.DEMO_QUIZZES=' + JSON.stringify(quizzes).replace(/</g, '\\u003c') + ';window.DEMO_BANK=' + JSON.stringify(JSON.parse(r('bank.json')).map((q, i) => ({ id: 'q' + i, ...q }))).replace(/</g, '\\u003c')) : '') + js(r('public/' + f)));
const url = process.argv[3];
h = h.replace('<link rel="icon" href="icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="icon.png">\n<link rel="manifest" href="app.webmanifest">', () => `<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(r('public/icon.svg')).toString('base64')}">` + (url ? `
<link rel="apple-touch-icon" href="icon.png">
<link rel="manifest" href="app.webmanifest">
<meta property="og:type" content="website"><meta property="og:locale" content="he_IL"><meta property="og:url" content="${url}">
<meta property="og:title" content="מי יודע? חידון חי לכיתה, למשפחה ולחברה"><meta property="og:description" content="נכנסים עם קוד, בלי הרשמה. מאגר שאלות לכיתות א'-ו' ובניית חידון משלכם.">
<meta property="og:image" content="${url}og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : ''));
fs.writeFileSync(process.argv[2], h);
