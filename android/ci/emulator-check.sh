#!/usr/bin/env bash
# Kickline Offline on an emulator phone with ALL networking off, actually played: a fresh install
# opens the welcome card, the test taps "Start the tutorial" (or opens a given spot), then holds push
# and steers left/right with ollies for ~70 s. Every 10 s the page logs KLSTATE (view, spot, frames
# drawn, GL context lost?). Passes only if the last report is still in play, drawing frames, context
# alive, and the app process is still running.
# usage: emulator-check.sh <apk> <name> [quality] [spot] [urlextra]
set -uo pipefail
trap 'android/ci/stop-emulator.sh' EXIT   # never leave a hung emulator holding the step
# the phone itself, not the app: a slow GitHub machine's emulator can stop answering for good (five times on
# Jan 2 2027, always the software-drawn phone). Three unanswered questions in a row end the check at once, and
# android.yml starts it once more on a fresh emulator. An app that died on a phone that still answers never gets that.
host() { echo "host: $(free -m | awk 'NR==2{print $7" MB free of "$2}'), load $(cut -d' ' -f1 /proc/loadavg), emulator $(ps -eo rss,pcpu,stat,comm | awk '/qemu-system/{print int($1/1024)" MB "$2"% "$3}')"; }
alive() { for k in 1 2 3; do timeout 15 adb shell true 2>/dev/null && return 0; sleep 3; done; echo "the emulator itself is gone"; host; sudo dmesg 2>/dev/null | grep -iE "oom|killed|qemu|segfault" | tail -5; echo "EMU_GONE=1" >> "${GITHUB_ENV:-/dev/null}"; exit 1; }
APK="$1"; NAME="${2:-default}"; Q="${3:-}"; SPOT="${4:-}"; EXTRA="${5:-}"
S=android/build/shots; mkdir -p "$S"
timeout 120 adb install -r "$APK" || exit 1
# the one-time "Viewing full screen" card would sit over the game for the whole run
adb shell settings put secure immersive_mode_confirmations confirmed; adb shell settings put secure show_ime_with_hard_keyboard 1
. android/ci/quiet-phone.sh
adb shell settings put global airplane_mode_on 1; adb shell svc wifi disable; adb shell svc data disable
adb shell cmd connectivity airplane-mode enable 2>/dev/null || true
sleep 2
adb logcat -c
ARGS="--ez selftest true"
[ -n "$Q" ] && ARGS="$ARGS --es quality $Q"
[ -n "$SPOT" ] && ARGS="$ARGS --es spot $SPOT"
[ -n "$EXTRA" ] && ARGS="$ARGS --es urlextra $EXTRA"
settle
timeout 15 adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; timeout 10 adb shell cat /sdcard/ui.xml > /tmp/ui.xml 2>/dev/null; answer_wait /tmp/ui.xml || true
L="$S/$NAME.log"
start() { timeout 30 adb shell am start -W -n com.lostak.kickline/.MainActivity $ARGS; }
start
# a page that never reported once in 40 s (nothing loaded, no crash) gets ONE fresh start; a page
# that reported and then died is never retried: that's the crash class this test exists for
sleep 40
timeout 10 adb logcat -d -s KicklineWeb:I > "$L.early" 2>/dev/null
if ! grep -q KLSTATE "$L.early"; then
  echo "WARN: page never reported in 40 s; restarting the app once"
  timeout 20 adb exec-out screencap -p > "$S/$NAME-stuck.png" || true
  adb shell am force-stop com.lostak.kickline; sleep 3; adb logcat -c; start
fi
rm -f "$L.early"
for i in $(seq 1 16); do
  sleep 5
  timeout 10 adb logcat -d -s KicklineWeb:I Kickline:I KicklineUpdate:I AndroidRuntime:E chromium:E cr_AwContents:E ActivityManager:I > "$L.tmp" 2>/dev/null && mv "$L.tmp" "$L" || echo "adb did not answer at $((i*5)) s"
  [ $i = 8 ] && { timeout 20 adb exec-out screencap -p > "$S/$NAME-40s.png" || true; }
