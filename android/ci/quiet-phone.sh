# Sourced by the emulator checks. A busy CI machine makes the emulator's own home screen miss its
# deadline, and Android's "Pixel Launcher isn't responding" window then lies over Kickline: on Dec 23
# 2026 the update check could not find Kickline's banner under it. Such windows are switched off, and one
# that is already up is answered with Wait. Kickline itself hanging or crashing still fails the
# checks: Android then ends its process, and they look for the process, its reports and its version.
adb shell settings put global hide_error_dialogs 1
answer_wait() {   # $1: a uiautomator dump; answers a "not responding" window found in it
  python3 android/ci/ui.py "$1" "isn't responding" >/dev/null || return 1
  local app; app=$(grep -o 'text="[^"]*responding"' "$1" | head -1)
  local xy; xy=$(python3 android/ci/ui.py "$1" "Wait") || return 1
  echo "answered Wait: $app"; adb shell input tap $xy
}
