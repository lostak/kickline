#!/usr/bin/env bash
# keep.sh files…: puts them into this month's prerelease android-ci-<year>-<month> (a release takes 1000 files, and every commit's build stays).
R=android-ci-$(date -u +%Y-%m)
for i in 1 2 3 4; do      # (GitHub answers 502 now and then: that must not fail a build that passed; and nine jobs may make it at once)
  gh release view "$R" >/dev/null 2>&1 || gh release create "$R" --prerelease --latest=false --title "Kickline Offline CI builds, ${R#android-ci-}" --notes "Unsigned APKs + emulator screenshots from the Android build checks. Not for installing: the signed build is in the android release." || true
  gh release upload "$R" "$@" --clobber && exit 0; sleep $((i * 8))
done
exit 1
