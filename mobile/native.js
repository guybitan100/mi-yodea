'use strict';
/* הגדרות שצריך להוסיף לפרויקטים שנוצרים: חיבור לשרת ברשת המקומית, עברית, וכיוון המסך */
const fs = require('fs'), path = require('path');
const edit = (file, f) => { const p = path.join(__dirname, file); if (!fs.existsSync(p)) return; const a = fs.readFileSync(p, 'utf8'), b = f(a); if (a !== b) fs.writeFileSync(p, b); console.log('עודכן', file); };
edit('ios/App/App/Info.plist', s => {
  const add = (key, value) => { if (!s.includes(`<key>${key}</key>`)) s = s.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${key}</key>\n\t${value}\n</dict>\n</plist>\n`); };
  add('NSLocalNetworkUsageDescription', '<string>כדי להתחבר למשחק שהמארח פתח ברשת ה-Wi-Fi שלכם.</string>');
  add('NSAppTransportSecurity', '<dict><key>NSAllowsLocalNetworking</key><true/><key>NSAllowsArbitraryLoadsInWebContent</key><true/></dict>');
  add('ITSAppUsesNonExemptEncryption', '<false/>');
  return s.replace(/(<key>CFBundleDevelopmentRegion<\/key>\s*<string>)[^<]*/, '$1he');
});
edit('android/app/src/main/AndroidManifest.xml', s => s.includes('usesCleartextTraffic') ? s : s.replace('<application', '<application\n        android:usesCleartextTraffic="true"'));
/* מראה של Maven Central אצל Google, כי ההורדות הישירות נחסמות לפעמים בשרתי בנייה */
const MIRROR = "maven { url = uri('https://maven-central.storage-download.googleapis.com/maven2/') }";
edit('android/build.gradle', s => s.includes('maven-central.storage') ? s : s.replace(/^([ \t]*)mavenCentral\(\)/gm, `$1${MIRROR}\n$1mavenCentral()`));
