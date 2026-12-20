#!/usr/bin/env bash
# Stop the emulator ourselves at the end of a check. With -gpu swangle_indirect the emulator can hang
# on the runner's own "adb emu kill" and hold the step until its timeout (seen Dec 20: the chain test
# PASSED at 02:26, then the step sat until 02:45). Ask nicely, then end qemu hard. Only qemu is
# matched: "emulator" would also match the android-emulator-runner action's own process.
timeout 10 adb emu kill >/dev/null 2>&1 || true
for i in 1 2 3 4 5 6; do pgrep -f qemu-system-x86_64 >/dev/null || exit 0; sleep 1; done
pkill -9 -f qemu-system-x86_64 || true
