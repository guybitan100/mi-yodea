#!/usr/bin/env bash
# מתקין, מפעיל, ומוודא שהאפליקציה רצה ולא קרסה
set -euo pipefail
ID=io.github.guybitan100.miyodea
adb install -r mi-yodea.apk
adb logcat -c
adb shell am start -W -n "$ID/.MainActivity"
sleep 20
adb exec-out screencap -p > android.png
adb shell pidof "$ID"
# הודעת "injecting safe area" היא של Capacitor עצמו לפני שהדף נטען, ואינה תקלה
if adb logcat -d | grep -E "FATAL EXCEPTION|Capacitor/Console.*(Uncaught|SyntaxError|ReferenceError)"; then exit 1; fi
