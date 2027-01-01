#!/usr/bin/env bash
# High in the app, and what a graphics crash does, on an emulator phone with networking off:
#  1. a fresh install starts on High by itself and is played for ~3 minutes;
#  2. the whole app is shot down by a native crash (what a phone's graphics driver does): the next start is Medium;
#  3. the page's process is taken away while another app is open, as Android does when memory is short: the app stays,
#     and the page is back at the same spot, still on Medium, when you come back to it;
#  4. the page's own process is shot down: the app rebuilds the page by itself, on Low;
#  5. closed and opened again: still Low, nothing climbs back up.
# usage: crash-check.sh <apk>
set -uo pipefail
trap 'android/ci/stop-emulator.sh' EXIT
PKG=com.lostak.kickline; S=android/build/shots; mkdir -p "$S"; L="$S/crash.log"; : > "$L"
timeout 120 adb install -r "$1" || exit 1
timeout 60 adb root; sleep 3; timeout 60 adb wait-for-device
adb shell settings put secure immersive_mode_confirmations confirmed
. android/ci/quiet-phone.sh
adb shell svc wifi disable; adb shell svc data disable; adb shell cmd connectivity airplane-mode enable 2>/dev/null || true
settle
start() { adb logcat -c; timeout 30 adb shell am start -W -n $PKG/.MainActivity --ez selftest true --es spot titan-mega | grep -E "Status|Error"; }
state() { timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLSTATE {.*}' | tail -1 | sed 's/^KLSTATE //'; }
keep() { timeout 10 adb logcat -d -s KicklineWeb:I Kickline:I AndroidRuntime:E DEBUG:F ActivityManager:I 2>/dev/null >> "$L"; }
shot() { timeout 20 adb exec-out screencap -p > "$S/crash-$1.png" || true; }
# wait until the page reports: in play, frames drawn, context alive, at this quality, at least $3 s after it opened
at() {   # quality, tries (5 s each), seconds
  for i in $(seq 1 "$2"); do sleep 5; J=$(state); echo "$J" | python3 -c '
import json,sys
d=json.loads(sys.stdin.read() or "{}")
sys.exit(0 if d.get("view")=="play" and d.get("lost") is False and d.get("frames",0)>0 and d.get("q")==sys.argv[1] and d.get("t",0)>=int(sys.argv[2]) else 1)' "$1" "$3" && { echo "ok, on $1: $J"; return 0; }; done
  echo "FAIL: wanted $1 for $3 s, last report: ${J:-none}"; keep; shot fail; exit 1
}
start; sleep 30; [ -n "$(state)" ] || { echo "page never reported, one more start"; adb shell am force-stop $PKG; sleep 3; start; }
at high 48 170; shot high
P=$(adb shell pidof $PKG); echo "native crash in the app ($P)"; keep; adb shell kill -SEGV $P; sleep 6
N=$(adb shell pidof $PKG || true); [ "$N" != "$P" ] || { echo "FAIL: the app did not go down"; exit 1; }
start; at medium 24 20; timeout 10 adb logcat -d -s Kickline:I | grep "last exit"; shot medium
page() { R=$(adb shell ps -A -o PID,NAME | grep -i "sandboxed_process" | grep -i webview | awk '{print $1}' | head -1); [ -n "$R" ] || R=$(adb shell ps -A -o PID,NAME | grep -i sandboxed_process | awk '{print $1}' | tail -1); }
P=$(adb shell pidof $PKG); page; adb shell input keyevent KEYCODE_HOME; sleep 4; echo "the page's process ($R) taken away in the background"; adb shell kill -9 $R; sleep 4
[ "$(adb shell pidof $PKG)" = "$P" ] || { echo "FAIL: the app itself went down with its page"; keep; exit 1; }
timeout 10 adb logcat -d -s Kickline | grep -q "page freed" || { echo "FAIL: the page was not taken away in the background"; keep; exit 1; }
start; at medium 24 20; shot back; [ "$(adb shell pidof $PKG)" = "$P" ] || { echo "FAIL: another app than before"; keep; exit 1; }
page
echo "crash in the page's process ($R)"; adb shell kill -SEGV $R
at low 24 20
timeout 10 adb logcat -d -s Kickline:E | grep -q "renderer gone" || { echo "FAIL: the page's process did not go down"; keep; exit 1; }
[ "$(adb shell pidof $PKG)" = "$P" ] || { echo "FAIL: the app itself went down with it"; keep; exit 1; }
keep; adb shell am force-stop $PKG; sleep 3
start; at low 24 20; keep
echo "CRASH CHECK PASSED"
