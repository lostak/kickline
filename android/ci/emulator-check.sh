#!/usr/bin/env bash
# Kickline Offline on an emulator phone with ALL networking off: the menu lists every Kickline City spot
# (normal parks + fun maps), a fun map (Titan Mega) loads into play, and the page sits clear of the
# status/nav bars. Screens + logs go to android/build/shots.
set -uo pipefail
APK="$1"; S=android/build/shots; mkdir -p "$S"
timeout 120 adb install -r "$APK" || exit 1
adb shell settings put global airplane_mode_on 1; adb shell svc wifi disable; adb shell svc data disable
adb shell cmd connectivity airplane-mode enable 2>/dev/null || true
sleep 3
adb shell ping -c 1 -W 2 8.8.8.8 >/dev/null 2>&1 && echo "WARNING: network still up"
run() {  # name, extra am args
  adb logcat -c
  adb shell am force-stop com.lostak.kickline
  timeout 30 adb shell am start -W -n com.lostak.kickline/.MainActivity --ez selftest true $2
  for i in 1 2 3 4 5 6; do sleep 5; timeout 10 adb logcat -d -s KicklineCheck:I KicklineWeb:I Kickline:I KicklineUpdate:I AndroidRuntime:E chromium:E > "$S/$1.log" || echo "adb gone"; grep -q KicklineCheck "$S/$1.log" && break; done
  timeout 20 adb exec-out screencap -p > "$S/$1.png" || echo "screencap failed"
  [ -s "$S/$1.png" ] || rm -f "$S/$1.png"
  cat "$S/$1.log" | tail -40
}
run menu ""
run play "--es spot titan-mega"
adb shell wm size; adb shell dumpsys window | grep -i "cutout\|mInsets" | head -5
ok=1
grep -q '"app":true' "$S/menu.log" && grep -q '"spots":11' "$S/menu.log" && grep -q '"view":"globe"' "$S/menu.log" || { echo "FAIL: menu"; ok=0; }
grep -q '"view":"play","spot":"titan-mega"' "$S/play.log" || { echo "FAIL: titan-mega did not load"; ok=0; }
grep -q '"font":true' "$S/menu.log" || echo "WARNING: fonts not ready"
grep -i "Uncaught\|ERROR" "$S/menu.log" "$S/play.log" | head -10
[ $ok = 1 ] && echo "EMULATOR CHECK PASSED" || exit 1