done
timeout 20 adb exec-out screencap -p > "$S/$NAME-80s.png" || echo "screencap failed"
for f in "$S/$NAME"-*.png; do [ -s "$f" ] || rm -f "$f"; done
grep -o 'KLSTATE.*' "$L" | sed 's/ @https.*//' 
grep -iE "renderer gone|context lost|FATAL|Uncaught|has died|ANR" "$L" | head -10
# closed for not responding: what Android was waiting for, how busy the machine was, and where the app's window thread stood
if grep -q "ANR in com.lostak.kickline" "$L"; then
  echo "== why Android gave up"; timeout 20 adb logcat -d -s ActivityManager:E InputDispatcher:W WindowManager:I 2>/dev/null | grep -iE "Reason:|Load:|kickline.*(not respond|waited|timed out)|% (TOTAL|[0-9]+/(com.lostak|surfaceflinger|system_server))" | tail -14 | cut -c1-260
  timeout 20 adb root >/dev/null 2>&1 && sleep 3; timeout 20 adb shell 'cat $(ls -t /data/anr/anr_* | head -1)' 2>/dev/null | grep -A 28 -m 1 '^"main"' | cut -c1-200
fi
PID=$(timeout 10 adb shell pidof com.lostak.kickline)
# (Medium goes on to the first page by itself after 95 s, which a slow machine gets to while this still looks on: what counts is how it was in the game)
LAST=$(grep -o 'KLSTATE {.*}' "$L" | { [ "$NAME" = tutorial-medium ] && grep -E '^KLSTATE [{]"t":([0-9]|[1-8][0-9]|9[0-4]),' || cat; } | tail -1 | sed 's/^KLSTATE //')
echo "last: $LAST  pid: ${PID:-none}"
ok=1
[ -n "$PID" ] || { echo "FAIL: app process gone"; ok=0; }
echo "$LAST" | grep -q '"view":"play"' || { echo "FAIL: not in play"; ok=0; }
echo "$LAST" | grep -q '"lost":false' || { echo "FAIL: GL context lost"; ok=0; }
echo "$LAST" | grep -qE '"t":([6-9][0-9]|[1-9][0-9][0-9])' || { echo "FAIL: page stopped reporting before 60 s"; ok=0; }
echo "$LAST" | grep -qE '"frames":[1-9]' || { echo "FAIL: no frames drawn"; ok=0; }
# story mode: past the opening and the first conversation, into the first mission
[ "$SPOT" != story ] || echo "$LAST" | grep -q '"story":"new-wheels"' || { echo "FAIL: the story did not reach its first mission"; ok=0; }
# the desert town: its buttes and mountains (clipmaps, src/clipmap.js) are up and being drawn on the phone's own GL
[ "$SPOT" != dryfork ] || echo "$LAST" | grep -qE '"land":[1-9]' || { echo "FAIL: no land to the horizon"; ok=0; }
# a real park with no signal: its map, houses, sea and painted ground out of the app's own files (src/packs.js)
[ "$SPOT" != venice ] || echo "$LAST" | grep -qE '"real":\{"id":"venice","houses":[1-9][0-9]{2,},"painted":true,"sea":true\}' || { echo "FAIL: the real park is not whole"; ok=0; }
grep -q "renderer gone" "$L" && { echo "FAIL: renderer crashed"; ok=0; }
# the HUD sits just below the notch: not under it, and not a whole notch lower (insets counted twice)
echo "$LAST" | python3 -c '
import json,sys
d=json.loads(sys.stdin.read() or "{}"); n=(d.get("nat") or {}).get("t"); h=d.get("hudTop")
print("insets", d.get("nat"), "hud top", h)
sys.exit(0 if n is None or h is None or (n <= h <= n + 30) else 1)' || { echo "FAIL: HUD not right under the notch"; ok=0; }
# a picture saved from the game is whole and in the phone's own gallery (MediaOut.java)
grep -o 'KLMEDIA.*' "$L" | sed 's/ @https.*//' | head -2
grep -q 'KLMEDIA {"id":[1-9][0-9]*,"chunk":true,"end":true' "$L" || { echo "FAIL: saving to the gallery"; ok=0; }
timeout 15 adb shell content query --uri content://media/external/images/media --projection _display_name:relative_path:_size:is_pending 2>/dev/null | tee /tmp/gallery.txt | grep selftest | head -2
grep -qE '_display_name=kickline-selftest[^,]*, relative_path=Pictures/Kickline/, _size=[1-9][0-9]*, is_pending=0' /tmp/gallery.txt || { echo "FAIL: the picture is not in the gallery"; ok=0; }
# the trick list and the controls, as the app shows them: every word whole (Bradley, Dec 27 2026: "Can't actually read
# the tricks instructions"). The page opens them by itself 150, 165 and 180 s in; a picture of each is kept
if [ "$NAME" = tutorial ]; then
  for n in 1 2 3; do
    for i in $(seq 1 40); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLREAD {.*}' > /tmp/read.txt; [ "$(wc -l < /tmp/read.txt)" -ge $n ] && break; sleep 3; done
    sleep 6   # (a slow emulator shows the new sheet some seconds after the page has it)
    timeout 20 adb exec-out screencap -p > "$S/$NAME-read$n.png" || true
  done
  cat /tmp/read.txt
  python3 - /tmp/read.txt <<'PY' || { echo "FAIL: words cut in the trick list or the controls"; ok=0; }
