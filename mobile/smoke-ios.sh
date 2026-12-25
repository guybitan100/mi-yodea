#!/usr/bin/env bash
# מתקין בסימולטור, מפעיל, ומוודא שהאפליקציה רצה ולא קרסה
set -euo pipefail
ID=io.github.guybitan100.miyodea
DEV=$(xcrun simctl list devices available -j | python3 -c "import json,sys;print(next(d['udid'] for k,v in json.load(sys.stdin)['devices'].items() if 'iOS' in k for d in v if d['name'].startswith('iPhone')))")
xcrun simctl boot "$DEV"; xcrun simctl bootstatus "$DEV" -b
xcrun simctl install "$DEV" build/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch "$DEV" "$ID"
sleep 20
xcrun simctl io "$DEV" screenshot ../ios.png
xcrun simctl spawn "$DEV" launchctl list | grep "$ID"
