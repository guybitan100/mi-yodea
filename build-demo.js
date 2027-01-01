/* אורז את אותם קבצים לדף אחד שרץ בלי שרת, עם משתתפים ממוחשבים. שימוש: node build-demo.js out.html [כתובת האתר]
   עם כתובת נוספים גם תגיות לתצוגה מקדימה בוואטסאפ וברשתות */
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const js = s => '<script>' + s.replace(/<\/script/g, '<\\/script') + '</script>';
/* cloud.json: הכתובת והמפתח הציבורי של Supabase. ריק = בלי חשבונות. מפתח סודי עוצר את הבנייה, כי הדף גלוי לכולם */
const { url: base, key } = JSON.parse(process.env.MI_CLOUD || r('cloud.json')); let cloud = null;
if (base || key) { if (!/^https:\/\/[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(base) || !/^sb_publishable_[\w-]+$/.test(key)) throw new Error('cloud.json: צריך כתובת בלי נתיב, ומפתח שמתחיל ב-sb_publishable_'); cloud = { url: base, key }; }
let h = r('public/index.html').replace('<title>Quizzo</title>', '<title>Quizzo</title>\n<meta name="claude:search" content="משחק חידון חי בעברית לבית ולמשפחה, בסגנון חידון עם קוד חדר. בהדגמה עוברים בין מסך המארח לטלפון של המשתתף ומשחקים מול משתתפים ממוחשבים. עיצוב צהוב עם דמויות פירות מצוירות. Hebrew live quiz game, trivia, buzzer.">')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + r('public/style.css') + '</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g, (_, f) => (f === 'app.js' ? js((process.argv[3] ? `window.MI_SITE=${JSON.stringify(process.argv[3])};` : '') + (cloud ? `window.MI_CLOUD=${JSON.stringify(cloud)};` : '') + 'window.DEMO_BANK=' + JSON.stringify(JSON.parse(r('bank.json')).map((q, i) => ({ id: 'q' + i, ...q }))).replace(/</g, '\\u003c')) : '') + js(r('public/' + f)));
const url = process.argv[3] && process.argv[3].replace(/\/?$/, '/');
h = h.replace(/<link rel="icon" href="favicon\.ico"[\s\S]*?<link rel="manifest"[^>]*>/, () => (url ? '<link rel="icon" href="favicon.ico" sizes="48x48">\n<link rel="icon" href="icon-96.png" type="image/png" sizes="96x96">' : `<link rel="icon" type="image/png" href="data:image/png;base64,${fs.readFileSync(__dirname + '/public/icon-96.png').toString('base64')}">`) + (url ? `
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="app.webmanifest">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:locale" content="he_IL"><meta property="og:url" content="${url}"><meta property="og:site_name" content="Quizzo">
<meta property="og:title" content="Quizzo — חידון חי בעברית"><meta property="og:description" content="בואו לשחק יחד: בוחרים שאלות, מצטרפים עם קוד ומשחקים בדפדפן. בלי התקנה ובלי הרשמה למשתתפים.">
<meta property="og:image" content="${url}share.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="לוגו Quizzo עם דמויות פירות צבעוניות">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Quizzo — חידון חי בעברית"><meta name="twitter:description" content="בוחרים שאלות, מצטרפים עם קוד ומשחקים יחד בדפדפן."><meta name="twitter:image" content="${url}share.jpg">` : ''));
h = h.replaceAll('src="logo.jpeg"', `src="data:image/jpeg;base64,${fs.readFileSync(__dirname + '/public/logo.jpeg').toString('base64')}"`);
fs.writeFileSync(process.argv[2], h);