import json, sys
R = [json.loads(l.split(' ', 1)[1]) for l in open(sys.argv[1])]
good = len(R) >= 3 and all(r['texts'] > 40 and not r['cut'] and r['side'] <= 1 and r['top'] == 0 for r in R)
sys.exit(0 if good else 1)
PY
fi
# "Show me": a trick done for you, in a picture of its own beside the game's, held where its keys are down (195 s in)
if [ "$NAME" = tutorial ]; then
  for i in $(seq 1 60); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLSHOW {.*}' > /tmp/show.txt; [ -s /tmp/show.txt ] && break; sleep 3; done
  sleep 4; timeout 20 adb exec-out screencap -p > "$S/$NAME-show.png" || true
  cat /tmp/show.txt
  python3 - /tmp/show.txt <<'PY' || { echo "FAIL: a trick shown by the game"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and d['on'] and d['drawn'] > 2000 and not d['lost'] and not d['game'] and 'SHOVE' in d['lit'] and 'STICK' in d['lit'] and 'SHOVE' in d['says'] and d['top'] >= 0 and d['low'] >= 0 and d['pic'] > 190 else 1)
PY
  # the buttons where you want them: a real finger drags WALK up the glass, Back closes the page, and it is kept (225 s in). And the app may make the phone buzz
  for i in $(seq 1 60); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLPADS {.*}' > /tmp/pads.txt; [ -s /tmp/pads.txt ] && break; sleep 3; done
  cat /tmp/pads.txt; read -r PX PY PD < <(python3 -c "import json;d=json.loads(open('/tmp/pads.txt').read().split(' ',1)[1].split('\n')[0]);print(d['x'],d['y'],d['by'])" 2>/dev/null || echo "0 0 0")
  timeout 20 adb shell input swipe "$PX" "$PY" "$PX" "$((PY - PD))" 1500 || true; sleep 4; timeout 20 adb exec-out screencap -p > "$S/$NAME-pads.png" || true; timeout 20 adb shell input keyevent 4 || true
  for i in $(seq 1 20); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLPADEND {.*}' > /tmp/padend.txt; [ -s /tmp/padend.txt ] && break; sleep 3; done; cat /tmp/padend.txt
  timeout 20 adb shell dumpsys package com.lostak.kickline > /tmp/perm.txt 2>/dev/null || true; grep -q 'android.permission.VIBRATE: granted=true' /tmp/perm.txt || { echo "FAIL: the app may not buzz"; ok=0; }
  python3 - /tmp/pads.txt /tmp/padend.txt <<'PY' || { echo "FAIL: the buttons where you want them"; ok=0; }
