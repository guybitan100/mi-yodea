# מי יודע?

[![בדיקות](https://github.com/guybitan100/mi-yodea/actions/workflows/ci.yml/badge.svg)](https://github.com/guybitan100/mi-yodea/actions/workflows/ci.yml)
[![אפליקציות](https://github.com/guybitan100/mi-yodea/actions/workflows/apps.yml/badge.svg)](https://github.com/guybitan100/mi-yodea/actions/workflows/apps.yml)

משחק חידון חי בעברית לכיתה, למשפחה ולחברה. המנהל פותח חדר על מסך גדול, והמשתתפים נכנסים מהטלפון עם קוד או QR. בלי הרשמה.

**[לשחק בהדגמה](https://guybitan100.github.io/mi-yodea/)** · **[המדריך המלא, PDF](docs/mi-yodea-guide.pdf)** · [אפליקציית ניסיון לאנדרואיד](https://github.com/guybitan100/mi-yodea/releases/tag/android-test)

![מסך הבית](docs/og.png)

**English:** a live, Kahoot-style quiz game in Hebrew for classrooms, families and companies. Zero npm dependencies on the server. Run `./home/start.sh` with Docker, or `node server.js`.

## התחלה מהירה

עם Docker, על שרת ביתי:

```
git clone https://github.com/guybitan100/mi-yodea.git
cd mi-yodea
./home/start.sh
```

בלי Docker, עם Node 20 ומעלה: `node server.js`

בסוף מופיעים כתובת למנהל, כתובת למשתתפים וסיסמה. כל הטלפונים צריכים להיות באותה רשת Wi-Fi. עדכון, גיבוי, תקלות ומשחק מחוץ לבית: [home/README.md](home/README.md).

## איך זה נראה

| שאלה פתוחה | התשובה וההסבר |
| --- | --- |
| ![שאלה](docs/question.jpg) | ![תשובה](docs/reveal.jpg) |

| בניית חידון | מאגר השאלות |
| --- | --- |
| ![יוצר החידונים](docs/builder.jpg) | ![מאגר](docs/bank.jpg) |

## מה יש בו

- **קצב רגוע כברירת מחדל:** כל תשובה נכונה שווה אותו ניקוד, ואפשר לשנות תשובה עד שהשאלה נסגרת. יש גם קצב מהיר ומשחק בלי שעון.
- **סיבוב שני:** חוזרים על עד 3 שאלות שפחות מ-70% ידעו, ומודדים את השיפור.
- **בלי בושה:** יעד משותף לכולם, והמקומות מתגלים רק בסוף.
- **יוצר חידונים למנהל:** בחירה, נכון או לא נכון, סידור לפי סדר וסקר. תמונות, ניקוד כפול, הסבר, ותבניות לחברה.
- **מאגר של 421 שאלות** לכיתות א'-ו': פרשת שבוע (כל 54 הפרשות, מחולקות בין הכיתות), חשבון, אנגלית, ארץ ישראל והיסטוריה.
- **שאלות חדשות עם AI:** Claude כותב, קריאה נפרדת בודקת, והמנהל מאשר.
- **בטיחות:** כינויים מרשימה, אישור לכל משתתף, נעילה והסרה.
- **אפליקציות** לאנדרואיד ולאייפון, מאותו קוד.

## הגדרות

ב-Docker ביתי מגדירים ב-`home/.env`. בהפעלה ישירה אלה משתני סביבה.

| משתנה | משמעות |
| --- | --- |
| `PORT` | פורט, ברירת מחדל 3000 |
| `HOST_PASSWORD` | סיסמת המנהל. בלי ערך, `node server.js` יוצר סיסמה חדשה בכל הפעלה |
| `PUBLIC_URL` | הכתובת שמופיעה ב-QR. `start.sh` קובע אותה לבד |
| `TRUST_PROXY` | `1` רק מאחורי proxy שמוסיף `X-Forwarded-For`. `start.sh` קובע אותו לבד |
| `DATA_DIR` | היכן נשמרים החידונים והמאגר, ברירת מחדל `data/`. בהפעלה ישירה בלבד |
| `ANTHROPIC_API_KEY` | מפעיל כתיבת שאלות עם AI, בתשלום לפי החשבון שלכם |
| `AI_MODEL` | ברירת מחדל `claude-sonnet-5-6`. בהפעלה ישירה בלבד |
| `AI_DAILY_LIMIT` | מכסת שאלות חדשות ליום, ברירת מחדל 100 |
| `AI_REFILL_HOURS` | כל כמה שעות לכתוב לבד 5 שאלות. כבוי כברירת מחדל, ונעצר כש-30 שאלות מחכות לאישור |

מאחורי proxy צריך HTTPS, ולבטל buffering בנתיב `/api/rooms/*/events`. החדרים נשמרים בזיכרון של תהליך אחד, ולכן אי אפשר להריץ כמה עותקים במקביל.

## פרטיות

שמות, תשובות וניקוד קיימים רק בזיכרון, ונמחקים 10 דקות אחרי הסיום או אחרי שעתיים בלי פעילות. לדיסק נשמרים החידונים, המאגר וסיכום לכל שאלה מהמאגר: כמה ענו נכון מתוך כמה. ל-API של Claude נשלחים רק כיתה, נושא, פרשה, ושאלות עם התשובות וההסברים שלהן. הגופן נטען מ-Google Fonts. כדי להימנע מזה מוחקים את שורת הגופן מ-`public/index.html`.

## הוספת שאלות למאגר

מוסיפים שורה ל-`bank/<נושא>.txt` ומריצים `npm run bank`:

```
כיתה|פרשה|שאלה|תשובה נכונה|שגויה;שגויה;שגויה|הסבר|מקור
```

הכיתה היא מספר מ-1 עד 6. בנושאים שאינם פרשה משאירים את שדה הפרשה ריק. שאלות החשבון נוצרות ב-`bank/build.js`. ב-Docker מריצים אחר כך שוב `./home/start.sh`.

## אפליקציות

התיקייה `mobile` עוטפת את אותו קוד עם Capacitor. צריך Node 22 ומעלה.

```
cd mobile && npm install
npm run android && npx cap open android   # Android Studio, JDK 21
npm run ios && npx cap open ios           # Mac עם Xcode 26
```

- **שרת קבוע:** מגדירים משתנה מאגר `APP_SERVER` ב-GitHub, או `APP_SERVER=https://quiz.example.co.il npm run android`. הכתובת נקבעת בזמן הבנייה, ולכן אחרי שינוי מריצים ידנית את ה-workflow "אפליקציות" ומתקינים את הגרסה החדשה.
- **אייפון:** הבנייה האוטומטית מיועדת לסימולטור. להתקנה דרך TestFlight או App Store צריך חשבון מפתח של Apple.

## פיתוח

| נתיב | תפקיד |
| --- | --- |
| `public/engine.js` | כל חוקי המשחק. רץ בשרת ובהדגמה |
| `server.js` | חדרים, הרשאות, תמונות ועדכונים חיים (Server-Sent Events) |
| `library.js` | החידונים שהמנהל בנה |
| `bank.js`, `ai.js`, `bank/` | המאגר וכתיבת שאלות עם Claude |
| `public/app.js`, `sprites.js`, `qr.js`, `templates.js` | המסכים, הדמויות, ה-QR והתבניות |
| `build-demo.js` | דף הדגמה אחד בלי שרת |
| `home/`, `mobile/`, `docs/` | שרת ביתי, אפליקציות, והמדריך |

```
npm test                                   # 22 בדיקות
node build-demo.js demo.html
python3 e2e/e2e_game.py . demo.html        # משחק מלא בדפדפן, דורש Playwright
python3 e2e/e2e_builder.py . demo.html
python3 docs/build.py                      # בניית ה-PDF, דורש Playwright ו-pypdf
```

כל push ל-`main` מריץ את הבדיקות, בונה Docker image ומפרסם אותו ב-`ghcr.io`, בודק התקנה ביתית כולל גיבוי ושחזור, ומעדכן את ההדגמה. כשהמסכים או השאלות משתנים נבנות גם האפליקציות.

## מה עוד לא נבדק

- כיתה אמיתית עם טלפונים אמיתיים. נבדק עם 100 חיבורים מדומים.
- כתיבת שאלות מול ה-API האמיתי. נבדק מול שרת מדומה.
- חיבור מהאינטרנט דרך Cloudflare Tunnel.
- רוב הפסוקים והתאריכים במאגר לא אומתו אחד לאחד מול מקור.
