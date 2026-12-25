# שרת ביתי

צריך מחשב שנשאר דלוק, עם Docker: Linux, ‏Mac, ‏NAS או Raspberry Pi בגרסת 64 ביט. ב-Windows מריצים מתוך WSL2.

## התקנה

```
git clone https://github.com/guybitan100/mi-yodea.git
cd mi-yodea
./home/start.sh
```

בסוף יופיעו הכתובת והסיסמה. פותחים את כתובת המנהל במחשב, והטלפונים סורקים את ה-QR.

| פעולה | פקודה |
| --- | --- |
| עדכון גרסה | `git pull && ./home/start.sh` |
| גיבוי, כשהמשחק פועל | `./home/start.sh backup` |
| עצירה | `./home/start.sh stop` |

הסיסמה וההגדרות נמצאות ב-`home/.env`, שלא עולה ל-Git. המשחק עולה לבד אחרי הפעלה מחדש של המחשב, אם Docker מוגדר לעלות איתו.

## התקנה על Mac

1. מתקינים [Docker Desktop](https://docs.docker.com/desktop/setup/install/mac-install/) ופותחים אותו. מחכים שיהיה כתוב שהוא פועל.
2. מריצים בטרמינל את שלוש פקודות ההתקנה. אם macOS מציע להתקין כלי פיתוח בשביל `git`, מאשרים ומריצים שוב.
3. אם macOS שואל אם לאפשר ל-Docker חיבורים נכנסים או גישה לרשת המקומית, מאשרים. בלי זה הטלפונים לא יתחברו.
4. בהגדרות Docker Desktop מפעילים עלייה אוטומטית בכניסה למחשב.
5. Mac שנרדם עוצר את המשחק. מחברים לחשמל ומשאירים חלון טרמינל עם `caffeinate -s`. ב-MacBook משאירים את המכסה פתוח.

### האפליקציה על האייפון שלכם

עם Xcode 26 ו-Node 22 אפשר להתקין על אייפון אישי גם עם Apple ID רגיל, בלי חשבון מפתח בתשלום:

```
cd mobile && npm install && npm run ios && npx cap open ios
```

ב-Xcode: מחברים את האייפון בכבל, בוחרים את App ואז Signing & Capabilities, מסמנים את ה-Team האישי, בוחרים את האייפון למעלה ולוחצים Run. עם חשבון חינמי צריך להתקין מחדש כעבור כמה ימים.

## אם הטלפונים לא מתחברים

1. לבדוק שהטלפון ב-Wi-Fi של הבית, ולא ברשת סלולרית או ברשת אורחים.
2. לפתוח בחומת האש את הפורט. ב-Mac: System Settings, ואז Network ואז Firewall. ב-Ubuntu: `sudo ufw allow from 192.168.0.0/16 to any port 3000 proto tcp`
3. לקבוע לשרת כתובת קבועה בהגדרות ה-DHCP בנתב. אם הכתובת השתנתה, מריצים שוב `./home/start.sh`.
4. ב-WSL2, או אם זוהתה כתובת לא נכונה: `LAN_IP=192.168.1.20 ./home/start.sh`. הכתובת נשמרת ב-`home/.env`. ב-WSL2 צריך גם networking במצב mirrored.

## כתיבת שאלות עם AI

מוסיפים ל-`home/.env` שורה `ANTHROPIC_API_KEY=...` ומריצים שוב `./home/start.sh`.

## משחק מחוץ לבית

לא פותחים פורט בנתב. משתמשים ב-Cloudflare Tunnel קבוע, שדורש חשבון ודומיין שמנוהל ב-Cloudflare:

1. ב-Cloudflare יוצרים Tunnel, ומוסיפים hostname שמפנה ל-`http://game:3000`.
2. ב-`home/.env` מוסיפים `TUNNEL_TOKEN=...` ו-`INTERNET_URL=https://quiz.example.com`.
3. מחליפים את `HOST_PASSWORD` בסיסמה ארוכה, ומריצים `./home/start.sh internet`. המצב נשמר גם בעדכונים. חזרה לרשת ביתית בלבד: `./home/start.sh local`.

Quick Tunnel (כתובת trycloudflare.com אקראית) לא יעבוד: הוא לא תומך ב-Server-Sent Events, שהמשחק משתמש בהם לעדכונים חיים.