import json, sys
a, b = [json.loads(open(f).read().split('\n')[0].split(' ', 1)[1]) if open(f).read().strip() else {} for f in sys.argv[1:3]]
sys.exit(0 if a and b and a['card'] >= 0 and a['free'] > 0 and a['low'] >= 0 and b['walk'] and -200 < b['walk'][1] < -130 and abs(b['walk'][0]) < 12 and b['kept'] and b['kept']['up']['walk'] == b['walk'] and not b['lost'] else 1)
PY
  # a photo for your own deck: a real finger on PHOTO brings up the phone's own page of photos, and the one chosen there lands on the board
  timeout 20 adb shell "mkdir -p /sdcard/Pictures; screencap -p /sdcard/Pictures/kick.png" || true; timeout 20 adb shell content call --uri content://media --method scan_volume --arg external_primary > /dev/null 2>&1 || true
  for i in $(seq 1 40); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLDECK {.*}' > /tmp/deck.txt; [ -s /tmp/deck.txt ] && break; sleep 2; done; cat /tmp/deck.txt; timeout 20 adb exec-out screencap -p > "$S/$NAME-deck.png" || true
  read -r PX PY < <(python3 -c "import json;d=json.loads(open('/tmp/deck.txt').read().split(' ',1)[1].split('\n')[0]);print(d['x'],d['y'])" 2>/dev/null || echo "0 0"); timeout 20 adb shell input tap "$PX" "$PY" || true; sleep 8
  timeout 20 adb shell dumpsys activity activities 2>/dev/null | grep -iE 'topResumedActivity|mResumedActivity' | head -2 | tee /tmp/picker.txt; timeout 20 adb exec-out screencap -p > "$S/$NAME-photos.png" || true
  grep -qiE 'photopicker|documentsui|PickActivity' /tmp/picker.txt || { echo "FAIL: the phone's page of photos did not come up"; ok=0; }
  for i in 1 2 3; do
    timeout 40 adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true; timeout 20 adb shell cat /sdcard/ui.xml > /tmp/ui.xml 2>/dev/null || true
    read -r PX PY < <(python3 - /tmp/ui.xml <<'PY'
import re, sys
T = open(sys.argv[1], errors='ignore').read(); best = None
for m in re.finditer(r'<node [^>]*>', T):
    n = m.group(0); g = lambda k: (re.search(k + r'="([^"]*)"', n) or [0, ''])[1]; b = re.findall(r'\d+', g('bounds'))
    if len(b) == 4 and re.search(r'kick\.png|^(Photo|Media|Picture|Image) taken|^Photo ', g('text') + '|' + g('content-desc'), re.M) or 'icon_thumbnail' in g('resource-id'):
        best = best or ((int(b[0]) + int(b[2])) // 2, (int(b[1]) + int(b[3])) // 2)
print(*(best or (0, 0)))
PY
)
    echo "photo at $PX $PY"; [ "${PX:-0}" != 0 ] && timeout 20 adb shell input tap "$PX" "$PY"; sleep 6; timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLPHOTO {.*}' > /tmp/photo.txt; [ -s /tmp/photo.txt ] && break
  done
  timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'photo not .*' | head -3; cat /tmp/photo.txt; timeout 20 adb exec-out screencap -p > "$S/$NAME-deckphoto.png" || true; [ -s /tmp/photo.txt ] || grep -oE '(text|content-desc)="[^"]+"' /tmp/ui.xml | head -40
  python3 - /tmp/deck.txt /tmp/photo.txt <<'PY' || { echo "FAIL: a photo on your own deck"; ok=0; }
import json, sys
a, b = [json.loads(open(f).read().split('\n')[0].split(' ', 1)[1]) if open(f).read().strip() else {} for f in sys.argv[1:3]]
sys.exit(0 if a and b and a['low'] >= 0 and a['top'] >= 0 and a['board'] > 60 and b['k'] == 'p' and b['bytes'] > 300 and not b['lost'] else 1)
PY
  # words on it: the phone's keyboard comes up, and the page ends above it
  read -r PX PY < <(python3 -c "import json;d=json.loads(open('/tmp/deck.txt').read().split(' ',1)[1].split('\n')[0]);print(d['wx'],d['wy'])" 2>/dev/null || echo "0 0"); timeout 20 adb shell input tap "$PX" "$PY" || true
  for i in $(seq 1 20); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLWORDS {.*}' > /tmp/words.txt; [ -s /tmp/words.txt ] && break; sleep 3; done; cat /tmp/words.txt; timeout 20 adb exec-out screencap -p > "$S/$NAME-words.png" || true
  python3 - /tmp/words.txt <<'PY' || { echo "FAIL: typing above the keyboard"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]; d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and d['now'] < d['was'] - 120 and d['low'] >= 0 and d['top'] > 50 else 1)
