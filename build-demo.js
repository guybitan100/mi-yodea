/* אורז את אותם קבצים לדף אחד שרץ בלי שרת, עם משתתפים ממוחשבים. שימוש: node build-demo.js out.html */
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const quizzes = fs.readdirSync(__dirname + '/quizzes').sort().reverse().map(f => JSON.parse(r('quizzes/' + f)));
const js = s => '<script>' + s.replace(/<\/script/g, '<\\/script') + '</script>';
let h = r('public/index.html').replace('<title>מי יודע?</title>', '<title>מי יודע?</title>\n<meta name="claude:search" content="משחק חידון חי בעברית לכיתה ולמשפחה, בסגנון חידון עם קוד חדר. בהדגמה עוברים בין מסך המארח לטלפון של המשתתף ומשחקים מול משתתפים ממוחשבים. עיצוב צהוב עם דמויות פירות מצוירות. Hebrew live quiz game, trivia, buzzer.">')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + r('public/style.css') + '</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g, (_, f) => (f === 'app.js' ? js('window.DEMO_QUIZZES=' + JSON.stringify(quizzes).replace(/</g, '\\u003c') + ';window.DEMO_BANK=' + JSON.stringify(JSON.parse(r('bank.json')).map((q, i) => ({ id: 'q' + i, ...q }))).replace(/</g, '\\u003c')) : '') + js(r('public/' + f)));
fs.writeFileSync(process.argv[2], h);
