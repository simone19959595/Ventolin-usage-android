#!/usr/bin/env bash
# Runs inside the emulator (called by android-emulator-runner).
set -uo pipefail

APK="build/out/ventolin-usage.apk"
PKG=$(node -e "console.log(require('./app.json').expo.android.package)")
OUT="build/out"
mkdir -p "$OUT"

echo "Package: $PKG"
adb logcat -c || true

echo "--- Installing APK ---"
adb install -r "$APK"

echo "--- Launching app ---"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 10

echo "--- Collecting screenshot and logs ---"
adb exec-out screencap -p > "$OUT/launch-screenshot.png" || true
adb logcat -d > "$OUT/app-log.txt" 2>&1 || true
adb logcat -d -b crash > "$OUT/crash-log.txt" 2>&1 || true

echo "--- Process check ---"
PID=$(adb shell pidof "$PKG" | tr -d '\r' || true)
if [ -n "$PID" ]; then
  echo "App is running after launch (pid $PID) - OK"
else
  echo "App is NOT running - it crashed or exited. See launch-diagnostics artifact."
  echo "--- crash log ---"
  cat "$OUT/crash-log.txt" || true
  exit 1
fi