PY
  # a long press on the app's icon: what it offers, and where the first of it goes while the game is on
  timeout 20 adb shell input keyevent 4 || true; sleep 2; timeout 20 adb shell dumpsys shortcut 2>/dev/null | grep -A400 'Package: com.lostak.kickline' | grep -oE 'id=(last|daily|story)|shortLabel=[^,]*|go=[a-z0-9-]+' | head -12 | tee /tmp/goes.txt
  timeout 30 adb shell am start -W -a android.intent.action.VIEW -n com.lostak.kickline/.MainActivity --es go spillway > /dev/null || true
  for i in $(seq 1 45); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLSTATE {.*}' | tail -1 > /tmp/went.txt; grep -q '"view":"play","spot":"spillway"' /tmp/went.txt && break; sleep 3; done; cut -c1-120 /tmp/went.txt
  { grep -q 'id=daily' /tmp/goes.txt && grep -q 'id=story' /tmp/goes.txt && grep -q '"view":"play","spot":"spillway"' /tmp/went.txt; } || { echo "FAIL: from the icon"; ok=0; timeout 20 adb shell dumpsys activity activities 2>/dev/null | grep -iE 'topResumedActivity|mResumedActivity' | head -2; timeout 20 adb logcat -d -s KicklineWeb:V chromium:V 2>/dev/null | tail -12 | cut -c1-240; timeout 20 adb exec-out screencap -p > "$S/$NAME-icon.png" || true; }
fi
# other graphics chosen while you ride: the game goes on while they are made (the page does it by itself 130 s in)
if [ "$NAME" = desert ]; then
  for i in $(seq 1 70); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLGFX {.*}' > /tmp/gfx.txt; [ -s /tmp/gfx.txt ] && break; [ $((i % 4)) != 0 ] || { host; alive; }; sleep 3; done
  sleep 6; timeout 20 adb exec-out screencap -p > "$S/$NAME-medium.png" || true
  cat /tmp/gfx.txt
  python3 - /tmp/gfx.txt <<'PY' || { echo "FAIL: changing the graphics while playing"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and not d['was'] and d['held'] and d['now'] and not d['lost'] and d['all'] > 12 and d['most'] <= 12 else 1)
PY
  [ -n "$(timeout 10 adb shell pidof com.lostak.kickline)" ] || { echo "FAIL: app process gone after it"; ok=0; }
