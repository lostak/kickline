# Kickline Offline (Android)

The Kickline web game packed into an Android app that needs no signal. The APK carries `index.html`,
`src/` and `vendor/`; a WebView loads them from `https://appassets.androidplatform.net/index.html?app=android`
(files served from the APK by `MainActivity.serve`). In app mode (`src/appmode.js`) the menu skips the globe
and real-world parks and lists Kickline City: normal parks first, then real parks, then the fun maps.
The real parks (`src/packlist.js`) come out of files in the app: map (`data/places`), heights and surroundings
(`data/packs`, made by `node scripts/packs.mjs`), and a ground painted from the map (`src/landpaint.js`).

- Download: https://github.com/lostak/kickline/releases/download/android/Kickline.apk
- Updates: `Updater.java` reads `version.json` from the same `android` release every 30 min while the app is
  open. The first self-update shows Android's one-tap Update dialog; after that Kickline is its own installer
  and updates install silently when you leave the app.
- Build: `android/build.sh <versionCode> <versionName>` (plain SDK tools, no Gradle). CI: `.github/workflows/android.yml`
  builds on every push to main that touches the game or `android/`, runs it on an emulator with networking off,
  and uploads the unsigned build. versionCode = 100 + workflow run number.
- Signing: the release key is NOT in this repo (it is public). CI builds `Kickline-unsigned.apk` (zipaligned) into the
  month's prerelease `android-ci-<year>-<month>` and tests a throwaway-key copy on the emulator; the release copy is signed with the
  Kickline release key (kept privately with Bradley's project files) and uploaded to the `android` release with
  `version.json` ({versionCode, versionName, url, sha256}).
- Screen: full screen with bars hidden (swipe to peek); the root view pads itself by the display cutout and
  any visible bars, so nothing sits under the notch or navigation bar.
