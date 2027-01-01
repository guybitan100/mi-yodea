'use strict';
/* הדשבורד של מנהל-העל, בדף אחד. שימוש: node cloud/build-admin.js out.html [דוגמה.js]
   הדף גלוי לכולם אבל ריק: הנתונים מגיעים רק אחרי כניסה של חשבון שרשום ב-admins, והבדיקה היא במסד */
const fs = require('fs'), path = require('path'), r = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), safe = s => s.replace(/<\/script/g, '<\\/script');
const { url, key, admin } = JSON.parse(process.env.MI_CLOUD || r('cloud.json')); if (!/^https:\/\/[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(url) || !/^sb_publishable_[\w-]+$/.test(key)) throw new Error('cloud.json: חסרים כתובת או מפתח ציבורי');
const demo = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : '';
fs.writeFileSync(process.argv[2], r('cloud/admin.html').replace('/*CONFIG*/', () => safe(`window.MI_CLOUD=${JSON.stringify({ url, key, admin })};${demo}`)).replace('/*CLOUD*/', () => safe(r('public/cloud.js'))));