fi
# the locals at that town's park: two on Low, their runs filmed on the phone itself
if [ "$NAME" = desert ]; then
  for i in $(seq 1 40); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLLOCAL {.*}' > /tmp/local.txt; [ -s /tmp/local.txt ] && break; [ $((i % 4)) != 0 ] || { host; alive; }; sleep 3; done
  cat /tmp/local.txt
  python3 - /tmp/local.txt <<'PY' || { echo "FAIL: the locals at the park"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and d['n'] >= 2 and d['drawn'] == d['n'] and d['runs'] >= 1 and not d['lost'] else 1)
PY
fi
# the battery saver, on and off while you ride; the picture kept is the ride with it on
if [ "$NAME" = titan-high ]; then
  for i in $(seq 1 60); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLSAVE {.*}' > /tmp/save.txt; [ -s /tmp/save.txt ] && break; sleep 3; done
  cat /tmp/save.txt
  python3 - /tmp/save.txt <<'PY' || { echo "FAIL: the battery saver"; ok=0; }
import json, re, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and d['on'] <= d['was'] and d['frames'] > 0 and d['secs'] > 0.2 and not d['lost'] and d['says'].endswith('on') and d['off'].endswith('off') and re.search(r'\d:\d\d.* · Battery \d+%', d['line']) else 1)
PY
  # and the radio: made in its own thread, and heard
  for i in $(seq 1 60); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLRADIO {.*}' > /tmp/radio.txt; [ -s /tmp/radio.txt ] && break; sleep 3; done
  cat /tmp/radio.txt
  python3 - /tmp/radio.txt <<'PY' || { echo "FAIL: the radio"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and d['own'] and d['pieces'] > 1 and d['ctx'] == 'running' and d['rms'] > 0.004 and d['says'].startswith('On the air: ') and d['off'] else 1)
PY
  [ -n "$(timeout 10 adb shell pidof com.lostak.kickline)" ] || { echo "FAIL: app process gone after it"; ok=0; }
