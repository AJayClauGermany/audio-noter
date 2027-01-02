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
texts() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb exec-out cat /sdcard/ui.xml | grep -oE '(text|content-desc)="[^"]+"' | sort -u
}
echo "=== after Stop"; texts
adb shell am force-stop "$app"
adb shell am start -W -n "$app/.MainActivity"
sleep 6
echo "=== after a restart"; texts | tee try/texts.txt; shot restarted
adb logcat -d -b crash
adb logcat -d | grep -E "RustStdoutStderr|aaudio|AAudio" | grep -vE "s_gl|chromium|variations" | tail -40 | cut -c1-300
adb shell pidof "$app" && grep -q "Has recordings" try/texts.txt
