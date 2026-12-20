#!/usr/bin/env bash
# Kickline Offline on an emulator phone with ALL networking off, actually played: a fresh install
# opens the welcome card, the test taps "Start the tutorial" (or opens a given spot), then holds push
# and steers left/right with ollies for ~70 s. Every 10 s the page logs KLSTATE (view, spot, frames
# drawn, GL context lost?). Passes only if the last report is still in play, drawing frames, context
# alive, and the app process is still running.
# usage: emulator-check.sh <apk> <name> [quality] [spot] [urlextra]
set -uo pipefail
APK="$1"; NAME="${2:-default}"; Q="${3:-}"; SPOT="${4:-}"; EXTRA="${5:-}"
S=android/build/shots; mkdir -p "$S"
timeout 120 adb install -r "$APK" || exit 1
adb shell settings put global airplane_mode_on 1; adb shell svc wifi disable; adb shell svc data disable
adb shell cmd connectivity airplane-mode enable 2>/dev/null || true
sleep 2
adb logcat -c
ARGS="--ez selftest true"
[ -n "$Q" ] && ARGS="$ARGS --es quality $Q"
[ -n "$SPOT" ] && ARGS="$ARGS --es spot $SPOT"
[ -n "$EXTRA" ] && ARGS="$ARGS --es urlextra $EXTRA"
timeout 30 adb shell am start -W -n com.lostak.kickline/.MainActivity $ARGS
L="$S/$NAME.log"
for i in $(seq 1 16); do
  sleep 5
  timeout 10 adb logcat -d -s KicklineWeb:I Kickline:I KicklineUpdate:I AndroidRuntime:E chromium:E cr_AwContents:E ActivityManager:I > "$L.tmp" 2>/dev/null && mv "$L.tmp" "$L" || echo "adb did not answer at $((i*5)) s"
  [ $i = 8 ] && { timeout 20 adb exec-out screencap -p > "$S/$NAME-40s.png" || true; }
done
timeout 20 adb exec-out screencap -p > "$S/$NAME-80s.png" || echo "screencap failed"
for f in "$S/$NAME"-*.png; do [ -s "$f" ] || rm -f "$f"; done
grep -o 'KLSTATE.*' "$L" | sed 's/ @https.*//' 
grep -iE "renderer gone|context lost|FATAL|Uncaught|has died|ANR" "$L" | head -10
PID=$(timeout 10 adb shell pidof com.lostak.kickline)
LAST=$(grep -o 'KLSTATE {.*}' "$L" | tail -1 | sed 's/^KLSTATE //')
echo "last: $LAST  pid: ${PID:-none}"
ok=1
[ -n "$PID" ] || { echo "FAIL: app process gone"; ok=0; }
echo "$LAST" | grep -q '"view":"play"' || { echo "FAIL: not in play"; ok=0; }
echo "$LAST" | grep -q '"lost":false' || { echo "FAIL: GL context lost"; ok=0; }
echo "$LAST" | grep -qE '"t":(6[0-9]|7[0-9])' || { echo "FAIL: page stopped reporting before 60 s"; ok=0; }
echo "$LAST" | grep -qE '"frames":[1-9]' || { echo "FAIL: no frames drawn"; ok=0; }
grep -q "renderer gone" "$L" && { echo "FAIL: renderer crashed"; ok=0; }
[ $ok = 1 ] && echo "EMULATOR PLAY CHECK PASSED ($NAME)" || { echo "EMULATOR PLAY CHECK FAILED ($NAME)"; exit 1; }
