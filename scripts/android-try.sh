#!/usr/bin/env bash
# Temporary: starts the app in the emulator, records, and shows what happened.
set -uo pipefail
mkdir -p try
app=io.github.ajayclaugermany.audio_noter
shot() { adb exec-out screencap -p > "try/$1.png"; }
press() { # by its text or description
  for _ in $(seq 20); do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    adb exec-out cat /sdcard/ui.xml > try/ui.xml
    at="$(python3 - "$1" <<'PY'
import re,sys
for node in re.findall(r'<node [^>]*>', open('try/ui.xml', encoding='utf8').read()):
    if re.search(r'(text|content-desc)="(%s)"' % sys.argv[1], node):
        a,b,c,d = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
        print((a+c)//2, (b+d)//2); break
PY
)"
    [[ -n "$at" ]] && { echo "press $1 at $at"; adb shell input tap $at; return 0; }
    sleep 1
  done
  echo "not found: $1"; grep -oE '(text|content-desc)="[^"]+"' try/ui.xml | head -60; return 1
}
adb install target/Audio-Noter-Android.apk
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
sleep 8; shot start
press Record; sleep 4; shot permission
press "While using the app"; sleep 6; shot recording
press Stop; sleep 4; shot stopped
adb shell run-as "$app" ls -R . 2>&1 | head
adb shell pidof "$app" && echo "still running"
adb logcat -d | grep -iE "rust|chromium|AndroidRuntime|tauri|aaudio|DEBUG  " | tail -80 | tee try/log.txt
grep -oE '(text|content-desc)="[^"]+"' try/ui.xml | head -40
