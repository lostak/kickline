#!/usr/bin/env bash
# Automatic updates on an emulator phone, the way a person meets them.
#  chain: three test builds A < B < C (throwaway key) reading http://10.0.2.2:8765/version.json.
#         A installed by adb (like a browser download) -> on launch it offers updates / finds B ->
#         tap the banner, turn on "Allow from this source", come back, tap Android's Update -> B is
#         installed BY KICKLINE. Then C is published: open the app, press Home -> C installs with no
#         dialog at all.
#  real:  an older released APK (signed with the real key) finds the live GitHub release by itself
#         and updates to it, with the same taps a person makes.
# usage: update-check.sh chain <dir with A.apk B.apk C.apk + their build.json>
#        update-check.sh real <old.apk> <expected versionCode>
set -uo pipefail
# never leave anything running that holds the step open: the chain's version server (it kept the step
# alive 18 min after PASSED, Dec 20) and the emulator
trap 'pkill -f "http.server 8765" || true; android/ci/stop-emulator.sh' EXIT
PKG=com.lostak.kickline; S=android/build/shots; mkdir -p "$S"; MODE="$1"
vc() { timeout 10 adb shell dumpsys package $PKG | grep -o 'versionCode=[0-9]*' | head -1 | cut -d= -f2; }
installer() { timeout 10 adb shell dumpsys package $PKG | grep -o 'installerPackageName=[^ ]*' | head -1 | cut -d= -f2; }
shot() { timeout 20 adb exec-out screencap -p > "$S/upd-$MODE-$1.png" || true; }
dump() { timeout 15 adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; timeout 10 adb shell cat /sdcard/ui.xml > /tmp/ui.xml 2>/dev/null; }
tap() {   # tap the first of the given texts that shows up within ~40 s
  for i in $(seq 1 20); do
    dump; answer_wait /tmp/ui.xml && { sleep 1; continue; }
    xy=$(python3 android/ci/ui.py /tmp/ui.xml "$@") && { echo "tap '$*' at $xy"; adb shell input tap $xy; return 0; }
    sleep 2
  done
  echo "never saw: $*"; return 1
}
wait_vc() { for i in $(seq 1 "$2"); do [ "$(vc)" = "$1" ] && return 0; sleep 2; done; return 1; }
# real mode: a newer release may go live while the test runs (seen Dec 20: wanted 123, live became 131)
wait_vc_min() { for i in $(seq 1 "$2"); do v=$(vc); [ -n "$v" ] && [ "$v" -ge "$1" ] && return 0; sleep 2; done; return 1; }
# the banner only shows once the update is downloaded: wait for the updater's "ready" line first
wait_ready() { for i in $(seq 1 "$1"); do timeout 5 adb logcat -d -s KicklineUpdate:I 2>/dev/null | grep -q " ready " && return 0; sleep 2; done; return 1; }
# open the app like a person; right after an update Android may still hold the package for a moment,
# so wait until a fresh activity has really drawn (it logs its insets) and try again if not
launch() {
  for i in 1 2 3; do
    n0=$(timeout 5 adb logcat -d -s Kickline:I 2>/dev/null | grep -c "insets")
    timeout 30 adb shell am start -W -n $PKG/.MainActivity | grep -E "Status|Error|Warning" | tr '\n' ' '; echo
    for k in $(seq 1 10); do [ "$(timeout 5 adb logcat -d -s Kickline:I 2>/dev/null | grep -c insets)" -gt "$n0" ] && return 0; sleep 1; done
    echo "the app did not open (try $i)"; sleep 4
  done
  return 1
}
allow_and_update() {   # banner -> settings toggle -> back -> Android's Update dialog
  tap "automatic updates" "new Kickline is ready" || return 1
  sleep 2; shot settings
  tap "Allow from this source" || { echo "toggle not found, using appops"; adb shell appops set $PKG REQUEST_INSTALL_PACKAGES allow; }
  sleep 1; adb shell input keyevent KEYCODE_BACK; sleep 3; shot back
  # Android 14 may install it straight away once the permission is on (the version check below decides)
  tap "Update" "Install" || echo "no Update dialog: Android went ahead without one"
}
# the one-time "Viewing full screen" card is a window of its own: uiautomator dumped IT, not the banner
adb shell settings put secure immersive_mode_confirmations confirmed
. android/ci/quiet-phone.sh
settle
ok=1
if [ "$MODE" = chain ]; then
  D="$2"; mkdir -p /tmp/srv; cp "$D"/*.apk /tmp/srv/
  (cd /tmp/srv && exec python3 -m http.server 8765 </dev/null >/tmp/srv.log 2>&1 &)
  pub() { sha=$(sha256sum /tmp/srv/$1.apk | cut -d' ' -f1); v=$(jq .versionCode "$D/$1.json"); n=$(jq -r .versionName "$D/$1.json")
          echo "{\"versionCode\":$v,\"versionName\":\"$n\",\"url\":\"http://10.0.2.2:8765/$1.apk\",\"sha256\":\"$sha\"}" > /tmp/srv/version.json; echo "published $1 = $v"; }
  A=$(jq .versionCode "$D/A.json"); B=$(jq .versionCode "$D/B.json"); C=$(jq .versionCode "$D/C.json")
  pub A
  timeout 120 adb install -r "$D/A.apk" || exit 1
  adb logcat -c
  launch; sleep 6; shot a-first
  pub B
  # the first launch offers the one-time setup; take it (it also picks up B once found)
  allow_and_update || ok=0
  if wait_vc "$B" 45 || wait_vc "$A" 1; then echo "after setup: versionCode $(vc), installer $(installer)"; fi
  # setup on A reinstalls A by Kickline; a relaunch then finds B and installs it silently on Home
  launch; sleep 12; adb shell input keyevent KEYCODE_HOME
  wait_vc "$B" 45 && echo "B installed: $(vc), installer $(installer)" || { echo "FAIL: B not installed ($(vc))"; ok=0; }
  [ "$(installer)" = "$PKG" ] || { echo "FAIL: Kickline is not its own installer ($(installer))"; ok=0; }
  # Android throttles silent updates of one app by one installer to one per ~30 s (SilentUpdatePolicy);
  # real releases are hours apart, so space B and C like that rather than test the throttle
  sleep 40
  pub C
  launch; sleep 12; shot c-before; adb shell input keyevent KEYCODE_HOME
  if wait_vc "$C" 45; then echo "C installed silently: $(vc)"; else echo "FAIL: C not installed silently ($(vc))"; ok=0; dump; grep -o 'text="[^"]*"' /tmp/ui.xml | head -20; fi
  # the home screen's button (Bradley Dec 20: dismissed Android's prompt by mistake, no way back):
  # with D published, open Kickline, tap "Check for updates", then "Install 9.0.9004-D": D installs
  if [ -f "$D/D.apk" ]; then
    Dv=$(jq .versionCode "$D/D.json"); sleep 40; pub D
    launch; sleep 4; shot d-menu
    # Kickline also checks by itself on open, so the button may already say "Install"
    tap "Check for updates" "Install 9.0" || { echo "FAIL: no update button on the home screen"; ok=0; dump; grep -o 'text="[^"]*"' /tmp/ui.xml | head -30; }
    sleep 3; wait_vc "$Dv" 2 || tap "Install 9.0" || { echo "FAIL: the button never offered the install"; ok=0; }
    if wait_vc "$Dv" 45; then echo "D installed from the button: $(vc)"; else echo "FAIL: D not installed from the button ($(vc))"; ok=0; fi
  fi
else
  OLD="$2"; WANT="$3"
  timeout 120 adb install -r "$OLD" || exit 1
  # a just-booted emulator has no DNS for a while; a phone opening the app has signal
  for i in $(seq 1 45); do timeout 5 adb shell ping -c1 -W2 github.com >/dev/null 2>&1 && break; sleep 2; done
  echo "network: $(timeout 5 adb shell ping -c1 -W2 github.com >/dev/null 2>&1 && echo up || echo DOWN)"
  adb logcat -c
  echo "old: $(vc)"
  launch; wait_ready 60 || echo "no update downloaded in 120 s"; sleep 3; shot real-first
  allow_and_update || ok=0
  wait_vc_min "$WANT" 60 && echo "updated from GitHub to $(vc), installer $(installer)" || { echo "FAIL: still $(vc), wanted $WANT or newer"; ok=0; }
fi
timeout 10 adb logcat -d -s KicklineUpdate:I Kickline:I | tail -30
# and what Android did with the app, if it hung or was ended
timeout 10 adb logcat -d -s ActivityManager:I AndroidRuntime:E | grep -i "kickline" | cut -c1-200 | tail -20
[ $ok = 1 ] && echo "UPDATE CHECK PASSED ($MODE)" || { echo "UPDATE CHECK FAILED ($MODE)"; exit 1; }