fi
# the Circuit: its card on the menu, stop 1, the card after the run with a star on it
if [ "$NAME" = tutorial-medium ]; then
  # first the three rooms of the first page, each photographed: pictures with a height (an older WebView once drew them 0 high), and the tabs above the notice about updates, which a fresh install shows at the bottom
  for room in play parks challenges; do
    for i in $(seq 1 60); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -q "KLROOM $room" && break; sleep 2; done; timeout 20 adb exec-out screencap -p > "$S/$NAME-home-$room.png" || true
  done
  for i in $(seq 1 20); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLHOME \[.*\]' > /tmp/home.txt; [ -s /tmp/home.txt ] && break; sleep 2; done; cat /tmp/home.txt
  python3 - /tmp/home.txt <<'PY' || { echo "FAIL: the first page"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
L = json.loads(T.split(' ', 1)[1]) if T else []
sys.exit(0 if [d['id'] for d in L] == ['play', 'parks', 'challenges'] and all(d['imgs'] > 0 and d['ok'] == d['imgs'] and d['tabs'] >= 0 and d['top'] >= 0 and d['wide'] <= 1 and d['low'] >= 60 and d['sum'] >= 40 for d in L) else 1)
PY
  for i in $(seq 1 60); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLCIRCUIT {.*}' > /tmp/circuit.txt; [ -s /tmp/circuit.txt ] && break; sleep 3; done
  sleep 4; timeout 20 adb exec-out screencap -p > "$S/$NAME-circuit.png" || true
  cat /tmp/circuit.txt
  python3 - /tmp/circuit.txt <<'PY' || { echo "FAIL: the Circuit"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and d['card'].startswith('Stop 1 of 42') and '90 s' in d['daily'] and d['hash'] == '#stop-1' and d['view'] == 'play' and d['goals'] == 3 and d['title'] == 'Stop 1 · Harbor Plaza' and d['stars'][0] == '★' and d['kept'] >= 1 and d['next'] and not d['lost'] else 1)
PY
  # and a game of S.K.A.T.E. against the first rival: theirs to set, seen skated, and the card after it
  for i in $(seq 1 45); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -q 'KLRIVAL' && break; [ "$i" = 9 ] && { timeout 20 adb exec-out screencap -p > "$S/$NAME-rival.png" || true; }; sleep 6; done
  timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLRIVAL {.*}' > /tmp/rival.txt; sleep 2; timeout 20 adb exec-out screencap -p > "$S/$NAME-rival-end.png" || true
  cat /tmp/rival.txt
  python3 - /tmp/rival.txt <<'PY' || { echo "FAIL: S.K.A.T.E. against a rival"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and 'Rival 1 of 10' in d['card'] and d['hash'] == '#vs-pip' and d['view'] == 'play' and d['go'] > 0 and d['cam'] > 0 and d['far'] > 2 and 'Pip' in d['bar'] and ((d['title'] == 'You beat Pip' and d['kept'] >= 1) or d['title'] == 'Pip wins') and not d['lost'] else 1)
PY
  # and the gap hunt: the book, one drawn in the air, and cleared
  for i in $(seq 1 20); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -q 'KLGAP' && break; [ "$i" = 7 ] && { timeout 20 adb exec-out screencap -p > "$S/$NAME-gap.png" || true; }; sleep 5; done
  timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLGAP {.*}' > /tmp/gap.txt; cat /tmp/gap.txt
  python3 - /tmp/gap.txt <<'PY' || { echo "FAIL: the gap hunt"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and 'named gaps to find' in d['card'] and d['n'] >= 55 and d['view'] == 'play' and d['mode'].startswith('Gap hunt') and d['marks'] == 2 and d['toast'].startswith('New gap: First Alley') and d['book'] == {'rooftops': ['alley-one']} and not d['lost'] else 1)
PY
  # and Overtime: a trick puts seconds on the clock, it runs out, and the card says how long it lasted
  for i in $(seq 1 26); do timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -q 'KLOVER' && break; [ "$i" = 5 ] && { timeout 20 adb exec-out screencap -p > "$S/$NAME-over.png" || true; }; sleep 5; done
  timeout 10 adb logcat -d -s KicklineWeb:I 2>/dev/null | grep -o 'KLOVER {.*}' > /tmp/over.txt; cat /tmp/over.txt; timeout 20 adb exec-out screencap -p > "$S/$NAME-over-end.png" || true
  python3 - /tmp/over.txt <<'PY' || { echo "FAIL: Overtime"; ok=0; }
import json, sys
T = open(sys.argv[1]).read().split('\n')[0]
d = json.loads(T.split(' ', 1)[1]) if T else {}
sys.exit(0 if d and d['mode'] == 'Overtime' and d['ran'] > 0 and 1 < d['won'] < 4.1 and d['pop'].startswith('+') and d['card'] and d['title'] == 'Overtime · Rooftop Run' and d['score'] == '1:01' and d['kept'] == {'rooftops': 61} and not d['lost'] else 1)
PY
  [ -n "$(timeout 10 adb shell pidof com.lostak.kickline)" ] || { echo "FAIL: app process gone after it"; ok=0; }
fi
# what the phone had to say about it, to the end: the log above stops before the last checks
[ $ok = 1 ] || { echo "==== at the end, process $(timeout 10 adb shell pidof com.lostak.kickline)"; timeout 30 adb logcat -d 2>/dev/null | grep -iE "kickline|chromium|AndroidRuntime|lowmemorykiller|lmkd|am_kill|am_crash|ActivityManager: (Killing|Process)" | grep -v KLSTATE | tail -400; } >> "$L"
[ $ok = 1 ] || alive
[ $ok = 1 ] && echo "EMULATOR PLAY CHECK PASSED ($NAME)" || { echo "EMULATOR PLAY CHECK FAILED ($NAME)"; exit 1; }
